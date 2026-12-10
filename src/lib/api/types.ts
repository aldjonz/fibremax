import type { BarcodeScanResult, FoodMatch, PhotoResult, Research, Scan, Stats } from '../types.ts'

/** Everything the screens need from the backend. Demo and Supabase both implement it. */
export interface FibremaxApi {
  /** Names a single food in a photo. Must honour `signal` so a barcode can cancel it. Records nothing. */
  identifyPhoto(image: Blob, signal?: AbortSignal): Promise<PhotoResult>
  /** Looks a barcode up and, when it has a fibre figure, records the scan. */
  scanBarcode(code: string): Promise<BarcodeScanResult>
  /** Records a scan of a known food (from a photo match or typed search). */
  recordFood(food: FoodMatch, method: 'photo' | 'typed'): Promise<Scan>
  searchFoods(query: string): Promise<FoodMatch[]>
  getScan(id: string): Promise<Scan | null>
  listScans(): Promise<Scan[]>
  getStats(): Promise<Stats>
  getResearch(foodName: string): Promise<Research>
}
