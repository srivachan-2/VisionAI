import {local} from './local'
import { placeLabels } from "./labels"
import { useLayoutEffect, useEffect, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ChangeEvent, DragEvent } from 'react'
import { Code2, Activity, Box, Camera, Check, ChevronDown, CircleAlert, Download, Eye, EyeOff, FileImage, Focus, ImagePlus, Layers3, LoaderCircle, Pause, Play, ScanLine, Sparkles, Upload, VideoOff, X } from 'lucide-react'
import { colorFor, visibleDetections } from './types'
import type { Detection, Result, Engine } from './types'
import { captureCameraFrame, cameraErrorMessage, releaseCamera } from './camera'

const LIMIT = 8 * 1024 * 1024
const allowed = new Set(['image/jpeg','image/png','image/webp'])
const percent = (num: number) => Math.round(num * 100) + '%'
const fmt = (n: number) => n >= 1024 * 1024 ? (n / (1024 * 1024)).toFixed(1) + ' MB' : Math.ceil(n / 1024) + ' KB'

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}


export default function App() {
  const [source, setSource] = useState<'image'|'camera'>('image')
  const [engine, setEngine] = useState<Engine>('standard')
  const [progress,setProgress]=useState('Preparing detector…')
  const [cameraStream, setCameraStream] = useState<MediaStream|null>(null)
  const [cameraStarting, setCameraStarting] = useState(false)
  const [cameraScanning, setCameraScanning] = useState(false)
  const [cameraFrame, setCameraFrame] = useState<File|null>(null)
  const [cameraUrl, setCameraUrl] = useState('')
  const [rate,setRate]=useState(0)
  const [cameraSamples, setCameraSamples] = useState(0)
  const video = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream|null>(null)
  const cameraGeneration = useRef(0)
  const [file, setFile] = useState<File | null>(null)
  const [preview, setPreview] = useState('')
  const [result, setResult] = useState<Result | null>(null)
  const [confidence, setConfidence] = useState(0.3)
  const [category, setCategory] = useState('all')
  const [showBoxes, setShowBoxes] = useState(true)
  const [selected, setSelected] = useState<number | null>(null)
  const [dragging, setDragging] = useState(false)
  const [processing, setProcessing] = useState(false)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const image = useRef<HTMLImageElement>(null)
  const request = useRef<AbortController | null>(null)
  const dragDepth = useRef(0)

  useEffect(()=>()=>request.current?.abort(),[])
  useEffect(() => {
    if (!file) { setPreview(''); return }
    const url = URL.createObjectURL(file)
    setPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(()=>()=>{if(cameraUrl)URL.revokeObjectURL(cameraUrl)},[cameraUrl])

  useEffect(() => {
    if (video.current && cameraStream) {
      video.current.srcObject=cameraStream
      void video.current.play().catch(()=>{})
    }
    if (!cameraStream) return
    const track=cameraStream.getVideoTracks()[0]
    const ended=()=>{
      releaseCamera(cameraStream)
      streamRef.current=null
      setCameraStream(null);setCameraScanning(false)
      setError('Camera disconnected. Start it again to resume.')
    }
    track?.addEventListener('ended',ended)
    return ()=>track?.removeEventListener('ended',ended)
  },[cameraStream])

  useEffect(()=>()=>{cameraGeneration.current++;releaseCamera(streamRef.current)},[])

  useEffect(() => {
    if(source!=='camera'||!cameraStream||!cameraScanning) return
    const ctl=new AbortController()
    let timer:ReturnType<typeof setTimeout>|undefined
    const interval=100
    let lastSample=0
    const schedule=(ms:number)=>{if(!ctl.signal.aborted)timer=setTimeout(()=>void tick(),ms)}
    const tick=async()=>{
      if(ctl.signal.aborted)return
      if(document.hidden||!video.current){if(engine!=='standard'){setCameraScanning(false);return}schedule(250);return}
      const start=performance.now()
      try{
        const frame=await captureCameraFrame(video.current,engine==='standard'?640:1280)
        if(ctl.signal.aborted)return
        if(!frame){if(engine!=='standard')throw Error('Camera not ready. Try again.');schedule(200);return}
        setProcessing(true)
        setProgress('Preparing detector…'); const data=await local(frame,ctl.signal,engine==='open',setProgress)
        if(ctl.signal.aborted)return
        const now=performance.now()
        if(lastSample)setRate(1000/(now-lastSample))
        lastSample=now
        if(engine!=='standard')setCameraScanning(false)
        setResult(data);setCameraFrame(frame);if(engine!=='standard')setCameraUrl(URL.createObjectURL(frame));setSelected(null);setCameraSamples(n=>n+1);setError('')
      }catch(e){
        if(ctl.signal.aborted)return
        setError(e instanceof Error?e.message:'Camera detection failed.')
        setCameraScanning(false)
        return
      }finally{
        if(!ctl.signal.aborted)setProcessing(false)
      }
      if(engine==='standard'){const elapsed=performance.now()-start; schedule(Math.max(20,elapsed*.25,interval-elapsed))}
    }
    void tick()
    return ()=>{ctl.abort();if(timer)clearTimeout(timer)}
  },[source,cameraStream,cameraScanning,engine])


  const detections = useMemo(() => visibleDetections(result?.detections ?? [],confidence,category),[result,confidence,category])
  const classes = useMemo(() => [...new Set([...(result?.detections ?? []).map(d=>d.label),...(category==='all'?[]:[category])])].sort(),[result,category])
  const counts = useMemo(() => detections.reduce<Record<string,number>>((a,d)=>(a[d.label]=(a[d.label]??0)+1,a),{}),[detections])

  useLayoutEffect(()=>{
    const root=document.querySelector<HTMLElement>('.camera-canvas')??document.querySelector<HTMLElement>('.image-canvas')
    if(!root || !showBoxes)return
    const layout=()=>placeLabels(root)
    layout()
    const observer=new ResizeObserver(layout)
    observer.observe(root)
    return ()=>observer.disconnect()
  },[detections,selected,showBoxes,cameraUrl,preview,source])

  function resetResult(){
    request.current?.abort()
    setResult(null);setCameraFrame(null);setCameraUrl('');setSelected(null);setCategory('all');setProcessing(false);setCameraSamples(0);setRate(0)
  }
  function stopCamera(){
    cameraGeneration.current++
    releaseCamera(streamRef.current);streamRef.current=null
    setCameraStream(null);setCameraScanning(false);setCameraStarting(false);setProcessing(false)
  }
  function changeSource(next:'image'|'camera'){
    if(next===source)return
    stopCamera();resetResult();setSource(next);setError('')
  }
  function changeEngine(next:Engine){
    if(next===engine)return
    resetResult();setEngine(next);setConfidence(next==='open'?.20:.30);setError('')
    setCameraScanning(false)
  }
  async function startCamera(){
    if(cameraStarting||cameraStream)return
    if(!navigator.mediaDevices?.getUserMedia){setError('Camera access needs localhost or a secure HTTPS browser connection.');return}
    const attempt=++cameraGeneration.current
    setCameraStarting(true);setError('');resetResult()
    try{
      const stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:1280},height:{ideal:720},facingMode:'user'},audio:false})
      if(attempt!==cameraGeneration.current){releaseCamera(stream);return}
      streamRef.current=stream;setCameraStream(stream);setCameraScanning(engine==='standard')
    }catch(e){if(attempt===cameraGeneration.current)setError(cameraErrorMessage(e))}
    finally{if(attempt===cameraGeneration.current)setCameraStarting(false)}
  }
  function toggleCameraScan(){
    if(cameraScanning){setCameraScanning(false);setProcessing(false)}
    else {setError('');setCameraScanning(true)}
  }

  function choose(next?: File) {
    if (!next) return
    if (next.type && !allowed.has(next.type)) { setError('Choose a JPEG, PNG or WebP image.'); return }
    if (!next.size || next.size > LIMIT) { setError('Choose an image between 1 byte and 8 MB.'); return }
    stopCamera();resetResult();setSource('image');request.current?.abort()
    setFile(next); setResult(null); setProcessing(false); setSelected(null); setError(''); setCategory('all')
    setShowBoxes(true)
  }

  function clear() {
    stopCamera();resetResult();request.current?.abort(); setFile(null); setResult(null); setError(''); setProcessing(false)
    setCategory('all'); setSelected(null)
    if(input.current) input.current.value = ''
  }

  async function detect() {
    if (!file || processing) return
    request.current?.abort()
    const ctl = new AbortController()
    request.current = ctl
    setProcessing(true); setError(''); setResult(null); setSelected(null); setCategory('all')
    try {
      setProgress('Preparing detector…'); const data=await local(file,ctl.signal,engine==='open',setProgress)
      if (!ctl.signal.aborted) setResult(data)
    } catch (e) {
      if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : 'Could not connect to the detection service.')
    } finally { if (!ctl.signal.aborted) setProcessing(false) }
  }

  function drop(e:DragEvent) {
    e.preventDefault(); dragDepth.current=0; setDragging(false); choose(e.dataTransfer.files[0])
  }

  function downloadJson() {
    if (!result) return
    const current=source==='camera'?cameraFrame:file
    if(!current)return
    saveBlob(new Blob([JSON.stringify({...result,filename:current.name,source,threshold:confidence,filter:category,detections},null,2)],{type:'application/json'}), 'visionai-results.json')
  }

  async function downloadImage() {
    const current=source==='camera'?cameraFrame:file
    if (!result || !current) return
    const canvas = document.createElement('canvas')
    const {width,height} = result
    canvas.width=width; canvas.height=height
    const ctx=canvas.getContext('2d')
    if (!ctx) return
    if(source==='camera'){
      const bitmap=await createImageBitmap(current);ctx.drawImage(bitmap,0,0,width,height);bitmap.close()
    }else if(image.current){ctx.drawImage(image.current,0,0,width,height)}else return
    const font=Math.max(12,Math.round(width/65))
    ctx.font='600 '+font+'px system-ui'
    ctx.lineWidth=Math.max(2,width/450)
    for(const d of detections) {
      const [x,y,x2,y2]=d.box
      const color=colorFor(d.class_id)
      const px=x*width,py=y*height
      ctx.strokeStyle=color; ctx.strokeRect(px,py,(x2-x)*width,(y2-y)*height)
      const text=d.label+' '+percent(d.confidence)
      const tw=ctx.measureText(text).width+10
      const yy=Math.max(0,py-font-8)
      ctx.fillStyle=color; ctx.fillRect(Math.min(px,Math.max(0,width-tw)),yy,tw,font+8)
      ctx.fillStyle='#101216';ctx.fillText(text,Math.min(px,Math.max(0,width-tw))+5,yy+font+2)
    }
    canvas.toBlob(blob=>{if(blob) saveBlob(blob,'visionai-'+current.name.replace(/\.[^.]+$/,'')+'.png')},'image/png')
  }

  return (
    <div className="shell">
      <header className="topbar">
        <a href="/" className="brand" aria-label="VisionAI home">
          <span className="brand-icon"><ScanLine size={23} strokeWidth={2}/></span>
          <span>Vision<span className="brand-ai">AI</span><span className="version">2.4</span></span>
        </a>
        <div className="top-right">
          <span className="connection connected">
            <span className="status-dot"/>On device
          </span>
        </div>
      </header>
      <main className="main">
        <div className="intro">
          <div>
            <div className="eyebrow"><span className="status-line"/> COMPUTER VISION</div>
            <h1>Detection studio<span>.</span></h1>
            <p>{engine==='standard'?'Quick scans for 80 categories, with continuous camera detection.':'Scan a photo or camera snapshot for everyday items, including small accessories.'}</p>
          </div>
          <div className="model-info"><div className="model-icon"><Layers3 size={20}/></div><div><small>Detection engine</small><strong>{engine==='open'?'Nano + OWLv2':'YOLOX-Nano'}</strong></div><span className="cpu">Local</span></div>
        </div>
        <div className="mode-bar">
          <div className="mode-group" role="group" aria-label="Input source">
            <button className={'mode-button '+(source==='image'?'active':'')} aria-pressed={source==='image'} onClick={()=>changeSource('image')}><FileImage size={17}/> Image</button>
            <button className={'mode-button '+(source==='camera'?'active':'')} aria-pressed={source==='camera'} onClick={()=>changeSource('camera')}><Camera size={17}/> Live camera</button>
          </div>
          <div className="mode-group" role="group" aria-label="Detection engine">
            <button className={'mode-button '+(engine==='standard'?'active':'')} aria-pressed={engine==='standard'} onClick={()=>changeEngine('standard')}><ScanLine size={17}/> Fast</button>
            <button className={'mode-button '+(engine==='open'?'active':'')} aria-pressed={engine==='open'} onClick={()=>changeEngine('open')}><Sparkles size={17}/> Everyday</button>
          </div>
        </div>
        <div className="guide"><span>{engine==='open'?'Watches · Glasses · Fans · Laptops · Bottles · Books · Pens':'Need watches, glasses, fans or pens? Choose Everyday.'}</span>
        <small>{engine==='open'?'First scan downloads an extra 163 MB. Use Wi-Fi. For tiny items, move closer.':'Photos and camera frames stay on this device.'}</small></div>
        {processing&&engine==='open'&&<div className="scan-status" role="status"><LoaderCircle className="spin" size={16}/>{progress}<button onClick={()=>{setCameraScanning(false);resetResult()}}>Cancel</button></div>}
        <div className="metrics">
          <Metric icon={<Box size={19}/>} label="Objects detected" value={result?String(detections.length):'—'} note={result?'Visible detections':source==='camera'?'Awaiting frame':'Awaiting image'}/>
          <Metric icon={<Layers3 size={19}/>} label="Object classes" value={result?String(Object.keys(counts).length):'—'} note={engine==='open'?'Everyday + standard classes':'80 supported categories'}/>
          <Metric icon={<Activity size={19}/>} label="Inference time" value={result?Math.round(result.inference_ms)+' ms':'—'} note={source==='camera'?cameraSamples+' frames analyzed'+(rate&&cameraScanning?' · '+rate.toFixed(1)+' detection FPS':''):'On device'}/>
        </div>
        <div className="studio">
          <section className="panel workspace">
            <div className="panel-top"><div className="panel-heading"><Focus size={19}/><h2>{source==='camera'?'Live camera':'Image workspace'}</h2></div>
              {source==='image' && file && <button className="text-button" onClick={clear}><X size={15}/> Clear</button>}
            </div>
            <div className={'stage '+(dragging?'dragging':'')} onDragEnter={e=>{e.preventDefault();dragDepth.current++;setDragging(true)}} onDragOver={e=>e.preventDefault()} onDragLeave={e=>{e.preventDefault();dragDepth.current--;if(dragDepth.current<=0)setDragging(false)}} onDrop={drop}>
              {source==='camera'?cameraStream?<div className={engine==='standard'?'camera-grid single':'camera-grid'}>
                <div className="camera-cell"><div className="camera-caption"><span className="live-dot"/> LIVE PREVIEW</div>
                <div className="image-canvas live-video"><video ref={video} autoPlay muted playsInline aria-label="Live camera preview"/>
                {engine==='standard'&&cameraScanning&&showBoxes&&detections.map(d=><BoundingBox key={d.id} item={d} active={selected===d.id} faded={selected!==null&&selected!==d.id} onSelect={()=>setSelected(selected===d.id?null:d.id)}/>)}
                </div><p>{engine==='standard'?(processing&&!result?'Loading local detector…':'On-device detection · Boxes may trail motion'):'Scan one frame on this device.'}</p></div>
                {engine!=='standard'&&<div className="camera-cell"><div className="camera-caption">{processing?<LoaderCircle size={13} className="spin"/>:<Focus size={13}/>} {processing?'ANALYZING NEXT FRAME':'LATEST ANALYZED FRAME'}</div>
                  {cameraUrl ? <div className="image-canvas camera-canvas"><img src={cameraUrl} alt="Latest analyzed camera frame"/>
                    {showBoxes&&detections.map(d=><BoundingBox key={d.id} item={d} active={selected===d.id} faded={selected!==null&&selected!==d.id} onSelect={()=>setSelected(selected===d.id?null:d.id)}/>)}
                  </div>:<div className="camera-placeholder"><Focus size={28}/><span>{processing?'Waiting for first result…':'Start scanning to see detections.'}</span></div>}
                  <p>Results match the captured snapshot.</p>
                </div>}
              </div>:<div className="drop-content"><div className="upload-emblem"><div className="emblem-inner"><Camera size={35} strokeWidth={1.5}/></div><span className="corner tl"/><span className="corner tr"/><span className="corner bl"/><span className="corner br"/></div><h3>Start your camera</h3><p>Allow browser access to analyze live frames.</p><button className="primary" onClick={startCamera} disabled={cameraStarting}>{cameraStarting?<LoaderCircle className="spin" size={17}/>:<Camera size={17}/>} {cameraStarting?'Connecting…':'Start camera'}</button><div className="file-types">Video only · No recording</div></div>:!file ? <div className="drop-content">
                <div className="upload-emblem"><div className="emblem-inner"><ImagePlus size={37} strokeWidth={1.45}/></div><span className="corner tl"/><span className="corner tr"/><span className="corner bl"/><span className="corner br"/></div>
                <h3>Drop an image here</h3><p>or browse files to start detecting objects</p>
                <button className="primary" onClick={()=>input.current?.click()}><Upload size={17}/> Select image</button>
                <div className="file-types">JPEG, PNG, WebP <span>·</span> Up to 8 MB</div>
              </div> : <div className="image-wrap">
                <div className="image-canvas">
                  {preview&&<img ref={image} src={preview} alt="Uploaded image for detection" onError={()=>setError('Cannot preview this image. Choose another file.')}/>}
                  {showBoxes&&detections.map(d=><BoundingBox key={d.id} item={d} active={selected===d.id} faded={selected!==null&&selected!==d.id} onSelect={()=>setSelected(selected===d.id?null:d.id)}/>)}
                  {processing&&<div className="processing"><LoaderCircle className="spin" size={22}/><span>{engine==='open'?progress:'Analyzing image…'}</span></div>}
                </div>
              </div>}
            </div>
            <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e:ChangeEvent<HTMLInputElement>)=>{choose(e.target.files?.[0]);e.target.value=''}}/>
            <section className="workspace-footer">
              {source==='camera'?<><div className="file-preview"><span className="file-icon"><Camera size={18}/></span><div><strong>{cameraStream?'Camera connected':'Camera off'}</strong><small>{cameraStream?(cameraScanning?'Scanning frames':'Preview only'):'Camera permission is requested only on start'}</small></div></div><div className="workspace-actions">
                {cameraStream?<><button disabled={(engine!=='standard'&&cameraScanning)} className="secondary" onClick={toggleCameraScan}>{cameraScanning?<Pause size={16}/>:<Play size={16}/>} {engine==='standard'?(cameraScanning?'Pause scan':'Resume scan'):cameraScanning?'Analyzing…':'Scan current frame'}</button><button className="secondary stop-camera" onClick={()=>{stopCamera();resetResult()}}><VideoOff size={17}/> Stop camera</button></>:null}
              </div></>:<><div className="file-preview"><span className="file-icon"><FileImage size={18}/></span><div><strong>{file?.name??'No image selected'}</strong><small>{file?fmt(file.size)+(result?' · '+result.width+' × '+result.height:''):'Select an image to begin'}</small></div></div>
              <div className="workspace-actions">{file&&<button onClick={()=>input.current?.click()} className="secondary">Replace</button>}
              <button onClick={detect} disabled={!file||processing} className="primary">{processing?<LoaderCircle className="spin" size={16}/>:<ScanLine size={17}/>} {processing?'Detecting…':result?'Run again':'Run detection'}</button></div></>}
            </section>
            {error&&<div className="alert" role="alert"><CircleAlert size={17}/><span>{error}</span><button aria-label="Dismiss error" onClick={()=>setError('')}><X size={16}/></button></div>}
          </section>
          <aside className="panel control-panel">
            <div className="panel-top"><div className="panel-heading"><Layers3 size={18}/><h2>Detection results</h2></div><span className="count-pill">{result?detections.length:0}</span></div>
            <div className="settings">
              {engine!=='open'&&confidence<.25&&<div className="setup-note">Low scores can add false detections. <button className="restore" onClick={()=>setConfidence(.3)}>Restore recommended threshold</button></div>}
              <div className="setting-header"><label htmlFor="confidence">Confidence threshold</label><output htmlFor="confidence">{percent(confidence)}</output></div>
              <input id="confidence" type="range" min={.05} max={.95} step={.05} value={confidence} onChange={e=>{setConfidence(Number(e.target.value));setSelected(null)}} style={{'--progress':((confidence-.05)/.9)*100+'%'} as CSSProperties}/>
              <div className="range-labels"><span>5% · More detections</span><span>95% · Stricter</span></div>
              <label htmlFor="category" className="filter-label">Filter by category</label>
              <div className="select-wrap"><select id="category" value={category} disabled={!result} onChange={e=>{setCategory(e.target.value);setSelected(null)}}><option value="all">All categories</option>{classes.map(c=><option key={c} value={c}>{c}</option>)}</select><ChevronDown size={15}/></div>
              <div className="toggle-row"><span>{showBoxes?<Eye size={17}/>:<EyeOff size={17}/>} Bounding boxes</span><button className={'toggle '+(showBoxes?'on':'')} role="switch" aria-label="Show bounding boxes" aria-checked={showBoxes} onClick={()=>setShowBoxes(v=>!v)}><span/></button></div>
            </div>
            <div className="result-list" aria-live="polite">
              {!result?<div className="empty-results"><div className="empty-icon"><Box size={25} strokeWidth={1.5}/></div><strong>{processing?'Detecting objects':'No detections yet'}</strong><p>{processing?'Results will appear when processing finishes.':'Choose an image or start the camera to see results here.'}</p></div>:
              detections.length===0?<div className="empty-results"><div className="empty-icon"><Focus size={25}/></div><strong>No matching objects</strong><p>Try lowering the confidence threshold or changing the category filter.</p></div>:
              <><div className="list-label"><span>DETECTED OBJECTS</span><span>CONFIDENCE</span></div>{detections.map(d=><button key={d.id} className={'detection-row '+(selected===d.id?'selected':'')} onClick={()=>setSelected(selected===d.id?null:d.id)}><span className="object-marker" style={{background:colorFor(d.class_id)}}/><span className="object-label"><strong>{d.label}</strong><small>Object {String(d.id).padStart(2,'0')}</small></span><span className="score"><strong>{percent(d.confidence)}</strong><span className="score-track"><span style={{width:percent(d.confidence),background:colorFor(d.class_id)}}/></span></span></button>)}</>}
            </div>
            <div className="export"><button className="secondary" disabled={!result} aria-label="Download annotated image" onClick={downloadImage}><Download size={16}/> Image</button><button className="secondary" disabled={!result} aria-label="Download JSON" onClick={downloadJson}><Code2 size={16}/> JSON</button></div>
          </aside>
        </div>
        <footer><span><Check size={15}/> Your images stay on this device</span><span>VisionAI v2.4 · Image & live camera</span></footer>
      </main>
    </div>
  )
}
function Metric({icon,label,value,note}:{icon:React.ReactNode;label:string;value:string;note:string}) {
  return <div className="metric"><div className="metric-icon">{icon}</div><div><div className="metric-label">{label}</div><div className="metric-value">{value}</div><div className="metric-note">{note}</div></div></div>
}
function BoundingBox({item,active,faded,onSelect}:{item:Detection;active:boolean;faded:boolean;onSelect:()=>void}) {
  const [x,y,x2,y2]=item.box
  const color=colorFor(item.class_id)
  return <button className={'bbox '+(active?'active':'')+(faded?' faded':'')} style={{left:x*100+'%',top:y*100+'%',width:(x2-x)*100+'%',height:(y2-y)*100+'%','--box-color':color} as CSSProperties} onClick={onSelect} aria-label={item.label+' '+percent(item.confidence)}><span>{item.label} {percent(item.confidence)}</span></button>
}
