import { db } from './db.ts'
import { matchReferenceFood, type FoodRow } from './foodMatch.ts'

/** Same shape as the app's FoodMatch type. */
export const toFood = (row: FoodRow) => ({
  id: row.id,
  name: row.name,
  fibrePer100g: Number(row.fibre_per_100g),
  source: row.source,
})

async function search(q: string): Promise<FoodRow[]> {
  const { data, error } = await db.rpc('search_foods', { q, max_results: 50 })
  if (error) throw error
  return (data ?? []) as FoodRow[]
}

/** The UK food-table row for a food the AI named, or null. `expectedFibre` is the AI's own figure per 100 g. */
export const matchFood = (name: string, preparation: string, expectedFibre?: number) =>
  matchReferenceFood(name, preparation, search, expectedFibre)

/** Keeps the AI's estimate as a food row so a scan can point at it, and reuses it next time. */
export async function rememberEstimate(name: string, fibre: number): Promise<FoodRow> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  const id = `ai-${slug}`
  const { data: existing } = await db.from('foods').select('id, name, fibre_per_100g, source').eq('id', id).maybeSingle()
  if (existing) return existing as FoodRow
  const row = { id, name, fibre_per_100g: Math.round(fibre * 10) / 10, source: 'AI estimate', kind: 'ai_estimate' }
  const { error } = await db.from('foods').upsert(row)
  if (error) throw error
  return row
}
