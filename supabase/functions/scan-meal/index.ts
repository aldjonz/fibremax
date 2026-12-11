// Lists the foods in a photo of a snack or plate, with a portion estimate for each.
// Records nothing: the app shows the list for the person to check first, and may cancel this
// request when it spots a barcode. The photo goes to the AI model and is then discarded; never stored.
import { AiError, aiEnabled, askText, toBase64 } from '../_shared/ai.ts'
import { matchFood, rememberEstimate, toFood } from '../_shared/foods.ts'
import { fail, json, serve } from '../_shared/http.ts'
import { allow } from '../_shared/rateLimit.ts'

const MAX_BYTES = 2_000_000
const MAX_FOODS = 10
const MAX_GRAMS = 1500

const SYSTEM = `You look at a photo of food someone in the UK is about to eat, for an app that tracks dietary fibre.
List each food you can see and estimate how much of it there is. Reply with one line per food and nothing else:
food | preparation | portion | grams | fibre per 100 g
For example:
Baked beans | canned | 4 tablespoons | 160 | 4.9
Wholemeal bread | toasted | 2 slices | 80 | 8
- Split a plate into its parts, e.g. chicken, rice and peas are three foods. Include foods with no fibre, like meat or egg. Keep a dish whose parts can't be told apart as one food, e.g. "Lasagne", "Vegetable curry", "Chilli con carne".
- List each food once, with the total amount of it. At most ${MAX_FOODS} foods, biggest first. Leave out garnishes, drinks, and anything you can't see.
- food: a short generic UK name, no brands, no cooking words. Say which kind when it changes the fibre: "Wholemeal bread" or "White bread", "Brown rice" or "White rice", "Wholewheat pasta" or "Pasta".
- preparation: one of raw, boiled, baked, roasted, fried, grilled, steamed, toasted, canned, other. Rice and pasta on a plate are "boiled". Use "canned" for baked beans.
- portion: the amount in everyday words, e.g. "1 medium", "2 slices", "3 tablespoons", "1 bowl".
- grams: a number, the weight of the edible part, as it is on the plate. Judge the size from the plate (a dinner plate is about 26 cm wide), cutlery, hands or packaging. Typical weights: slice of bread 40, tablespoon of cooked rice or beans 40, medium apple 150, peeled banana 100, egg 50, chicken breast 130, dinner portion of cooked pasta or rice 180, portion of vegetables 80.
- fibre per 100 g: a number, your best estimate of AOAC dietary fibre in grams per 100 g of the food as pictured.
- If there is no food in the photo, reply NONE.`

const capitalise = (value: string) => value.charAt(0).toUpperCase() + value.slice(1)

/** Looks up one line of the AI's reply in the UK food table; falls back to the AI's own fibre figure. Null when unusable. */
async function toItem(line: string) {
  const [food = '', preparation = '', portion = '', weight = '', estimate = ''] = line.split('|').map((part) => part.trim())
  const name = food.replace(/^[-*•\d.\s]+/, '').slice(0, 80)
  const grams = Math.round(parseFloat(weight))
  const fibre = parseFloat(estimate)
  if (!name || !Number.isFinite(grams) || grams < 1) return null

  const reference = await matchFood(name, preparation.toLowerCase(), fibre)
  let known = reference && toFood(reference)
  if (!known) {
    if (!Number.isFinite(fibre) || fibre < 0 || fibre > 60) return null
    known = toFood(await rememberEstimate(capitalise(name), fibre))
  }
  // `label` is the plain name ("White rice"); the food table's own can be a mouthful.
  return { food: known, label: capitalise(name), grams: Math.min(grams, MAX_GRAMS), portion: portion.slice(0, 40) }
}

serve(async (req) => {
  if (!aiEnabled()) return json({ status: 'unavailable' })

  const bytes = new Uint8Array(await req.arrayBuffer())
  if (bytes.length === 0) return fail(400, 'no_image')
  if (bytes.length > MAX_BYTES) return fail(413, 'image_too_large')
  if (!(await allow(req, 'photo', 30, 3600))) return fail(429, 'rate_limited')

  const type = req.headers.get('content-type')?.startsWith('image/') ? req.headers.get('content-type') : 'image/jpeg'
  let reply: string
  try {
    reply = await askText(SYSTEM, [
      { type: 'text', text: 'What foods are here, and how much of each?' },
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

  // Plain lines rather than JSON: less for the AI to write, so it's quicker, and one bad line can't spoil the rest.
  const lines = reply.split('\n').filter((line) => line.includes('|')).slice(0, MAX_FOODS)
  const items = []
  for (const item of await Promise.all(lines.map(toItem))) {
    if (!item) continue
    const same = items.find((other) => other.food.id === item.food.id)
    if (same) same.grams = Math.min(same.grams + item.grams, MAX_GRAMS)
    else items.push(item)
  }
  return json(items.length > 0 ? { status: 'match', items } : { status: 'no_match' })
})
