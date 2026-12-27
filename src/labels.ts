// Prefer the most confident labels. Keep all boxes and sidebar rows accessible.
export function placeLabels(root: HTMLElement) {
  const occupied: number[][]=[]
  const bounds=root.getBoundingClientRect()
  if(!bounds.width || !bounds.height) return
  const buttons=Array.from(root.querySelectorAll<HTMLElement>('.bbox'))
  buttons.sort((a,b)=>Number(b.classList.contains('active'))-Number(a.classList.contains('active')))
  const rows=buttons.map(button=>{
    const tag=button.querySelector('span')!
    return {tag,box:button.getBoundingClientRect(),w:tag.offsetWidth,h:tag.offsetHeight}
  })
  for(const {tag,box,w,h} of rows){
    const spots=[[box.left,box.top],[box.right-w,box.top],[box.left,box.bottom-h],[box.right-w,box.bottom-h],[box.left,box.top-h]]
    tag.style.visibility='hidden'
    for(const [x,y] of spots){
      const left=Math.max(bounds.left,Math.min(bounds.right-w,x))
      const top=Math.max(bounds.top,Math.min(bounds.bottom-h,y))
      if(occupied.some(([a,b,c,d])=>left<c+2 && left+w>a-2 && top<d+2 && top+h>b-2))continue
      occupied.push([left,top,left+w,top+h])
      tag.style.left=left-box.left-2+'px'
      tag.style.top=top-box.top-2+'px'
      tag.style.visibility='visible'
      break
    }
  }
}
