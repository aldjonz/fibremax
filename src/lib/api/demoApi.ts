import { bandFor, scoreFor } from '../scoring.ts'
import type { Band, Research, Scan, ScanMethod, Stats } from '../types.ts'
import { demoFoods } from './demoFoods.ts'
import { lookupOpenFoodFacts } from './openFoodFacts.ts'
import type { FibremaxApi } from './types.ts'

const STORAGE_KEY = 'fibremax:demo-scans'

function wait(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(timer)
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'))
    })
  })
}

type NewScan = { foodName: string; method: ScanMethod; fibrePer100g: number; source: string }

function toScan(input: NewScan, createdAt: Date): Scan {
  return {
    id: crypto.randomUUID(),
    ...input,
    score: scoreFor(input.fibrePer100g),
    band: bandFor(input.fibrePer100g),
    createdAt: createdAt.toISOString(),
  }
}

function seed(): Scan[] {
  const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000)
  const pick = (name: string) => demoFoods.find((food) => food.name === name)!
  return [
    toScan({ foodName: 'Porridge oats', method: 'photo', fibrePer100g: pick('Porridge oats, raw').fibrePer100g, source: 'Demo food table' }, minutesAgo(2)),
    toScan({ foodName: 'Baked beans', method: 'barcode', fibrePer100g: 3.7, source: 'Open Food Facts' }, minutesAgo(65)),
    toScan({ foodName: 'Apple', method: 'photo', fibrePer100g: pick('Apple, raw').fibrePer100g, source: 'Demo food table' }, minutesAgo(60 * 26)),
  ]
}

function load(): Scan[] {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw) return JSON.parse(raw) as Scan[]
  const seeded = seed()
  save(seeded)
  return seeded
}

function save(scans: Scan[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scans))
}

/** Generic, well-established fibre findings shown until live research summaries exist. */
function demoResearch(foodName: string): Research {
  const search = (query: string) => ({
    title: 'Search PubMed',
    url: `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(query)}`,
  })
  return {
    kind: 'demo',
    claims: [
      {
        claim: 'Higher fibre intake is linked to lower risk of heart disease and type 2 diabetes',
        evidence: 'strong',
        studyType: 'Meta-analyses',
        sources: [search('dietary fibre cardiovascular type 2 diabetes meta-analysis')],
      },
      {
        claim: 'Fibre adds bulk and helps keep you regular',
        evidence: 'moderate',
        studyType: 'Human trials',
        sources: [search('dietary fibre stool frequency randomised trial')],
      },
      {
        claim: `Fermentable fibre in foods like ${foodName.split(',')[0].trim().toLowerCase()} may feed beneficial gut bacteria`,
        evidence: 'emerging',
        studyType: 'Early human studies',
        sources: [search(`${foodName} dietary fibre gut microbiota`)],
      },
    ],
  }
}

/**
 * Runs the app without a backend: scans live in this browser's storage.
 * Barcodes use the real Open Food Facts API; photos return a fixed answer.
 * Add `?demoPhoto=nomatch` to the URL to see the "couldn't identify" path.
 */
export function createDemoApi(): FibremaxApi {
  const record = (input: NewScan) => {
    const scan = toScan({ foodName: input.foodName, method: input.method, fibrePer100g: input.fibrePer100g, source: input.source }, new Date())
    save([scan, ...load()])
    return scan
  }


  return {
    async identifyPhoto(_image, signal) {
      await wait(1400, signal)
      const noMatch = new URLSearchParams(window.location.search).get('demoPhoto') === 'nomatch'
      if (noMatch) return { status: 'no_match' }
      return { status: 'match', food: demoFoods[0] }
    },

    async scanBarcode(code) {
      const product = await lookupOpenFoodFacts(code)
      if (product.status !== 'found') return product
      return { status: 'found', scan: record({ ...product, foodName: product.name, method: 'barcode' }) }
    },

    async recordFood(food, method) {
      return record({ foodName: food.name, method, fibrePer100g: food.fibrePer100g, source: food.source })
    },

    async searchFoods(query) {
      const q = query.trim().toLowerCase()
      if (!q) return []
      return demoFoods.filter((food) => food.name.toLowerCase().includes(q)).slice(0, 6)
    },

    async getScan(id) {
      return load().find((scan) => scan.id === id) ?? null
    },

    async listScans() {
      return load()
    },

    async getStats(): Promise<Stats> {
      const scans = load()
      const byBand: Record<Band, number> = { high: 0, source: 0, low: 0 }
      for (const scan of scans) byBand[scan.band] += 1
      return {
        averageScore: scans.length ? Math.round(scans.reduce((sum, scan) => sum + scan.score, 0) / scans.length) : 0,
        scanCount: scans.length,
        byBand,
      }
    },

    async getResearch(foodName) {
      await wait(500)
      return demoResearch(foodName)
    },
  }
}
