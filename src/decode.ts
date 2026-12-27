import type { Detection } from './types'
const labels = [
    "person", "bicycle", "car", "motorcycle", "airplane", "bus", "train", "truck",
    "boat", "traffic light", "fire hydrant", "stop sign", "parking meter", "bench",
    "bird", "cat", "dog", "horse", "sheep", "cow", "elephant", "bear", "zebra",
    "giraffe", "backpack", "umbrella", "handbag", "tie", "suitcase", "frisbee",
    "skis", "snowboard", "sports ball", "kite", "baseball bat", "baseball glove",
    "skateboard", "surfboard", "tennis racket", "bottle", "wine glass", "cup",
    "fork", "knife", "spoon", "bowl", "banana", "apple", "sandwich", "orange",
    "broccoli", "carrot", "hot dog", "pizza", "donut", "cake", "chair", "couch",
    "potted plant", "bed", "dining table", "toilet", "tv", "laptop", "mouse",
    "remote", "keyboard", "cell phone", "microwave", "oven", "toaster", "sink",
    "refrigerator", "book", "clock", "vase", "scissors", "teddy bear",
    "hair drier", "toothbrush",
]
type Box=Detection['box']
export function iou(a:Box,b:Box){
  const area=(r:Box)=>(r[2]-r[0])*(r[3]-r[1])
  const intersection=Math.max(0,Math.min(a[2],b[2])-Math.max(a[0],b[0]))*
    Math.max(0,Math.min(a[3],b[3])-Math.max(a[1],b[1]))
  return intersection/(area(a)+area(b)-intersection)
}
export function decode(raw:Float32Array,w:number,h:number){
  if(raw.length!==3549*85) throw Error('Unexpected YOLOX output')
  const candidates:Detection[]=[], kept:Detection[]=[]
  const ratio=416/Math.max(w,h)
  let offset=0
  for(const stride of [8,16,32]){
    for(let y=0;y<416/stride;y++)for(let x=0;x<416/stride;x++,offset+=85){
      if(raw[offset+4]<.05)continue
      let c=0
      for(let j=1;j<80;j++)if(raw[offset+5+j]>raw[offset+5+c])c=j
      const confidence=raw[offset+4]*raw[offset+5+c]
      if(!(confidence>=.05&&confidence<=1))continue
      const cx=x+raw[offset],cy=y+raw[offset+1]
      const a=Math.exp(raw[offset+2])/2,b=Math.exp(raw[offset+3])/2
      const norm=(v:number,n:number)=>Math.max(0,Math.min(1,v*stride/(ratio*n)))
      const box:Box=[norm(cx-a,w),norm(cy-b,h),norm(cx+a,w),norm(cy+b,h)]
      if((box[2]-box[0])*w>=1&&(box[3]-box[1])*h>=1)
        candidates.push({id:0,class_id:c,label:labels[c],confidence,box})
    }
  }
  for(const d of candidates.sort((a,b)=>b.confidence-a.confidence)){
    if(kept.some(k=>k.class_id===d.class_id&&iou(k.box,d.box)>.45))continue
    d.id=kept.length+1
    kept.push(d)
    if(kept.length===300)break
  }
  return kept
}
