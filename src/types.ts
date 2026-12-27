export type Detection = {
  id: number; class_id: number; label: string; confidence: number;
  box: [number, number, number, number]
}
export type Engine = "standard" | "open"
export type Result = {
   provider?: string; engine?: Engine; prompts?: string[];
  model: string; width: number; height: number; inference_ms: number;
  detections: Detection[]
}
export const COLORS = ['#56dcb2','#76a9ff','#ffbd71','#c4a3ff','#f692b8','#68d7e8']
export const colorFor = (classId: number) => COLORS[classId % COLORS.length]
export const visibleDetections = (all: Detection[], threshold: number, category: string) =>
  all.filter(d => d.confidence >= threshold && (category === 'all' || d.label === category))
