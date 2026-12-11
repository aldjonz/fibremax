import type { ProductLookup } from '../types.ts'

interface OffResponse {
  status: number
  product?: {
    product_name?: string
    product_name_en?: string
    brands?: string
    nutriments?: { fiber_100g?: number | string }
    serving_quantity?: number | string
  }
}

/** Looks a barcode up in Open Food Facts (free, open data). */
export async function lookupOpenFoodFacts(code: string, signal?: AbortSignal): Promise<ProductLookup> {
  const url = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=product_name,product_name_en,brands,nutriments,serving_quantity`
  const response = await fetch(url, { signal })
  if (response.status === 404) return { status: 'not_found' }
  if (!response.ok) throw new Error(`Open Food Facts returned ${response.status}`)

  const data = (await response.json()) as OffResponse
  if (data.status !== 1 || !data.product) return { status: 'not_found' }

  const product = data.product
  const name = (product.product_name_en || product.product_name || '').trim() || `Product ${code}`
  const fibre = Number(product.nutriments?.fiber_100g)
  if (product.nutriments?.fiber_100g === undefined || !Number.isFinite(fibre)) {
    return { status: 'no_fibre', name }
  }
  const serving = Number(product.serving_quantity)
  return {
    status: 'found',
    name,
    fibrePer100g: fibre,
    servingG: serving >= 2 && serving <= 1000 ? Math.round(serving) : null,
    source: 'Open Food Facts',
  }
}
