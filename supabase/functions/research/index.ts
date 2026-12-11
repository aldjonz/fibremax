// Research cards about fibre and gut health for a food.
// Papers come from PubMed (free, no key). With an AI provider set (see _shared/ai.ts), it turns the
// abstracts into three plain-English claims that cite only those papers; without it, the
// strongest papers are shown as they are. A food nobody has studied gets no claims, rather than
// ones about something else. Results are cached per food in public.research.
import { db } from '../_shared/db.ts'
import { fail, json, readJson, serve } from '../_shared/http.ts'
import { aiEnabled, askJson, askText } from '../_shared/ai.ts'
import { allow } from '../_shared/rateLimit.ts'
import { topicFor } from '../_shared/researchTopic.ts'

type Evidence = 'strong' | 'moderate' | 'emerging'
type Claim = { claim: string; evidence: Evidence; studyType: string; sources: { title: string; url: string }[] }
type Paper = { pmid: string; title: string; url: string; year: string; types: string[]; abstract: string; cited: number }

// Raise this when the rules below change, so summaries made under the old ones aren't reused.
const CACHE_VERSION = 'v3:'

const EUTILS = 'https://eutils.ncbi.nlm.nih.gov/entrez/eutils'
const anyOf = (terms: string[]) => '(' + terms.map((t) => `"${t}"[tiab]`).join(' OR ') + ')'
const FIBRE_GUT =
  '(fibre[tiab] OR fiber[tiab] OR "dietary fiber"[mh]) AND (gut[tiab] OR microbiota[tiab] OR microbiome[tiab] OR bowel[tiab] OR constipation[tiab] OR colon[tiab])'

/** NCBI allows ~3 requests a second without a key: retry once after a short pause if we hit it. */
async function ncbi(url: string): Promise<Response> {
  const go = () => fetch(url, { signal: AbortSignal.timeout(10_000) })
  const first = await go()
  if (first.status !== 429) return first
  await new Promise((resolve) => setTimeout(resolve, 1100))
  return go()
}

/** PubMed search (free, no key at this volume), best match first. */
async function searchPapers(foodTerms: string[]): Promise<Paper[]> {
  const base = [anyOf(foodTerms), FIBRE_GUT, 'hasabstract', 'english[la]', '2000:3000[dp]'].join(' AND ')
  // PubMed's standard filter for "not animal-only" studies.
  const term = `(${base}) NOT (animals[mh] NOT humans[mh])`
  const search = new URLSearchParams({ db: 'pubmed', term, retmode: 'json', retmax: '25', sort: 'relevance', tool: 'fibremax' })
  const found = await ncbi(`${EUTILS}/esearch.fcgi?${search}`)
  if (!found.ok) throw new Error(`PubMed search ${found.status}`)
  const ids: string[] = (await found.json()).esearchresult?.idlist ?? []
  if (ids.length === 0) return []

  const summary = new URLSearchParams({ db: 'pubmed', id: ids.join(','), retmode: 'json', tool: 'fibremax' })
  const summarised = await ncbi(`${EUTILS}/esummary.fcgi?${summary}`)
  if (!summarised.ok) throw new Error(`PubMed summary ${summarised.status}`)
  const result = (await summarised.json()).result ?? {}
  return ids
    .map((id, order) => ({ id, order, r: result[id] as Record<string, any> | undefined }))
    .filter(({ r }) => r?.title)
    .map(({ id, order, r }) => ({
      pmid: id,
      title: String(r!.title).replace(/<[^>]+>/g, '').replace(/\.$/, ''),
      url: `https://pubmed.ncbi.nlm.nih.gov/${id}/`,
      year: String(r!.pubdate ?? '').slice(0, 4),
      types: (r!.pubtype ?? []) as string[],
      abstract: '',
      // PubMed has no citation counts; keep its best-match order as the tie-breaker.
      cited: -order,
    }))
}

/** Abstracts from PubMed E-utilities (free, no key needed at this volume). */
async function addAbstracts(papers: Paper[]): Promise<Paper[]> {
  const ids = papers.map((p) => p.pmid).join(',')
  const url = `${EUTILS}/efetch.fcgi?db=pubmed&retmode=xml&rettype=abstract&tool=fibremax&id=${ids}`
  const response = await ncbi(url)
  if (!response.ok) throw new Error(`PubMed ${response.status}`)
  const xml = await response.text()
  const byId = new Map<string, string>()
  for (const article of xml.split('<PubmedArticle>').slice(1)) {
    const pmid = article.match(/<PMID[^>]*>(\d+)<\/PMID>/)?.[1]
    const parts = [...article.matchAll(/<AbstractText([^>]*)>([\s\S]*?)<\/AbstractText>/g)].map(([, attrs, text]) => {
      const label = attrs.match(/Label="([^"]+)"/)?.[1]
      return `${label ? `${label}: ` : ''}${text.replace(/<[^>]+>/g, '')}`
    })
    if (pmid) byId.set(pmid, parts.join(' ').replace(/\s+/g, ' ').slice(0, 1200))
  }
  return papers.map((p) => ({ ...p, abstract: byId.get(p.pmid) ?? '' })).filter((p) => p.abstract)
}

