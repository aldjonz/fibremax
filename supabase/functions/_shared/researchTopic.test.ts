import { describe, expect, it } from 'vitest'
import { topicFor } from './researchTopic.ts'

describe('topicFor', () => {
  it('reads food-table names the way people say them', () => {
    expect(topicFor('Oil, olive').topic).toBe('olive oil')
    expect(topicFor('Bread, rye').topic).toBe('rye bread')
    expect(topicFor('Beans, chick peas, canned, re-heated, drained').topic).toBe('chickpeas')
    expect(topicFor('Beans, red kidney, canned').topic).toBe('kidney beans')
  })

  it('leaves names alone when the rest is only how it was prepared', () => {
    expect(topicFor('Porridge oats, raw').topic).toBe('porridge oats')
    expect(topicFor('Lentils, red, split, dried, raw').topic).toBe('lentils')
    expect(topicFor('Broccoli, green, raw').topic).toBe('broccoli')
    expect(topicFor('Peas, boiled in unsalted water').topic).toBe('peas')
    expect(topicFor('Baked beans').topic).toBe('baked beans')
  })

  it('never searches for a bare colour', () => {
    expect(topicFor('Hash browns').loose).not.toContain('brown')
  })

  it('searches for the singular too', () => {
    expect(topicFor('Figs, dried').phrase).toEqual(['figs', 'fig'])
  })
})
