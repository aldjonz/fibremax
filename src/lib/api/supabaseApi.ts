import { createClient } from '@supabase/supabase-js'
import { deviceId } from '../device.ts'
import type {
  Band,
  BarcodeScanResult,
  FoodMatch,
  Meal,
  MealBarcodeResult,
  MealPhotoResult,
  PhotoResult,
  Research,
  Scan,
  ScanMethod,
  Stats,
} from '../types.ts'
import type { FibremaxApi } from './types.ts'

interface ScanRow {
  id: string
  food_name: string
  method: ScanMethod
  fibre_per_100g: number | string
  score: number
  band: Band
  source: string
  created_at: string
}

interface FoodRow {
  id: string
  name: string
  fibre_per_100g: number | string
  source: string
}

const SCAN_COLUMNS = 'id, food_name, method, fibre_per_100g, score, band, source, created_at'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const toScan = (row: ScanRow): Scan => ({
  id: row.id,
  foodName: row.food_name,
  method: row.method,
  fibrePer100g: Number(row.fibre_per_100g),
  score: row.score,
  band: row.band,
  source: row.source,
  createdAt: row.created_at,
})

const toFood = (row: FoodRow): FoodMatch => ({
  id: row.id,
  name: row.name,
  fibrePer100g: Number(row.fibre_per_100g),
  source: row.source,
})

/**
 * Reads go straight to the database (public, read-only).
 * Anything that writes or calls an outside service goes through an Edge Function.
 */
export function createSupabaseApi(url: string, key: string): FibremaxApi {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })

  async function callFunction<T>(name: string, body: BodyInit, contentType: string, signal?: AbortSignal): Promise<T> {
    const response = await fetch(`${url}/functions/v1/${name}`, {
      method: 'POST',
      headers: { apikey: key, 'Content-Type': contentType },
      body,
      signal,
    })
    if (!response.ok) throw new Error(`${name} failed (${response.status})`)
    return (await response.json()) as T
  }

  const callJson = <T,>(name: string, payload: unknown) =>
    callFunction<T>(name, JSON.stringify(payload), 'application/json')

  // The diary is private to this device, so reads go through the function too.
  const diary = <T,>(action: string, payload: object = {}) => callJson<T>('meals', { deviceId: deviceId(), action, ...payload })

  return {
    identifyMeal: (image, signal) => callFunction<MealPhotoResult>('scan-meal', image, image.type || 'image/jpeg', signal),

    findMealBarcode: (code) => diary<MealBarcodeResult>('barcode', { code }),

    listMeals: async () => (await diary<{ meals: Meal[] }>('list')).meals,

    addMeal: async (items, method) => {
      const payload = items.map((item) => ({ foodId: item.food.id, label: item.label, grams: item.grams }))
      return (await diary<{ meal: Meal }>('add', { method, items: payload })).meal
    },

    removeMeal: async (id) => {
      await diary('remove', { id })
    },

    identifyPhoto: (image, signal) => callFunction<PhotoResult>('scan-photo', image, image.type || 'image/jpeg', signal),

    scanBarcode: (code) => callJson<BarcodeScanResult>('scan', { method: 'barcode', code }),

    async recordFood(food, method) {
      const result = await callJson<{ status: 'found'; scan: Scan }>('scan', { method, foodId: food.id })
      return result.scan
    },

    async searchFoods(query) {
      if (!query.trim()) return []
      const { data, error } = await db.rpc('search_foods', { q: query, max_results: 6 })
      if (error) throw error
      return (data as FoodRow[]).map(toFood)
    },

    async getScan(id) {
      if (!UUID.test(id)) return null
      const { data, error } = await db.from('scans').select(SCAN_COLUMNS).eq('id', id).maybeSingle()
      if (error) throw error
      return data ? toScan(data as ScanRow) : null
    },

    async listScans() {
      const { data, error } = await db
        .from('scans')
        .select(SCAN_COLUMNS)
        .order('created_at', { ascending: false })
        .limit(100)
      if (error) throw error
      return (data as ScanRow[]).map(toScan)
    },

    async getStats() {
      const { data, error } = await db.rpc('scan_stats')
      if (error) throw error
      return data as Stats
    },

    getResearch: (foodName) => callJson<Research>('research', { foodName }),
  }
}
