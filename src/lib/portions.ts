/** Typical UK portions, for foods that are typed in rather than photographed. First match wins. */
const PORTIONS: [RegExp, number, string][] = [
  [/seeds?\b|chia|flax|linseed/i, 15, '1 tablespoon'],
  [/peanut butter|houmous|hummus|spread/i, 30, '2 tablespoons'],
  [/\b(almonds?|cashews?|walnuts?|peanuts?|pistachios?|hazelnuts?|brazil nuts?|nuts)\b/i, 30, '1 handful'],
  [/bread rolls?|bagels?|naan|pitta|croissant|tortilla|teacake|muffin/i, 70, '1 piece'],
  [/\bbread\b|toast/i, 80, '2 slices'],
  [/porridge oats|muesli|granola|cereal|bran|wheat biscuits|cornflakes/i, 45, '1 bowl'],
  [/porridge/i, 220, '1 bowl'],
  [/soup/i, 300, '1 bowl'],
  [/crisps|popcorn/i, 30, '1 bag'],
  [/biscuits?|oatcakes?|crackers?/i, 30, '2 biscuits'],
  [/chocolate/i, 30, '1 small bar'],
  [/\bcake\b/i, 65, '1 slice'],
  [/curry|chilli con carne|lasagne|casserole|stew|pie\b/i, 300, '1 plate'],
  [/pizza/i, 200, 'half a pizza'],
  [/pasta|rice|noodles|couscous|quinoa/i, 180, '1 serving'],
  [/baked beans/i, 200, 'half a tin'],
  [/beans?|lentils?|chick ?peas?/i, 120, '3 tablespoons'],
  [/potato(es)? chips|wedges/i, 165, '1 serving'],
  [/potato/i, 175, '1 serving'],
  [/raisins|dried/i, 30, '1 handful'],
  [/bananas?/i, 100, '1 medium'],
  [/apples?|pears?|oranges?/i, 150, '1 medium'],
  [/kiwi|plums?|satsuma|clementine/i, 70, '1 fruit'],
  [/avocado/i, 75, 'half'],
  [/eggs?\b/i, 100, '2 eggs'],
]

export function typicalPortion(foodName: string): { grams: number; portion: string } {
  const match = PORTIONS.find(([pattern]) => pattern.test(foodName))
  return match ? { grams: match[1], portion: match[2] } : { grams: 80, portion: '1 serving' }
}

/** The next portion up or down: small amounts move in small steps. */
export function stepGrams(grams: number, direction: 1 | -1): number {
  const size = direction === 1 ? grams : grams - 1
  const step = size >= 100 ? 25 : size >= 30 ? 10 : 5
  const next = direction === 1 ? (Math.floor(grams / step) + 1) * step : (Math.ceil(grams / step) - 1) * step
  return Math.min(MAX_GRAMS, Math.max(5, next))
}

export const MAX_GRAMS = 1500
