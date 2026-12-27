import * as ort from 'onnxruntime-web/webgpu'
import tokens from './tokens.json'
import {iou} from './decode'
import type {Detection} from './types'

const aliases:Record<string,string>={wristwatch:'watch',smartwatch:'watch','ceiling fan':'fan','electric fan':'fan','water bottle':'bottle','ballpoint pen':'pen','computer mouse':'mouse','mobile phone':'cell phone'}
const targets=['wristwatch','smartwatch','eyeglasses','ceiling fan','electric fan','laptop','water bottle','bottle','book','pen','ballpoint pen','pencil','earphones','headphones','ID card','lanyard'] as const
const ids=targets.flatMap(k=>tokens[k])
const tensor=(data:number[])=>new ort.Tensor('int64',BigInt64Array.from(data.map(BigInt)),[targets.length,16])
const text={input_ids:tensor(ids),attention_mask:tensor(ids.map(v=>Number(v!==0)))}
let model:ort.InferenceSession|undefined

async function load(){
  const chunks=[]
  for(let i=0;i<8;i++){
    self.postMessage({progress:'Loading everyday model · '+(i+1)+'/8'})
    const r=await fetch(import.meta.env.BASE_URL+'everyday-'+i+'.bin')
    if(!r.ok)throw Error('Model unavailable')
    chunks.push(await r.arrayBuffer())
  }
  const bytes=await new Blob(chunks).arrayBuffer()
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
  if(hash!=='88efc8080e992f8a600c069f2cf5a33b5012dff048c1fe1991e94cdb4e3127c5')throw Error('Model integrity check failed')
  self.postMessage({progress:'Preparing detector…'})
  return ort.InferenceSession.create(new Uint8Array(bytes),{executionProviders:['wasm']})
}
export async function everyday(pixels:Uint8ClampedArray,w:number,h:number,standard:Detection[]){
  model??=await load()
  self.postMessage({progress:'Scanning everyday objects…'})
  const n=960*960, p=new Float32Array(n*3)
  for(let c=0;c<3;c++){
    const mean=[.48145466,.4578275,.40821073][c],sd=[.26862954,.26130258,.27577711][c]
    for(let i=0;i<n;i++)p[n*c+i]=(pixels[i*4+c]/255-mean)/sd
  }
  const out=await model.run({...text,pixel_values:new ort.Tensor('float32',p,[1,3,960,960])},['logits','pred_boxes'])
  const logits=out.logits.data as Float32Array,boxes=out.pred_boxes.data as Float32Array
  const norm=(v:number,size:number)=>Math.min(1,Math.max(0,v*Math.max(w,h)/size))
  const candidates=[...standard]
  for(let i=0;i<boxes.length/4;i++){
    const offset=i*targets.length
    let best=0
    for(let j=1;j<targets.length;j++)if(logits[offset+j]>logits[offset+best])best=j
    const confidence=1/(1+Math.exp(-logits[offset+best]))
    if(!(confidence>=.05))continue
    const [x,y,a,b]=boxes.subarray(4*i,4*i+4)
    const box:Detection['box']=[norm(x-a/2,w),norm(y-b/2,h),norm(x+a/2,w),norm(y+b/2,h)]
    if(box[2]<=box[0]||box[3]<=box[1])continue
    const label=aliases[targets[best]]??targets[best]
    const class_id=({laptop:63,bottle:39,book:73} as Record<string,number>)[label]??80+targets.findIndex(t=>(aliases[t]??t)===label)
    candidates.push({box,id:0,label,class_id,confidence})
  }
  const kept:Detection[]=[]
  for(const d of candidates.sort((a,b)=>b.confidence-a.confidence)){
    if(!kept.some(k=>k.label===d.label&&iou(k.box,d.box)>.4))kept.push({...d,id:kept.length+1})
    if(kept.length===300)break
  }
  return kept
}
