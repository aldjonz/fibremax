import { describe, expect, it } from 'vitest'
import { stepGrams, typicalPortion } from './portions.ts'

describe('typicalPortion', () => {
  it('knows everyday foods', () => {
    expect(typicalPortion('Bread, wholemeal, average').portion).toBe('2 slices')
    expect(typicalPortion('Porridge oats, unfortified').grams).toBe(45)
    expect(typicalPortion('Porridge, made with water').grams).toBe(220)
    expect(typicalPortion('Baked beans, canned in tomato sauce').grams).toBe(200)
  })

  it('has a fallback', () => {
    expect(typicalPortion('Asparagus, steamed').grams).toBe(80)
  })
})

describe('stepGrams', () => {
  it('moves in round steps', () => {
    expect(stepGrams(120, 1)).toBe(125)
    expect(stepGrams(120, -1)).toBe(100)
    expect(stepGrams(100, -1)).toBe(90)
    expect(stepGrams(30, -1)).toBe(25)
    expect(stepGrams(17, 1)).toBe(20)
  })

  it('stays within limits', () => {
    expect(stepGrams(5, -1)).toBe(5)
    expect(stepGrams(1490, 1)).toBe(1500)
  })
})
