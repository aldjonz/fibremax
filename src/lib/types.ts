export type Band = 'high' | 'source' | 'low'
export type ScanMethod = 'photo' | 'barcode' | 'typed'
export type Evidence = 'strong' | 'moderate' | 'emerging'

/** A food with a known fibre value, e.g. a row from UK CoFID data. */
export interface FoodMatch {
  id: string
  name: string
  fibrePer100g: number
  source: string
}

export interface Scan {
  id: string
  foodName: string
  method: ScanMethod
  fibrePer100g: number
  score: number
  band: Band
  source: string
  createdAt: string
}

export interface Stats {
  /** Average Fibremax score across all scans, 0-100 (0 when there are none). */
  averageScore: number
  scanCount: number
  byBand: Record<Band, number>
}

export interface ResearchSource {
  title: string
  url: string
}

export interface ResearchClaim {
  claim: string
  evidence: Evidence
  studyType: string
  sources: ResearchSource[]
}

export interface Research {
  claims: ResearchClaim[]
  /**
   * demo: placeholder cards (no backend).
   * papers: the strongest matching papers from PubMed, shown as they are.
   * ai: AI-written claims that cite those papers.
   */
  kind: 'demo' | 'papers' | 'ai'
}

/** `unavailable`: photo recognition isn't switched on (no AI key on the server). */
export type PhotoResult = { status: 'match'; food: FoodMatch } | { status: 'no_match' } | { status: 'unavailable' }

/** A barcode scan is recorded straight away when the product has a fibre figure. */
export type BarcodeScanResult =
  | { status: 'found'; scan: Scan }
  | { status: 'no_fibre'; name: string }
  | { status: 'not_found' }

/** What Open Food Facts says about a barcode (used by the demo API). */
export type ProductLookup =
  | { status: 'found'; name: string; fibrePer100g: number; servingG: number | null; source: string }
  | { status: 'no_fibre'; name: string }
  | { status: 'not_found' }

/** A food about to be logged: what it is and how much of it. */
export interface DraftItem {
  food: FoodMatch
  /** Plain name shown in the app; the food table's own can be long. */
  label: string
  grams: number
  /** The amount in everyday words ("2 slices"), or empty. */
  portion: string
}

export interface MealItem {
  foodName: string
  grams: number
  fibrePer100g: number
  fibreG: number
  source: string
}

/** Something this person ate: a snack or a whole plate. */
export interface Meal {
  id: string
  method: ScanMethod
  items: MealItem[]
  fibreG: number
  eatenAt: string
}

export type MealPhotoResult = { status: 'match'; items: DraftItem[] } | { status: 'no_match' } | { status: 'unavailable' }

export type MealBarcodeResult =
  | { status: 'found'; item: DraftItem }
  | { status: 'no_fibre'; name: string }
  | { status: 'not_found' }
