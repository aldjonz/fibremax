import { createClient } from 'npm:@supabase/supabase-js@2'

/** Service-role client: Edge Functions are the only writers. */
export const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false },
})

export interface ScanRow {
  id: string
  food_name: string
  method: 'photo' | 'barcode' | 'typed'
  fibre_per_100g: number
  score: number
  band: 'high' | 'source' | 'low'
  source: string
  created_at: string
}

export const SCAN_COLUMNS = 'id, food_name, method, fibre_per_100g, score, band, source, created_at'

/** Same shape as the app's Scan type. */
export function toScan(row: ScanRow) {
  return {
    id: row.id,
    foodName: row.food_name,
    method: row.method,
    fibrePer100g: Number(row.fibre_per_100g),
    score: row.score,
    band: row.band,
    source: row.source,
    createdAt: row.created_at,
  }
}

export async function insertScan(scan: { foodName: string; method: ScanRow['method']; fibrePer100g: number; source: string }) {
  const { data, error } = await db
    .from('scans')
    .insert({ food_name: scan.foodName, method: scan.method, fibre_per_100g: scan.fibrePer100g, source: scan.source })
    .select(SCAN_COLUMNS)
    .single()
  if (error) throw error
  return toScan(data as ScanRow)
}
