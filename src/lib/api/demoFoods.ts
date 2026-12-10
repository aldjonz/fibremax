import type { FoodMatch } from '../types.ts'

/**
 * A small stand-in for the UK CoFID food table, used until the Supabase
 * backend loads the real dataset. Fibre values are approximate (g per 100 g)
 * and only for the demo.
 */
const rows: [string, number][] = [
  ['Porridge oats, raw', 9.0],
  ['Chia seeds', 34.4],
  ['Lentils, red, boiled', 7.9],
  ['Chickpeas, canned, drained', 6.4],
  ['Baked beans in tomato sauce', 3.7],
  ['Bread, wholemeal', 7.0],
  ['Bread, white', 2.7],
  ['Pasta, white, dried', 3.0],
  ['Pasta, white, boiled', 1.8],
  ['Pasta, wholemeal, dried', 9.0],
  ['Pasta, wholemeal, boiled', 4.5],
  ['Pasta, fresh, cooked', 1.8],
  ['Rice, white, boiled', 0.4],
  ['Rice, brown, boiled', 1.8],
  ['Apple, raw', 2.4],
  ['Banana', 2.6],
  ['Raspberries', 6.5],
  ['Broccoli, boiled', 3.3],
  ['Carrots, raw', 2.8],
  ['Almonds', 12.5],
  ['Avocado', 6.7],
  ['Sweet potato, baked', 3.3],
  ['Frozen peas, boiled', 5.1],
]

export const demoFoods: FoodMatch[] = rows.map(([name, fibrePer100g], index) => ({
  id: `demo-${index}`,
  name,
  fibrePer100g,
  source: 'Demo food table',
}))
