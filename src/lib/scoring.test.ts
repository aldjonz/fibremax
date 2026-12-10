import { describe, expect, it } from 'vitest'
import { bandFor, scoreFor } from './scoring.ts'

describe('bandFor', () => {
  it('uses the UK claim thresholds', () => {
    expect(bandFor(0)).toBe('low')
    expect(bandFor(2.9)).toBe('low')
    expect(bandFor(3)).toBe('source')
    expect(bandFor(5.9)).toBe('source')
    expect(bandFor(6)).toBe('high')
    expect(bandFor(34)).toBe('high')
  })
})

describe('scoreFor', () => {
  it('is fibre per 100 g times ten', () => {
    expect(scoreFor(9)).toBe(90)
    expect(scoreFor(3.7)).toBe(37)
    expect(scoreFor(0.44)).toBe(4)
  })

  it('caps at 100 and never goes negative', () => {
    expect(scoreFor(34.4)).toBe(100)
    expect(scoreFor(-1)).toBe(0)
    expect(scoreFor(Number.NaN)).toBe(0)
  })
})
