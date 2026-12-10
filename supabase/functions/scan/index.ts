// Records a scan. The server looks up the fibre value itself, so the browser can't send its own score.
//   { method: 'barcode', code }            -> Open Food Facts (cached)
//   { method: 'typed' | 'photo', foodId }  -> a row in public.foods
import { db, insertScan } from '../_shared/db.ts'
import { fail, json, readJson, serve } from '../_shared/http.ts'
import { findProduct } from '../_shared/openFoodFacts.ts'
import { allow } from '../_shared/rateLimit.ts'

type Body = { method: 'barcode'; code: string } | { method: 'typed' | 'photo'; foodId: string }

serve(async (req) => {
  const body = await readJson<Body>(req)
  if (!body) return fail(400, 'bad_request')
  if (!(await allow(req, 'scan', 60, 600))) return fail(429, 'rate_limited')

  if (body.method === 'barcode') {
    const code = String(body.code ?? '')
    if (!/^[0-9]{6,14}$/.test(code)) return fail(400, 'bad_barcode')
    const product = await findProduct(code)
    if (!product) return json({ status: 'not_found' })
    if (product.fibrePer100g === null) return json({ status: 'no_fibre', name: product.name })
    const scan = await insertScan({
      foodName: product.name,
      method: 'barcode',
      fibrePer100g: product.fibrePer100g,
      source: 'Open Food Facts',
    })
    return json({ status: 'found', scan })
  }

  if (body.method === 'typed' || body.method === 'photo') {
    const { data: food } = await db
      .from('foods')
      .select('name, fibre_per_100g, source')
      .eq('id', String(body.foodId ?? ''))
      .maybeSingle()
    if (!food) return fail(404, 'food_not_found')
    const scan = await insertScan({
      foodName: food.name,
      method: body.method,
      fibrePer100g: Number(food.fibre_per_100g),
      source: food.source,
    })
    return json({ status: 'found', scan })
  }

  return fail(400, 'bad_method')
})
