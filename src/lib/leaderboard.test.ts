import { describe, expect, it } from 'vitest'
import { ordinal, standings } from './leaderboard.ts'

const at = (time: string) => new Date(`2026-12-10T${time}:00`)
const gramsOf = (list: ReturnType<typeof standings>, id: string) => list.find((entry) => entry.id === id)!.grams

describe('standings', () => {
  it('ranks everyone by fibre, with you among them', () => {
    const list = standings(60, 'today', at('12:00'))
    expect(list[0].isYou).toBe(true)
    expect(list.map((entry) => entry.rank)).toEqual(list.map((_, index) => index + 1))
    for (let i = 1; i < list.length; i += 1) expect(list[i - 1].grams).toBeGreaterThanOrEqual(list[i].grams)
  })

  it('puts you last of everyone who has eaten when you have not', () => {
    expect(standings(0, 'week', at('22:00')).at(-1)!.isYou).toBe(true)
  })

  it('gives other players scores that only climb, and agree between visits', () => {
    const [early, late] = [standings(0, 'today', at('09:30')), standings(0, 'today', at('21:00'))]
    for (const { id } of early) expect(gramsOf(late, id)).toBeGreaterThanOrEqual(gramsOf(early, id))
    expect(standings(5, 'week', at('21:00'))).toEqual(standings(5, 'week', at('21:00')))
    expect(gramsOf(standings(0, 'today', at('06:00')), 'priya')).toBe(0)
  })
})

describe('ordinal', () => {
  it('reads naturally', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st'])
  })
})
