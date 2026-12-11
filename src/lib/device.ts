const STORAGE_KEY = 'fibremax:device-id'

let memory: string | null = null

function randomId(): string {
  if ('randomUUID' in crypto) return crypto.randomUUID()
  // randomUUID needs HTTPS; this covers testing over plain http on a home network.
  const bytes = (crypto as Crypto).getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5')
}

/**
 * A random id this browser makes for itself, in place of an account. It's what unlocks this
 * person's diary, so treat it as private: it goes to our own backend and nowhere else.
 */
export function deviceId(): string {
  if (memory) return memory
  try {
    memory = localStorage.getItem(STORAGE_KEY) ?? randomId()
    localStorage.setItem(STORAGE_KEY, memory)
  } catch {
    memory ??= randomId() // storage blocked: the diary lasts until the page closes
  }
  return memory
}
