import {expect,it} from 'vitest'
import {decode} from './decode'
it('rejects wrong output shape',()=>expect(()=>decode(new Float32Array(1),1,1)).toThrow())
it('maps landscape coordinates, suppresses duplicates and preserves different classes',()=>{
  const raw=new Float32Array(3549*85)
  for(let i=0;i<3;i++){
    raw.set([10-i,10,Math.log(4),Math.log(4),1],85*i)
    raw[85*i+5+(i===2?1:0)]=.9
  }
  const result=decode(raw,832,416)
  expect(result.map(d=>d.label)).toEqual(['person','bicycle'])
  expect(result[0].box[0]).toBeCloseTo(64/416)
  expect(result[0].box[1]).toBeCloseTo(64/208)
})
it('drops padded regions and empty outputs',()=>{
  const raw=new Float32Array(3549*85)
  raw.set([40,12,0,0,1,1])
  expect(decode(raw,208,416)).toEqual([])
})
