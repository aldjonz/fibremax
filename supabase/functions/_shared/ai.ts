// The AI model behind photo recognition and research summaries.
// Free during the MVP: Cloudflare Workers AI (10,000 neurons a day, no training on inputs).
// Mistral also works if MISTRAL_API_KEY is set and the account has API access.
// With neither configured, photos report "unavailable" and research shows papers only.

type Provider = { name: string; url: string; key: string; model: string; imageAsObject: boolean; jsonMode: boolean }

const env = (name: string) => Deno.env.get(name)?.trim() || ''

function provider(): Provider | null {
  const account = env('CLOUDFLARE_ACCOUNT_ID')
  const token = env('CLOUDFLARE_API_TOKEN')
  if (account && token) {
    return {
      name: 'Cloudflare',
      url: `https://api.cloudflare.com/client/v4/accounts/${account}/ai/v1/chat/completions`,
      key: token,
      model: env('CLOUDFLARE_MODEL') || '@cf/meta/llama-4-scout-17b-16e-instruct',
      imageAsObject: true,
      jsonMode: false,
    }
  }
  const mistral = env('MISTRAL_API_KEY')
  if (mistral) {
    return {
      name: 'Mistral',
      url: 'https://api.mistral.ai/v1/chat/completions',
      key: mistral,
      model: env('MISTRAL_MODEL') || 'mistral-small-latest',
      imageAsObject: false,
      jsonMode: true,
    }
  }
  return null
}

export const aiEnabled = () => provider() !== null

export class AiError extends Error {
  constructor(
    readonly status: number,
    detail: string,
  ) {
    super(`AI ${status}: ${detail}`)
  }
  /** Key missing, wrong, out of free allowance or no plan: treat as "switched off", not a crash. */
  get isAccountProblem() {
    return this.status === 401 || this.status === 402 || this.status === 403
  }
}

type Part = { type: 'text'; text: string } | { type: 'image'; dataUrl: string }

/** Pulls the first JSON object out of a reply, in case the model wraps it in prose or a code fence. */
function parseJson<T>(text: string): T {
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start === -1 || end <= start) throw new AiError(502, `no JSON in reply: ${text.slice(0, 200)}`)
  return JSON.parse(text.slice(start, end + 1)) as T
}

/** Sends one prompt (text and optional image) and returns the reply. */
export async function askText(system: string, parts: Part[] | string, json = false): Promise<string> {
  const p = provider()
  if (!p) throw new AiError(401, 'no AI provider configured')
  const list: Part[] = typeof parts === 'string' ? [{ type: 'text', text: parts }] : parts
  const content = list.map((part) =>
    part.type === 'text'
      ? part
      : { type: 'image_url', image_url: p.imageAsObject ? { url: part.dataUrl } : part.dataUrl },
  )
  const response = await fetch(p.url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${p.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: p.model,
      temperature: 0.1,
      max_tokens: 800,
      ...(json && p.jsonMode ? { response_format: { type: 'json_object' } } : {}),
      messages: [
        { role: 'system', content: system },
        { role: 'user', content },
      ],
    }),
    signal: AbortSignal.timeout(30_000),
  })
  if (!response.ok) throw new AiError(response.status, `${p.name}: ${(await response.text()).slice(0, 300)}`)
  const body = await response.json()
  const text = body.choices?.[0]?.message?.content
  if (typeof text !== 'string') throw new AiError(502, `${p.name}: unexpected reply shape`)
  return text
}

/** As askText, for prompts that ask for a JSON reply. */
export async function askJson<T>(system: string, parts: Part[] | string): Promise<T> {
  return parseJson<T>(await askText(system, parts, true))
}

export function toBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
