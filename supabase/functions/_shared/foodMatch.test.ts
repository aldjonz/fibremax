import { describe, expect, it } from 'vitest'
import { matchReferenceFood, type FoodRow } from './foodMatch.ts'

const TABLE: [string, number][] = [
  ['Bread, wholemeal, toasted', 8.2],
  ['Bread, wholemeal, average', 7],
  ['Banana bread, homemade', 1.8],
  ['Bananas, flesh only', 1.4],
  ['Rice, wild, boiled in unsalted water', 2.5],
  ['Rice, brown, wholegrain, boiled in unsalted water', 1.5],
  ['Rice, white, long grain, boiled in unsalted water', 0.5],
  ['Rice, white, long grain, raw', 1.1],
  ['Curry, green bean, masala, homemade', 3.1],
  ['Beans, green, boiled in unsalted water', 4.1],
  ['Beans, chick peas, canned, re-heated, drained', 7.1],
  ['Quinoa, raw', 7],
  ['Pepper, black', 25.3],
  ['Peppers, capsicum, green, raw', 2.1],
  ['Burger, beef, with bun, grilled, homemade', 0.5],
]
const rows: FoodRow[] = TABLE.map(([name, fibre_per_100g]) => ({ id: name, name, fibre_per_100g, source: 'test' }))
const match = async (guess: string, preparation: string, expectedFibre?: number) =>
  (await matchReferenceFood(guess, preparation, async () => rows, expectedFibre))?.name ?? null

describe('matchReferenceFood', () => {
  it('finds foods however the table orders their name', async () => {
    expect(await match('Wholemeal toast', 'toasted')).toBe('Bread, wholemeal, toasted')
    expect(await match('Brown rice', 'boiled')).toMatch(/^Rice, brown/)
    expect(await match('Chickpeas', 'canned')).toMatch(/^Beans, chick peas/)
  })

  it('prefers the food itself to dishes made with it', async () => {
    expect(await match('Banana', 'raw')).toBe('Bananas, flesh only')
    expect(await match('Green beans', 'boiled')).toBe('Beans, green, boiled in unsalted water')
  })

  it('picks the everyday, cooked kind', async () => {
    expect(await match('Rice', 'boiled')).toMatch(/^Rice, white.*boiled/)
  })

  it("won't use dry weights for cooked grains", async () => {
    expect(await match('Quinoa', 'boiled')).toBeNull()
  })

  it("won't mistake a spice for a vegetable", async () => {
    expect(await match('Peppers', 'fried', 2)).toBe('Peppers, capsicum, green, raw')
    expect(await match('Peppers', 'raw', 2)).toBe('Peppers, capsicum, green, raw')
  })

  it('gives up rather than guess', async () => {
    expect(await match('Dragon fruit', 'raw')).toBeNull()
    expect(await match('', 'raw')).toBeNull()
  })
})
