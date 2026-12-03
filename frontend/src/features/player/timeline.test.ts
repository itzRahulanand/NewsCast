import { describe, expect, it } from 'vitest'
import { CHUNKS, SENTENCES } from '../../test/fixtures'
import { chunkIndexAt, estimateDuration, sentenceIndexAt, sentenceStart } from './timeline'

describe('timeline', () => {
  it('finds the chunk for a global time', () => {
    expect(chunkIndexAt(CHUNKS, 0)).toBe(0)
    expect(chunkIndexAt(CHUNKS, 9.9)).toBe(0)
    expect(chunkIndexAt(CHUNKS, 10)).toBe(1)
    expect(chunkIndexAt(CHUNKS, 99)).toBe(1)
  })

  it('finds the sentence being spoken', () => {
    expect(sentenceIndexAt([], 3)).toBe(-1)
    expect(sentenceIndexAt(CHUNKS, 0)).toBe(0)
    expect(sentenceIndexAt(CHUNKS, 4.5)).toBe(1)
    expect(sentenceIndexAt(CHUNKS, 12)).toBe(2)
    expect(sentenceIndexAt(CHUNKS, 19)).toBe(3)
  })

  it('looks up sentence start times only for ready audio', () => {
    expect(sentenceStart(CHUNKS, 3)).toBe(15)
    expect(sentenceStart(CHUNKS.slice(0, 1), 3)).toBeNull()
  })

  it('is exact when complete and extrapolates while generating', () => {
    expect(estimateDuration(SENTENCES, CHUNKS, 2)).toBe(20)
    const estimate = estimateDuration(SENTENCES, CHUNKS.slice(0, 1), 2)
    // First two sentences (33 chars) took 10s; the remaining 29 chars should take ~8.8s.
    expect(estimate).toBeCloseTo(10 + (29 * 10) / 33, 5)
  })
})
