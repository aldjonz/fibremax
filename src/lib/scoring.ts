import type { Band } from './types.ts'

/** UK/EU nutrition-claim thresholds, grams of fibre per 100 g. */
export const SOURCE_OF_FIBRE_G = 3
export const HIGH_FIBRE_G = 6

export const MAX_SCORE = 100

export function bandFor(fibrePer100g: number): Band {
  if (fibrePer100g >= HIGH_FIBRE_G) return 'high'
  if (fibrePer100g >= SOURCE_OF_FIBRE_G) return 'source'
  return 'low'
}

/** Fibremax score: grams of fibre per 100 g × 10, from 0 to 100. */
export function scoreFor(fibrePer100g: number): number {
  if (!Number.isFinite(fibrePer100g) || fibrePer100g <= 0) return 0
  return Math.min(MAX_SCORE, Math.round(fibrePer100g * 10))
}

export const bandLabel: Record<Band, string> = {
  high: 'High fibre',
  source: 'Source of fibre',
  low: 'Low fibre',
}

/** Short labels for tight spaces such as legends. */
export const bandShortLabel: Record<Band, string> = {
  high: 'High',
  source: 'Source',
  low: 'Low',
}

export function formatFibre(fibrePer100g: number): string {
  return `${fibrePer100g.toFixed(1)} g`
}
