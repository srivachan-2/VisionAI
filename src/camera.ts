/** Capture one bounded JPEG frame. No browser-side recording or frame queue. */
export async function captureCameraFrame(video: HTMLVideoElement, maxWidth: number): Promise<File | null> {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return null
  const scale = Math.min(1, maxWidth / Math.max(video.videoWidth, video.videoHeight))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
  canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
  const context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', .86))
  return blob ? new File([blob], 'camera-frame.jpg', {type:'image/jpeg',lastModified:Date.now()}) : null
}

export function releaseCamera(stream: MediaStream | null) {
  stream?.getTracks().forEach(track => track.stop())
}

export function cameraErrorMessage(error: unknown): string {
  if (error instanceof DOMException) {
    if (error.name === 'NotAllowedError') return 'Camera permission was denied. Allow camera access in your browser and try again.'
    if (error.name === 'NotFoundError') return 'No camera was found. Connect a webcam and try again.'
    if (error.name === 'NotReadableError') return 'The camera may be busy in another app. Close that app and try again.'
  }
  return error instanceof Error ? error.message : 'Could not start the camera.'
}

export function parsePrompts(text: string): string[] {
  const list:string[]=[]
  const seen=new Set<string>()
  for(const raw of text.split(/[,\n]/)){
    const label=raw.trim().replace(/\s+/g,' ')
    if(label&&!seen.has(label.toLowerCase())){seen.add(label.toLowerCase());list.push(label)}
  }
  if (!list.length || list.length>8 || text.length>512 || list.some(s=>s.length>60)) {
    throw new Error('Enter 1–8 object names (up to 60 characters each), separated by commas.')
  }
  return list
}
