// Names the single food in a photo. Does NOT record a scan: the app may cancel this
// request when it spots a barcode, and the server can't see that cancel.
// The photo is passed to the AI model and then discarded; it is never stored.
import { matchFood, rememberEstimate, toFood } from '../_shared/foods.ts'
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
  const reference = await matchFood(name, preparation)
  if (reference) return json({ status: 'match', food: toFood(reference) })

  const fibre = Number(guess.fibre_per_100g)
  if (guess.confidence === 'low' || !Number.isFinite(fibre) || fibre < 0 || fibre > 100) {
    return json({ status: 'no_match', guess: name })
  }
  const label = name.charAt(0).toUpperCase() + name.slice(1)
  return json({ status: 'match', food: toFood(await rememberEstimate(label, fibre)) })
})
