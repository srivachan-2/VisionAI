import type {Result} from './types'
let worker:Worker|undefined
// A single request owns the worker. Abort terminates any pending model load or inference.
export async function local(file:File,signal:AbortSignal,extended:boolean,progress:(s:string)=>void):Promise<Result>{
  const image=await createImageBitmap(file)
  if(image.width*image.height>20_000_000){image.close();throw Error("Choose an image up to 20 megapixels.")}
  const {width,height}=image
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=416
  const ctx=canvas.getContext('2d')!
  const scale=416/Math.max(width,height)
  let extra:Uint8ClampedArray|undefined
  if(extended){
    const c=document.createElement("canvas"); c.width=c.height=960
    const g=c.getContext("2d")!,r=960/Math.max(width,height)
    g.drawImage(image,0,0,Math.max(1,Math.round(width*r)),Math.max(1,Math.round(height*r)))
    extra=g.getImageData(0,0,960,960).data
  }
  try{
    signal.throwIfAborted()
    ctx.fillStyle='rgb(114,114,114)'
    ctx.fillRect(0,0,416,416)
    ctx.drawImage(image,0,0,Math.max(1,Math.floor(width*scale)),Math.max(1,Math.floor(height*scale)))
  }finally{image.close()}
  const pixels=ctx.getImageData(0,0,416,416).data
  const current=worker??=new Worker(new URL('./inference.worker.ts',import.meta.url),{type:'module'})
  return new Promise((resolve,reject)=>{
    function cleanup(){
      clearTimeout(timer)
      signal.removeEventListener('abort',abort)
      current.onmessage=current.onerror=null
    }
    function fail(message:string){
      cleanup()
      current.terminate()
      worker=undefined
      reject(new Error(message))
    }
    const abort=()=>fail('Cancelled')
    const timer=setTimeout(()=>fail('Local detection timed out. Please retry.'),extended?240000:60000)
    signal.addEventListener('abort',abort,{once:true})
    current.onerror=()=>fail('Browser worker unavailable. Please reload.')
    current.onmessage=({data})=>{
      if(data.progress){progress(data.progress);return}
      if(data.error)return fail(data.error)
      cleanup()
      resolve(data)
    }
    current.postMessage({pixels,width,height,extra},extra?[pixels.buffer,extra.buffer]:[pixels.buffer])
  })
}
