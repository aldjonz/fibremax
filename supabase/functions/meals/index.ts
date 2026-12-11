// The fibre diary: what one device has eaten. There are no accounts, so each browser makes its own
// random id, and that id is the only way to reach its meals: the database has no public access to them.
//   { deviceId, action: 'list' }                  -> { meals }
//   { deviceId, action: 'add', method, items }    -> { meal }     items: [{ foodId, label, grams }]
//   { deviceId, action: 'remove', id }            -> { ok }
//   { deviceId, action: 'barcode', code }         -> a product to add, with a typical portion
// The server looks every fibre figure up itself, so the browser can't send its own total.
import { db } from '../_shared/db.ts'
import { fail, json, readJson, serve } from '../_shared/http.ts'
import { findProduct } from '../_shared/openFoodFacts.ts'
import { allow } from '../_shared/rateLimit.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BARCODE = /^[0-9]{6,14}$/
/** Barcode products are added as "barcode:5000157024671". */
const PRODUCT_PREFIX = 'barcode:'
const DIARY_DAYS = 90
const MAX_ITEMS = 20
const MAX_GRAMS = 1500
const DEFAULT_SERVING_G = 30

type MealRow = { id: string; method: string; items: unknown; fibre_g: number | string; eaten_at: string }
type Body = {
  deviceId?: unknown
  action?: unknown
  method?: unknown
  items?: unknown
  id?: unknown
  code?: unknown
}

const COLUMNS = 'id, method, items, fibre_g, eaten_at'
const round2 = (value: number) => Math.round(value * 100) / 100

const toMeal = (row: MealRow) => ({
  id: row.id,
  method: row.method,
  items: row.items,
  fibreG: Number(row.fibre_g),
  eatenAt: row.eaten_at,
})

async function list(deviceId: string) {
  const { data, error } = await db
    .from('meals')
    .select(COLUMNS)
    .eq('device_id', deviceId)
    .gte('eaten_at', new Date(Date.now() - DIARY_DAYS * 86_400_000).toISOString())
    .order('eaten_at', { ascending: false })
    .limit(1000)
  if (error) throw error
  return json({ meals: (data as MealRow[]).map(toMeal) })
}

async function findFood(id: string) {
  if (id.startsWith(PRODUCT_PREFIX)) {
    const code = id.slice(PRODUCT_PREFIX.length)
    const product = BARCODE.test(code) ? await findProduct(code) : null
    if (!product || product.fibrePer100g === null) return null
    return { name: product.name, fibrePer100g: product.fibrePer100g, source: 'Open Food Facts' }
  }
  const { data } = await db.from('foods').select('name, fibre_per_100g, source').eq('id', id).maybeSingle()
  return data && { name: data.name as string, fibrePer100g: Number(data.fibre_per_100g), source: data.source as string }
}

async function add(deviceId: string, body: Body) {
  const method = body.method
  if (method !== 'photo' && method !== 'barcode' && method !== 'typed') return fail(400, 'bad_method')
  if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > MAX_ITEMS) return fail(400, 'bad_items')

  const items = []
  for (const raw of body.items as { foodId?: unknown; label?: unknown; grams?: unknown }[]) {
    const grams = Math.round(Number(raw?.grams))
    if (!Number.isFinite(grams) || grams < 1 || grams > MAX_GRAMS) return fail(400, 'bad_grams')
    const food = await findFood(String(raw.foodId ?? ''))
    if (!food) return fail(404, 'food_not_found')
    const label = typeof raw.label === 'string' ? raw.label.trim().slice(0, 80) : ''
    items.push({
      foodName: label || food.name,
      grams,
      fibrePer100g: food.fibrePer100g,
      fibreG: round2((food.fibrePer100g * grams) / 100),
      source: food.source,
    })
  }
  const { data, error } = await db
    .from('meals')
    .insert({ device_id: deviceId, method, items, fibre_g: round2(items.reduce((sum, item) => sum + item.fibreG, 0)) })
    .select(COLUMNS)
    .single()
  if (error) throw error
  return json({ meal: toMeal(data as MealRow) })
}

async function remove(deviceId: string, id: unknown) {
  if (typeof id !== 'string' || !UUID.test(id)) return fail(400, 'bad_id')
  const { error } = await db.from('meals').delete().eq('id', id).eq('device_id', deviceId)
  if (error) throw error
  return json({ ok: true })
}

async function barcode(code: unknown) {
  if (typeof code !== 'string' || !BARCODE.test(code)) return fail(400, 'bad_barcode')
  const product = await findProduct(code)
  if (!product) return json({ status: 'not_found' })
  if (product.fibrePer100g === null) return json({ status: 'no_fibre', name: product.name })
  return json({
    status: 'found',
    item: {
      food: { id: PRODUCT_PREFIX + code, name: product.name, fibrePer100g: product.fibrePer100g, source: 'Open Food Facts' },
      label: product.name,
      grams: Math.round(product.servingG ?? DEFAULT_SERVING_G),
      portion: product.servingG === null ? '' : '1 serving',
    },
  })
}

serve(async (req) => {
  const body = await readJson<Body>(req)
  if (!body || typeof body.deviceId !== 'string' || !UUID.test(body.deviceId)) return fail(400, 'bad_request')
  const deviceId = body.deviceId.toLowerCase()
  if (!(await allow(req, 'meals', 300, 600))) return fail(429, 'rate_limited')

  if (body.action === 'list') return list(deviceId)
  if (body.action === 'add') return add(deviceId, body)
  if (body.action === 'remove') return remove(deviceId, body.id)
  if (body.action === 'barcode') return barcode(body.code)
  return fail(400, 'bad_action')
})
