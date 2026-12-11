import type { Meal } from './types.ts'

/** UK recommendation for adults, grams of fibre a day. */
export const DAILY_GOAL_G = 30

const round1 = (value: number) => Math.round(value * 10) / 10

/** "18.4", "20", "0". */
export const formatGrams = (grams: number) => String(round1(grams))

export const fibreIn = (fibrePer100g: number, grams: number) => (fibrePer100g * grams) / 100

/** A local calendar day, e.g. "2026-12-10". */
export function dayKey(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

/** Monday to Sunday of the week `date` is in. */
export function weekOf(date: Date): Date[] {
  const monday = addDays(date, -((date.getDay() + 6) % 7))
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

export type DayTotals = ReadonlyMap<string, number>

/** Grams of fibre eaten on each local day. */
export function totalsByDay(meals: Meal[]): DayTotals {
  const totals = new Map<string, number>()
  for (const meal of meals) {
    const key = dayKey(new Date(meal.eatenAt))
    totals.set(key, (totals.get(key) ?? 0) + meal.fibreG)
  }
  return totals
}

export const totalOn = (totals: DayTotals, date: Date) => totals.get(dayKey(date)) ?? 0

// Compares at the one decimal place people see, so "30 g" always counts as 30.
export const metGoal = (grams: number) => round1(grams) >= DAILY_GOAL_G

/** Days in a row at the goal. Today only adds to it; a day that isn't over can't break it. */
export function goalStreak(totals: DayTotals, today: Date): number {
  let streak = 0
  let day = metGoal(totalOn(totals, today)) ? today : addDays(today, -1)
  while (metGoal(totalOn(totals, day))) {
    streak += 1
    day = addDays(day, -1)
  }
  return streak
}

/** Average over the last seven days, counting only days with something logged. */
export function dailyAverage(totals: DayTotals, today: Date): number {
  const logged = Array.from({ length: 7 }, (_, index) => dayKey(addDays(today, -index))).filter((key) => totals.has(key))
  if (logged.length === 0) return 0
  return logged.reduce((sum, key) => sum + (totals.get(key) ?? 0), 0) / logged.length
}

export const bestDay = (totals: DayTotals) => Math.max(0, ...totals.values())

export const weekTotal = (totals: DayTotals, today: Date) =>
  weekOf(today).reduce((sum, day) => sum + totalOn(totals, day), 0)

export interface DiaryDay {
  date: Date
  meals: Meal[]
  grams: number
}

/** Meals grouped by local day, newest first. Today always leads, even with nothing in it. */
export function mealsByDay(meals: Meal[], today: Date): DiaryDay[] {
  const days = new Map<string, DiaryDay>([[dayKey(today), { date: addDays(today, 0), meals: [], grams: 0 }]])
  for (const meal of [...meals].sort((a, b) => Date.parse(b.eatenAt) - Date.parse(a.eatenAt))) {
    const date = addDays(new Date(meal.eatenAt), 0)
    const day = days.get(dayKey(date)) ?? { date, meals: [], grams: 0 }
    day.meals.push(meal)
    day.grams += meal.fibreG
    days.set(dayKey(date), day)
  }
  return [...days.values()]
}
