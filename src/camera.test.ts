import { describe, it, expect, vi } from 'vitest'
import { parsePrompts, releaseCamera } from './camera'

describe('prompt and camera helpers',()=>{
  it('normalizes and deduplicates object prompts',()=>expect(parsePrompts('watch, Watch, glasses\n blue lanyard')).toEqual(['watch','glasses','blue lanyard']))
  it('rejects empty, too long, or too many prompts',()=>{
    expect(()=>parsePrompts(' ,  ')).toThrow()
    expect(()=>parsePrompts('a'.repeat(61))).toThrow()
    expect(()=>parsePrompts(Array.from({length:9},(_,i)=>String(i)).join(','))).toThrow()
  })
  it('stops every camera track',()=>{
    const first=vi.fn(), second=vi.fn()
    releaseCamera({getTracks:()=>[{stop:first},{stop:second}]} as unknown as MediaStream)
    expect(first).toHaveBeenCalledOnce()
    expect(second).toHaveBeenCalledOnce()
  })
})
