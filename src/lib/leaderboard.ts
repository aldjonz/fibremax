import { dayKey, formatGrams, weekOf } from './intake.ts'

/**
 * The leaderboard. The other players are made up for now: each has a usual daily intake, varied by
 * a fixed "random" amount per day, and eats at breakfast, lunch and dinner. So their scores climb
 * through the day, agree between visits, and reset each Monday, like real people's would.
 */
export type Period = 'today' | 'week'

export interface Standing {
  id: string
  name: string
  grams: number
  rank: number
  isYou: boolean
}

const PLAYERS: { id: string; name: string; usual: number }[] = [
  { id: 'priya', name: 'Priya S', usual: 36 },
  { id: 'kwame', name: 'Kwame A', usual: 34 },
  { id: 'sofia', name: 'Sofia R', usual: 32 },
  { id: 'callum', name: 'Callum M', usual: 29 },
  { id: 'mei', name: 'Mei L', usual: 28 },
  { id: 'amelia', name: 'Amelia K', usual: 26 },
  { id: 'zain', name: 'Zain H', usual: 24 },
  { id: 'rhys', name: 'Rhys D', usual: 21 },
  { id: 'grace', name: 'Grace O', usual: 19 },
  { id: 'tom', name: 'Tom W', usual: 17 },
  { id: 'nadia', name: 'Nadia F', usual: 15 },
]

/** The same "random" number from 0 to 1 every time for the same text (FNV-1a). */
function noise(text: string): number {
  let hash = 2166136261
  for (let i = 0; i < text.length; i += 1) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619)
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
  return ((hash ^ (hash >>> 13)) >>> 0) / 4294967296
}

// Usual hour of each meal, and its share of the day's fibre.
const MEALS: [string, number, number][] = [
  ['breakfast', 7, 0.3],
  ['lunch', 12, 0.35],
  ['dinner', 18, 0.35],
]

function playerGrams(player: (typeof PLAYERS)[number], day: Date, now: Date): number {
  const seed = `${player.id}:${dayKey(day)}`
  const whole = player.usual * (0.75 + 0.5 * noise(seed))
  const hoursIn = (now.getTime() - day.getTime()) / 3_600_000
  const eaten = MEALS.reduce((sum, [meal, hour, share]) => sum + (hoursIn >= hour + 2 * noise(seed + meal) ? share : 0), 0)
  return whole * eaten
}

export function standings(yourGrams: number, period: Period, now: Date): Standing[] {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const days = period === 'today' ? [midnight] : weekOf(now).filter((day) => day <= now)
  const everyone = [
    { id: 'you', name: 'You', grams: yourGrams, isYou: true },
    ...PLAYERS.map((player) => ({
      id: player.id,
      name: player.name,
      grams: days.reduce((sum, day) => sum + playerGrams(player, day, now), 0),
      isYou: false,
    })),
  ]
  return everyone
    .sort((a, b) => b.grams - a.grams || Number(b.isYou) - Number(a.isYou))
    .map((entry, index) => ({ ...entry, rank: index + 1 }))
}

/** "1st", "2nd", "3rd", "4th", "11th". */
export function ordinal(value: number): string {
  const teen = value % 100 >= 11 && value % 100 <= 13
  const suffix = teen ? 'th' : (['th', 'st', 'nd', 'rd'][value % 10] ?? 'th')
  return `${value}${suffix}`
}

/** What it takes to move up a place. */
export function chaseText(list: Standing[]): string {
  const index = list.findIndex((player) => player.isYou)
  if (index === 0) return list[0].grams > 0 ? "You're top of the table" : 'Be the first to log some fibre'
  const ahead = list[index - 1]
  // A tie goes to you, so drawing level is enough.
  const gap = Math.max(0.1, Math.ceil((ahead.grams - list[index].grams) * 10) / 10)
  return `${formatGrams(gap)} g to overtake ${ahead.name}`
}
