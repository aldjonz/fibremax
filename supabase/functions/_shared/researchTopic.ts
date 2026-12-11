// Turns a food's name into what to search PubMed for.

const STOP = new Set(
  'raw boiled dried fresh cooked canned baked frozen white brown red green whole wholemeal flesh only in and with the sauce drained plain original classic light free mix style'.split(' '),
)

const singular = (word: string) => (word.length > 3 && word.endsWith('s') ? word.slice(0, -1) : word)

// Food tables put the general word first: "Oil, olive", "Beans, chick peas, canned".
const GENERAL = new Set('beans bread flour juice lentils milk noodles nuts oil pasta peas peppers potatoes rice seeds soup tomatoes'.split(' '))

/** "Oil, olive" -> "olive oil"; "Beans, chick peas, canned" -> "chickpeas"; "Lentils, red, dried" -> "lentils". */
function everydayName(foodName: string): string {
  const [name, kind = ''] = foodName
    .toLowerCase()
    .replace(/\bchick peas?\b/g, 'chickpeas')
    .split(',')
    .map((part) => part.trim())
  if (!GENERAL.has(name) || kind.includes(' in ')) return name
  // "White", "boiled" or "plain" says nothing a study would be about.
  const says = kind.split(/\s+/).filter((word) => /^[a-z-]+$/.test(word) && !STOP.has(word)).join(' ')
  if (!says) return name
  return /(peas|beans|lentils)$/.test(says) ? says : `${says} ${name}`
}

/** "Porridge oats, raw" -> topic "porridge oats", terms ["porridge oats", "porridge oat"] / fallback ["porridge", "oat", "oats"]. */
export function topicFor(foodName: string) {
  const topic = everydayName(foodName).replace(/[^a-z\s-]/g, '').replace(/\s+/g, ' ').slice(0, 60)
  const phrase = [...new Set([topic, topic.split(' ').map(singular).join(' ')])]
  // UK shop words that papers rarely use.
  if (/\bwhole(meal|wheat)\b/.test(topic)) phrase.push(...['whole wheat', 'whole grain'].map((word) => topic.replace(/\bwhole(meal|wheat)\b/, word)))
  const words = topic.split(' ').filter((w) => w.length >= 4 && !STOP.has(w))
  const loose = [...new Set(words.flatMap((w) => [w, singular(w)]))].filter((w) => !STOP.has(w))
  return { topic, phrase, loose }
}
