import { describe, it, expect } from 'vitest'
import { visibleDetections } from './types'
import type { Detection } from './types'
const sample:Detection[]=[{id:1,class_id:0,label:'person',confidence:.9,box:[0,0,.5,.5]},{id:2,class_id:16,label:'dog',confidence:.25,box:[.2,.2,.8,.8]}]
describe('detection filters',()=> {
  it('filters by score',()=>expect(visibleDetections(sample,.3,'all').map(d=>d.id)).toEqual([1]))
  it('filters by category and confidence',()=>expect(visibleDetections(sample,.2,'dog').map(d=>d.id)).toEqual([2]))
  it('handles an empty detection list',()=>expect(visibleDetections([],.3,'all')).toEqual([]))
})