// Titles that are about farming, animals or lab work rather than people eating food.
const OFF_TOPIC = /\b(crops?|soils?|plants?|poultry|broilers?|chickens?|pigs?|piglets?|swine|rats?|mice|mouse|murine|cattle|cows?|fish|hens?|laying|livestock|ruminants?|lambs?|calves|infants?|dogs?|cats?|horses?|fertili[sz]ers?|inoculants?|in vitro)\b/i
const ON_TOPIC = /\b(fib(re|er)s?|gut|microbio\w*|bowel|constipation|colon\w*|prebiotic\w*|stool)\b/i
const relevance = (p: Paper) => (OFF_TOPIC.test(p.title) ? -10 : 0) + (ON_TOPIC.test(p.title) ? 1 : 0)

/** On-topic first, then strongest study type, then PubMed's best-match order. */
const strongestFirst = (papers: Paper[]) =>
  papers
    .filter((p) => relevance(p) >= 0)
    .sort((a, b) => relevance(b) - relevance(a) || rank(b).score - rank(a).score || b.cited - a.cited)

function rank(paper: Paper): { evidence: Evidence; studyType: string; score: number } {
  const has = (t: string) => paper.types.some((type) => type.toLowerCase() === t)
  if (has('meta-analysis')) return { evidence: 'strong', studyType: 'Meta-analysis', score: 3 }
  if (has('systematic review')) return { evidence: 'strong', studyType: 'Systematic review', score: 3 }
  if (has('randomized controlled trial')) return { evidence: 'moderate', studyType: 'Randomised trial', score: 2 }
  if (has('clinical trial')) return { evidence: 'moderate', studyType: 'Clinical trial', score: 2 }
  if (has('review')) return { evidence: 'emerging', studyType: 'Review', score: 1 }
  return { evidence: 'emerging', studyType: 'Study', score: 0 }
}

/** No AI: show the three strongest, most cited papers as cards. */
function papersAsClaims(papers: Paper[]): Claim[] {
  return strongestFirst(papers)
    .slice(0, 3)
    .map((paper) => {
      const { evidence, studyType } = rank(paper)
      return { claim: paper.title, evidence, studyType: `${studyType}${paper.year ? `, ${paper.year}` : ''}`, sources: [{ title: 'Read on PubMed', url: paper.url }] }
    })
}

const SYSTEM = `You write short, careful research summaries for a UK app about dietary fibre and gut health.
You are given numbered paper abstracts. Write up to 3 claims about how people eating the named food, or the fibre in it, affects gut health.
Rules:
- Every claim must be about the named food itself. Skip any abstract that only mentions it in passing, is about a different food, or is about feeding farm animals. Never stretch a finding about another food to fit.
- If only one or two abstracts are really about it, write one or two claims. If none are, reply {"claims": []}. That is a good answer.
- Only gut health: gut bacteria, digestion, regularity. Nothing about treating, easing or preventing an illness, allergy or intolerance.
- Never say how much fibre the food contains, or that it is high in or a source of fibre.
- Each claim must be directly supported by the abstracts you cite. Never use outside knowledge or invent findings.
- Plain English for the public, at most 120 characters, no medical advice, no hype. Use UK spelling ("fibre").
- Call the food by its everyday name without how it is prepared: "oats", not "raw oats"; "lentils", not "boiled red lentils".
- Prefer claims backed by human studies. If a claim rests on animal or lab studies, say so in the claim ("in animal studies, ...").
- evidence: "strong" for meta-analyses or systematic reviews of human studies; "moderate" for human trials; "emerging" otherwise.
- studyType: a short label such as "Meta-analysis", "Human trials", "Observational studies", "Animal studies", "Lab studies".
- sources: the numbers of the abstracts that support the claim (1 to 3 numbers).
Reply with JSON only: {"claims": [{"claim": string, "evidence": "strong" | "moderate" | "emerging", "studyType": string, "sources": number[]}]}`

