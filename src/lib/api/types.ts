import type {
  BarcodeScanResult,
  DraftItem,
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

/** Everything the screens need from the backend. Demo and Supabase both implement it. */
export interface FibremaxApi {
  // ---- The fibre diary ----
  /** Lists the foods in a photo with portion estimates. Must honour `signal`, like identifyPhoto. Records nothing. */
  identifyMeal(image: Blob, signal?: AbortSignal): Promise<MealPhotoResult>
  /** Looks a barcode up without recording it. */
  findMealBarcode(code: string): Promise<MealBarcodeResult>
  /** Everything this device logged in the last 90 days, newest first. */
  listMeals(): Promise<Meal[]>
  addMeal(items: DraftItem[], method: ScanMethod): Promise<Meal>
  removeMeal(id: string): Promise<void>

  // ---- The research path: score a single food (hidden for now) ----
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
  /** What studies say about a food. Also used by the meal screens. */
  getResearch(foodName: string): Promise<Research>
}
