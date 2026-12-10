import { db } from './db.ts'

/** A one-way hash of the caller's IP, so no raw IP addresses are stored. */
async function callerKey(req: Request, bucket: string): Promise<string> {
  const ip =
    req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'unknown'
  const salt = Deno.env.get('RATE_LIMIT_SALT') || 'fibremax'
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${salt}:${ip}`))
  const hex = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
  return `${bucket}:${hex.slice(0, 32)}`
}

/** True when this caller may go ahead. Fails open if the check itself errors. */
export async function allow(req: Request, bucket: string, maxHits: number, windowSeconds: number): Promise<boolean> {
  const { data, error } = await db.rpc('take_rate_limit', {
    limit_key: await callerKey(req, bucket),
    max_hits: maxHits,
    window_seconds: windowSeconds,
  })
  if (error) {
    console.error('rate limit check failed', error)
    return true
  }
  return data === true
}