async function aiClaims(foodName: string, found: Paper[]): Promise<Claim[]> {
  const papers = await addAbstracts(strongestFirst(found).slice(0, 8))
  if (papers.length === 0) return []
  const listed = papers
    .map((p, i) => `[${i + 1}] ${p.title} (${p.year}; ${p.types.join(', ') || 'article'})\n${p.abstract}`)
    .join('\n\n')
  const reply = await askJson<{ claims?: Array<{ claim?: string; evidence?: string; studyType?: string; sources?: number[] }> }>(
    SYSTEM,
    `Food: ${foodName}\n\nAbstracts:\n\n${listed}`,
  )
  const claims = (reply.claims ?? [])
    .map((c) => {
      const cited = [...new Set(c.sources ?? [])].map((n) => papers[Number(n) - 1]).filter(Boolean)
      // Evidence level comes from the strongest cited paper's publication type, not from the model.
      const best = cited.map(rank).sort((a, b) => b.score - a.score)[0]
      const aiLabel = String(c.studyType ?? '').trim().slice(0, 40)
      return {
        claim: String(c.claim ?? '').trim().slice(0, 160),
        evidence: best?.evidence ?? 'emerging',
        // Keep the model's label (e.g. "Animal studies") only where PubMed's type is generic.
        studyType: best && best.score > 0 ? best.studyType : aiLabel || 'Study',
        cited,
        sources: cited.map((p) => ({ title: p.title.length > 60 ? `${p.title.slice(0, 57)}…` : p.title, url: p.url })),
      }
    })
    // How much fibre is in a food comes from the food data, never from the AI.
    .filter((c) => c.claim && c.sources.length > 0 && !/\b(high in|rich in|source of|low in|contains?)\b.*\bfib(re|er)\b/i.test(c.claim))
    .slice(0, 3)
  return supported(foodName, claims)
}

const CHECK_SYSTEM = `You check claims in a health app against the research papers they cite. Be strict: people may act on these.
For each numbered claim, answer "yes" only if all of these are true:
- The cited abstract itself reports that finding. Not merely something similar, and not something you know from elsewhere.
- The finding is about the named food or fibre from it. Not a different food, not a whole diet that happens to include it, not a diet that limits or avoids it.
- It is about gut health, gut bacteria, digestion or regularity, and does not suggest the food treats, eases or prevents an illness, allergy or intolerance.
- If the study was in animals or a lab, the claim says so.
Otherwise answer "no". Reply with one line per claim and nothing else, like:
1 yes
2 no`

/** A second look: keeps only the claims that the papers they cite really make. */
async function supported(foodName: string, claims: (Claim & { cited: Paper[] })[]): Promise<Claim[]> {
  if (claims.length === 0) return []
  const listed = claims
    .map((c, i) => `Claim ${i + 1}: ${c.claim}\nCited:\n${c.cited.map((p) => `- ${p.title}. ${p.abstract}`).join('\n')}`)
    .join('\n\n')
  const reply = await askText(CHECK_SYSTEM, `Food: ${foodName}\n\n${listed}`)
  const passed = new Set([...reply.matchAll(/^\W*(?:claim\s*)?(\d+)\W+yes\b/gim)].map(([, n]) => Number(n)))
  return claims.filter((_, i) => passed.has(i + 1)).map(({ cited: _cited, ...claim }) => claim)
}

serve(async (req) => {
  const body = await readJson<{ foodName?: string }>(req)
  const foodName = String(body?.foodName ?? '').trim().slice(0, 200)
  if (!foodName) return fail(400, 'bad_request')
  const { topic: name, phrase, loose } = topicFor(foodName)
  if (!name) return fail(400, 'bad_request')
  const topic = CACHE_VERSION + name
  const useAi = aiEnabled()

  const { data: cached } = await db.from('research').select('claims, kind').eq('topic', topic).maybeSingle()
  // Paper-only cards are upgraded once an AI key is added.
  if (cached && (cached.kind === 'ai' || !useAi)) return json({ kind: cached.kind, claims: cached.claims })

  if (!(await allow(req, 'research', 20, 3600))) return fail(429, 'rate_limited')

  const usable = (list: Paper[]) => strongestFirst(list).length >= 3
  let papers = await searchPapers(phrase)
  if (!usable(papers) && loose.length) papers = await searchPapers(loose)

  let kind: 'ai' | 'papers' = 'papers'
  let claims: Claim[] | null = null
  if (useAi) {
    try {
      // None is an answer too: some foods just haven't been studied for this.
      claims = await aiClaims(foodName, papers)
      kind = 'ai'
    } catch (error) {
      console.error('AI summary failed, showing papers instead', error)
    }
  }
  claims ??= papersAsClaims(papers)

  if (kind === 'ai' || claims.length > 0) await db.from('research').upsert({ topic, claims, kind, created_at: new Date().toISOString() })
  return json({ kind, claims })
})
