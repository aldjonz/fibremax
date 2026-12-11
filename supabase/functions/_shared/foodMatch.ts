// Matches an AI's name for a food ("wholemeal toast") to a row in the UK food table
// ("Bread, wholemeal, toasted"). Pure: no Deno or database imports, so it can be unit tested.

export type FoodRow = { id: string; name: string; fibre_per_100g: number; source: string }
export type FoodSearch = (query: string) => Promise<FoodRow[]>

/** Everyday names -> the words the food table uses. */
const SYNONYMS: [RegExp, string][] = [
  [/\btoast\b/g, 'bread toasted'],
  [/\b(hummus|humous)\b/g, 'houmous'],
  [/\byoghurt\b/g, 'yogurt'],
  [/\bchick\s?peas?\b/g, 'chick peas'],
  [/\b(french fries|fries|(?<!potato |tortilla )chips)\b/g, 'potato chips'],
  [/(?<!potato )\bcrisps\b/g, 'potato crisps'],
  [/\bjacket potato(es)?\b/g, 'potato baked'],
  [/\b(wholewheat|whole wheat|wholemeal|wholegrain) (pasta|spaghetti)\b/g, 'pasta wholewheat'],
  [/(?<!pasta )\b(spaghetti|penne|fusilli|linguine|macaroni)\b/g, 'pasta'],
  [/\b(wholegrain|whole grain|wholemeal) rice\b/g, 'rice brown'],
  [/\b(garden|petit pois) peas\b|\bpetits? pois\b/g, 'peas'],
  [/\b(bell|red|green|yellow|sweet) peppers?\b/g, 'pepper capsicum'],
  [/\bpitta bread\b/g, 'bread pitta'],
  [/\bburger (bun|roll)s?\b/g, 'bread rolls white soft'],
]

/** Words that don't change which food it is. */
const FLUFF = new Set([
  'a', 'an', 'the', 'of', 'and', 'with', 'in', 'fresh', 'plain', 'cooked', 'sliced', 'slice', 'chopped', 'diced',
  'small', 'medium', 'large', 'whole', 'piece', 'serving', 'portion', 'homemade', 'stick',
  'kernel',
])

/** "boiled" and "boil" should count as the same word. */
const STEMS: Record<string, string> = {
  boiled: 'boil', baked: 'bake', roasted: 'roast', fried: 'fry', grilled: 'grill', steamed: 'steam',
  mashed: 'mash', mash: 'mash', toasted: 'toast', scrambled: 'scramble', poached: 'poach', crispy: 'crisp',
}

/** Singular of one word: "bananas" -> "banana", "peaches" -> "peach", "berries" -> "berry". */
export function singular(word: string): string {
  if (word.length <= 3) return word
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y'
  if (/(ches|shes|sses|xes|oes)$/.test(word)) return word.slice(0, -2)
  if (word.endsWith('s') && !/(ss|us|is)$/.test(word)) return word.slice(0, -1)
  return word
}

function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => STEMS[word] ?? singular(word))
}

function translate(guess: string): string {
  return SYNONYMS.reduce((text, [from, to]) => text.replace(from, to), guess.toLowerCase().trim())
}

const within = (part: string[], set: Set<string>) => part.length > 0 && part.every((word) => set.has(word))

// The table files some foods under a group first: "Beans, chick peas", "Curry, vegetable".
const GROUPS = new Set(['bean', 'nut', 'seed', 'curry', 'soup', 'bread', 'biscuit', 'cheese', 'fish'])

/** How well a row's name fits: 2 = named as this food, 1 = filed under a group, 0 = a different food. */
function fit(guessWords: Set<string>, rowName: string): 0 | 1 | 2 {
  const rowWords = new Set(words(rowName))
  // "Cashew nuts" also answers to "Cashew"; every word of the guess must be in the row.
  for (const word of guessWords) if (!rowWords.has(word)) return 0
  const [first, second = ''] = rowName.split(',').map(words)
  const main = first.length > 1 ? first.filter((word) => word !== 'nut' && !FLUFF.has(word)) : first
  if (within(main, guessWords)) return 2
  if (first.length === 1 && GROUPS.has(first[0]) && second && within(second.filter((w) => !FLUFF.has(w)), guessWords)) return 1
  return 0
}

/** How typical a row is for this food as pictured: higher is better. */
function typicality(name: string, preparation: string, guessWords: Set<string>): number {
  const n = name.toLowerCase()
  const prep = preparation === 'other' ? '' : preparation
  let score = -name.length / 50 // plainer, shorter names first
  if (prep && n.includes(prep)) score += 3
  if (prep && prep !== 'raw' && /\braw\b/.test(n)) score -= 4 // a boiled potato isn't a raw one
  if (prep !== 'raw' && prep !== 'dried' && /\b(dried|uncooked)\b/.test(n) && !/boiled|cooked/.test(n)) score -= 4
  if (!prep && /\braw\b/.test(n)) score -= 0.5
  if (/\baverage\b/.test(n)) score += 2
  if (/\b(white, average|white, toasted)\b/.test(n)) score += 0.25 // plain "bread" is usually white
  if (prep === 'raw' && /flesh (only|and skin)/.test(n)) score += 1
  if (/unsalted|flesh and skin/.test(n)) score += 0.5
  if (/homemade|with |in .* sauce|fortified/.test(n)) score -= 1
  if (/\bcooking\b|peeled/.test(n)) score -= 1.5 // e.g. prefer eating apples, skin on
  if (/condensed|concentrate|powder|as purchased|reduced fat|low fat|infant/.test(n)) score -= 2
  if (/skin only|fat only/.test(n)) score -= 5
  // Not the everyday kind, unless the name asked for it.
  for (const kind of ['brown', 'wholewheat', 'wholemeal', 'baby', 'thai', 'arborio', 'wild']) {
    if (n.includes(kind) && !guessWords.has(kind)) score -= 2
  }
  return score
}

/** Far more fibre than expected means it's another food: ground black pepper (25 g) for a bell pepper (2 g). */
const implausible = (row: FoodRow, expected: number) => Number(row.fibre_per_100g) > expected * 2.5 + 4

/**
 * Finds the food-table row for a guessed name, closest to how it's prepared. Null when nothing fits.
 * `expectedFibre` (grams per 100 g) rules out rows with the right name but the wrong food.
 */
export async function matchReferenceFood(
  guess: string,
  preparation: string,
  search: FoodSearch,
  expectedFibre = NaN,
): Promise<FoodRow | null> {
  const name = translate(guess)
  const wanted = words(name).filter((word) => !FLUFF.has(word))
  if (wanted.length === 0) return null
  const guessWords = new Set(wanted)
  const cooked = !['', 'raw', 'dried', 'other'].includes(preparation)

  // Search the whole name, then each word, so "brown rice" still finds "Rice, brown, ...".
  const queries = [...new Set([name, ...wanted.filter((word) => word.length > 2)])].slice(0, 5)
  const found = new Map<string, FoodRow>()
  for (const rows of await Promise.all(queries.map(search))) for (const row of rows) found.set(row.id, row)

  const ranked = [...found.values()]
    .map((row) => ({ row, fit: fit(guessWords, row.name) }))
    .filter((candidate) => candidate.fit > 0)
    .filter(({ row }) => !implausible(row, expectedFibre))
    // Dry grains and pulses have about three times the fibre of cooked ones: no match beats a wrong one.
    .filter(({ row }) => !(cooked && Number(row.fibre_per_100g) >= 5 && /\braw\b/i.test(row.name)))
    .map((c) => ({ ...c, score: c.fit * 2 + typicality(c.row.name, preparation, guessWords) }))
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.row ?? null
}
