// Names the single food in a photo. Does NOT record a scan: the app may cancel this
// request when it spots a barcode, and the server can't see that cancel.
// The photo is passed to the AI model and then discarded; it is never stored.
import { db } from '../_shared/db.ts'
import { fail, json, serve } from '../_shared/http.ts'
import { AiError, aiEnabled, askJson, toBase64 } from '../_shared/ai.ts'
import { allow } from '../_shared/rateLimit.ts'

const MAX_BYTES = 2_000_000

const SYSTEM = `You identify foods in photos for a UK app about dietary fibre.
Name the single main food in the photo. Reply with JSON only:
{"food": string | null, "preparation": "raw" | "boiled" | "baked" | "roasted" | "fried" | "grilled" | "steamed" | "dried" | "canned" | "other", "fibre_per_100g": number | null, "confidence": "high" | "medium" | "low"}
- food: a short generic UK name as a UK food composition table would list it, e.g. "Banana", "Porridge oats", "Baked beans", "Broccoli", "Pasta". No brand names, no preparation words. Any pasta shape (spaghetti, penne, fusilli) is "Pasta"; any rice is "Rice".
- preparation: how the food looks in the photo. Dry pasta or rice in a packet is "dried"; on a plate it is "boiled".
- fibre_per_100g: your best estimate of AOAC dietary fibre, in grams per 100 g of the food as pictured.
- If there is no food, or it is a mixed meal or several different foods, use null for food.`

type Guess = { food: string | null; preparation?: string; fibre_per_100g: number | null; confidence: 'high' | 'medium' | 'low' }
type FoodRow = { id: string; name: string; fibre_per_100g: number; source: string }

const toFood = (row: FoodRow) => ({
  id: row.id,
  name: row.name,
  fibrePer100g: Number(row.fibre_per_100g),
  source: row.source,
})

/** Singular of one word: "bananas" -> "banana", "peaches" -> "peach", "berries" -> "berry". */
function singular(word: string): string {
  if (word.length <= 3) return word
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (/(ches|shes|sses|xes|oes)$/.test(word)) return word.slice(0, -2)
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1)
  return word
}

/** "Porridge oats" -> "porridgeoat"; "Chick peas" -> "chickpea"; "Oranges" -> "orange". */
const normalise = (text: string) =>
  text.trim().toLowerCase().replace(/[^a-z\s]/g, '').split(/\s+/).map(singular).join('')

// CoFID files some foods under a group name first: "Beans, chick peas", "Nuts, cashew".
const GROUP_NAMES = new Set(['bean', 'nut', 'seed'])

/** The names a food-table row goes by: its first part, plus its second when filed under a group. */
function namesOf(name: string): string[] {
  const [first, second] = name.split(',').map(normalise)
  const names = GROUP_NAMES.has(first) && second ? [first, second] : [first]
  // "Cashew nuts" also answers to "Cashew".
  if (first.length > 6 && first.endsWith('nut')) names.push(first.slice(0, -3))
  return names
}

/** How typical a CoFID row is for a plain photo of the food: higher is better. */
function typicality(name: string, preparation: string): number {
  const n = name.toLowerCase()
  let score = -name.length / 50 // plainer, shorter names first
  if (preparation && preparation !== 'other' && n.includes(preparation)) score += 3
  if (n.includes('average')) score += 2
  if (preparation === 'raw' && n.includes('flesh only')) score += 1
  if (n.includes('unsalted')) score += 0.5
  if (/homemade|with |in .* sauce|fortified/.test(n)) score -= 1
  if (/\bcooking\b|peeled/.test(n)) score -= 1.5 // e.g. prefer eating apples, skin on
  return score
}

/** Finds the food-table row whose name matches the guess, closest to how it's prepared. */
async function matchReferenceFood(guess: string, preparation: string): Promise<FoodRow | null> {
  const want = normalise(guess)
  if (!want) return null
  const { data } = await db.rpc('search_foods', { q: guess, max_results: 50 })
  const candidates = ((data ?? []) as FoodRow[]).filter((row) => namesOf(row.name).includes(want))
  candidates.sort((a, b) => typicality(b.name, preparation) - typicality(a.name, preparation))
  return candidates[0] ?? null
}

/** Keeps the AI's estimate as a food row so the scan can point at it, and reuses it next time. */
async function rememberEstimate(name: string, fibre: number): Promise<FoodRow> {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)
  const id = `ai-${slug}`
  const { data: existing } = await db.from('foods').select('id, name, fibre_per_100g, source').eq('id', id).maybeSingle()
  if (existing) return existing as FoodRow
  const row = { id, name, fibre_per_100g: Math.round(fibre * 10) / 10, source: 'AI estimate', kind: 'ai_estimate' }
  const { error } = await db.from('foods').upsert(row)
  if (error) throw error
  return row
}

serve(async (req) => {
  if (!aiEnabled()) return json({ status: 'unavailable' })

  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length === 0) return fail(400, 'no_image')
  if (bytes.length > MAX_BYTES) return fail(413, 'image_too_large')
  if (!(await allow(req, 'photo', 30, 3600))) return fail(429, 'rate_limited')

  const type = req.headers.get('content-type')?.startsWith('image/') ? req.headers.get('content-type') : 'image/jpeg'
  let guess: Guess
  try {
    guess = await askJson<Guess>(SYSTEM, [
      { type: 'text', text: 'What single food is this?' },
      { type: 'image', dataUrl: `data:${type};base64,${toBase64(bytes)}` },
    ])
  } catch (error) {
    if (error instanceof AiError && error.isAccountProblem) {
      console.error(error.message)
      return json({ status: 'unavailable' })
    }
    if (error instanceof AiError && error.status === 429) return fail(429, 'busy')
    throw error
  }

  const name = typeof guess.food === 'string' ? guess.food.trim().slice(0, 80) : ''
  if (!name) return json({ status: 'no_match' })

  const preparation = String(guess.preparation ?? '').toLowerCase()
  const reference = await matchReferenceFood(name, preparation)
  if (reference) return json({ status: 'match', food: toFood(reference) })

  const fibre = Number(guess.fibre_per_100g)
  if (guess.confidence === 'low' || !Number.isFinite(fibre) || fibre < 0 || fibre > 100) {
    return json({ status: 'no_match', guess: name })
  }
  const label = name.charAt(0).toUpperCase() + name.slice(1)
  return json({ status: 'match', food: toFood(await rememberEstimate(label, fibre)) })
})
