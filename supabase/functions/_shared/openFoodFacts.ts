import { db } from './db.ts'

export type Product = { name: string; fibrePer100g: number | null }

const CACHE_DAYS = 30
// Open Food Facts asks API users to identify their app.
const USER_AGENT = 'Fibremax/0.1 (MVP demo)'

/** Looks a barcode up in the cache, then Open Food Facts. Null when the product is unknown. */
export async function findProduct(code: string): Promise<Product | null> {
  const { data: cached } = await db
    .from('products')
    .select('name, fibre_per_100g, fetched_at')
    .eq('code', code)
    .maybeSingle()
  const fresh = cached && Date.now() - Date.parse(cached.fetched_at) < CACHE_DAYS * 86_400_000
  if (cached && fresh) {
    return { name: cached.name, fibrePer100g: cached.fibre_per_100g === null ? null : Number(cached.fibre_per_100g) }
  }

  const url = `https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=product_name,product_name_en,brands,nutriments`
  const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(8000) })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`Open Food Facts ${response.status}`)
  const body = await response.json()
  if (body.status !== 1 || !body.product) return null

  const p = body.product
  const name = String(p.product_name_en || p.product_name || p.brands || 'Unnamed product').trim().slice(0, 200)
  const raw = Number(p.nutriments?.fiber_100g)
  const fibrePer100g = Number.isFinite(raw) && raw >= 0 ? Math.round(raw * 100) / 100 : null

  await db.from('products').upsert({ code, name, fibre_per_100g: fibrePer100g, fetched_at: new Date().toISOString() })
  return { name, fibrePer100g }
}
