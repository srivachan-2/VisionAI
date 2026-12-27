import {everyday} from './everyday'
import * as ort from 'onnxruntime-web/webgpu'
import wasm from '../node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.jsep.wasm?url'
import { decode } from './decode'
ort.env.wasm.numThreads=1
ort.env.wasm.wasmPaths={wasm:new URL(wasm,self.location.href).href}
let session:ort.InferenceSession|undefined
let gpu='gpu' in navigator
async function run(input:ort.Tensor){
  session??=await ort.InferenceSession.create(import.meta.env.BASE_URL+'yolox_nano.onnx',{executionProviders:[gpu?'webgpu':'wasm']})
  const out=await session.run({[session.inputNames[0]]:input})
  return out[session.outputNames[0]].data as Float32Array
}
self.onmessage=async({data:{pixels,width,height,extra}})=>{
  try{
    const start=performance.now()
    const n=416*416, bgr=new Float32Array(n*3)
    for(let i=0;i<n;i++){
      bgr[i]=pixels[i*4+2]
      bgr[i+n]=pixels[i*4+1]
      bgr[i+2*n]=pixels[i*4]
    }
    const input=new ort.Tensor('float32',bgr,[1,3,416,416])
    let raw
    try{raw=await run(input)}catch(error){
      if(!gpu)throw error
      gpu=false
      await session?.release().catch(()=>{})
      session=undefined
      raw=await run(input)
    }
    let detections=decode(raw,width,height)
    if(extra)detections=await everyday(extra,width,height,detections)
    self.postMessage({width,height,detections,model:extra?'YOLOX-Nano + OWLv2':'YOLOX-Nano',engine:extra?'open':'standard',
      provider:extra?'Hybrid':gpu?'WebGPU':'WASM',inference_ms:performance.now()-start})
  }catch(e){console.error(e);self.postMessage({error:'Detection failed. Try Fast mode or reload in a current browser. No image was uploaded.'})}
}
