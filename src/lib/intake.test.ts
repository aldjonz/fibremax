import { describe, expect, it } from 'vitest'
import { bestDay, dailyAverage, dayKey, goalStreak, mealsByDay, totalOn, totalsByDay, weekOf, weekTotal } from './intake.ts'
import type { Meal } from './types.ts'

const meal = (day: string, fibreG: number): Meal => ({
  id: `${day}-${fibreG}`,
  method: 'photo',
  items: [],
  fibreG,
  // No "Z": local time, as people live it.
  eatenAt: new Date(`${day}T12:30:00`).toISOString(),
})
const today = new Date('2026-12-10T09:00:00') // a Thursday

describe('totalsByDay', () => {
  it('adds up each local day', () => {
    const totals = totalsByDay([meal('2026-12-10', 8.5), meal('2026-12-10', 4), meal('2026-12-09', 30)])
    expect(totalOn(totals, today)).toBe(12.5)
    expect(totals.get('2026-12-09')).toBe(30)
    expect(bestDay(totals)).toBe(30)
  })
})

describe('weekOf', () => {
  it('runs Monday to Sunday', () => {
    const week = weekOf(today).map(dayKey)
    expect(week[0]).toBe('2026-12-07')
    expect(week[6]).toBe('2026-12-13')
    expect(weekOf(new Date('2026-12-13T23:00:00')).map(dayKey)).toEqual(week)
  })

  it('totals only this week', () => {
    expect(weekTotal(totalsByDay([meal('2026-12-06', 50), meal('2026-12-07', 10), meal('2026-12-10', 5)]), today)).toBe(15)
  })
})

describe('goalStreak', () => {
  it("isn't broken by a today that isn't finished", () => {
    expect(goalStreak(totalsByDay([meal('2026-12-08', 31), meal('2026-12-09', 30), meal('2026-12-10', 5)]), today)).toBe(2)
  })

  it('counts today once the goal is hit', () => {
    expect(goalStreak(totalsByDay([meal('2026-12-09', 30), meal('2026-12-10', 29.96)]), today)).toBe(2)
  })

  it('stops at a missed day', () => {
    expect(goalStreak(totalsByDay([meal('2026-12-07', 40), meal('2026-12-09', 40)]), today)).toBe(1)
    expect(goalStreak(totalsByDay([]), today)).toBe(0)
  })
})

describe('dailyAverage', () => {
  it('ignores days with nothing logged and days over a week ago', () => {
    expect(dailyAverage(totalsByDay([meal('2026-12-10', 10), meal('2026-12-08', 20), meal('2026-12-01', 90)]), today)).toBe(15)
    expect(dailyAverage(totalsByDay([]), today)).toBe(0)
  })
})

describe('mealsByDay', () => {
  it('groups by day, newest first', () => {
    const days = mealsByDay([meal('2026-12-08', 4), meal('2026-12-10', 6), meal('2026-12-08', 5)], today)
    expect(days.map((day) => [dayKey(day.date), day.grams])).toEqual([
      ['2026-12-10', 6],
      ['2026-12-08', 9],
    ])
  })

  it('always starts with today', () => {
    const days = mealsByDay([meal('2026-12-09', 4)], today)
    expect(days[0]).toMatchObject({ meals: [], grams: 0 })
    expect(dayKey(days[0].date)).toBe('2026-12-10')
    expect(mealsByDay([], today)).toHaveLength(1)
  })
})
