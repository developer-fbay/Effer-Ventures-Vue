// Anti-spam helpers for the contact form (auto-imported by Nitro in server/ routes).
//
// Form token: the page asks /api/contact-token for a signed timestamp when the visitor first
// touches the form, and sends it back with the message. The server checks the signature and
// that at least MIN_FILL_MS has passed, so a script cannot just POST the fields: it has to
// fetch a token and wait. The signing key is NUXT_CONTACT_FORM_SECRET, or the webhook auth
// value if that is not set, so it never needs to be in the repo.
//
// Rate limit and duplicate check: kept in memory, per Cloudflare isolate. That stops one
// client hammering the form, but it is best effort (isolates restart and each data centre has
// its own). A Cloudflare rate-limiting rule on the custom domain is the hard limit.

export const MIN_FILL_MS = 3000
export const TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000

const enc = new TextEncoder()

function b64url(bytes: ArrayBuffer): string {
  let s = ''
  for (const b of new Uint8Array(bytes)) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

async function hmac(secret: string, data: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return b64url(await crypto.subtle.sign('HMAC', key, enc.encode(data)))
}

export function formSecret(config: { contactFormSecret?: string, contactWebhookAuthValue?: string }): string {
  return config.contactFormSecret || config.contactWebhookAuthValue || ''
}

export async function makeFormToken(secret: string, now = Date.now()): Promise<string> {
  const ts = String(now)
  return `${ts}.${await hmac(secret, 'ev-contact|' + ts)}`
}

// 'ok', 'fast' (signed but sent too soon: a bot), or 'bad' (missing, forged or expired)
export async function checkFormToken(secret: string, token: string, now = Date.now()): Promise<'ok' | 'fast' | 'bad'> {
  const m = /^(\d{10,16})\.([\w-]{20,})$/.exec(token)
  if (!m) return 'bad'
  const expected = await hmac(secret, 'ev-contact|' + m[1])
  if (expected.length !== m[2].length) return 'bad'
  let diff = 0
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ m[2].charCodeAt(i)
  if (diff) return 'bad'
  const age = now - Number(m[1])
  if (age < 0 || age > TOKEN_MAX_AGE_MS) return 'bad'
  return age < MIN_FILL_MS ? 'fast' : 'ok'
}

// Per-IP rate limit: at most LIMIT messages in WINDOW_MS.
const LIMIT = 3
const WINDOW_MS = 10 * 60 * 1000
const hits = new Map<string, number[]>()

export function rateLimited(ip: string, now = Date.now()): boolean {
  if (hits.size > 5000) hits.clear()                  // never let the map grow without bound
  const recent = (hits.get(ip) || []).filter(t => now - t < WINDOW_MS)
  if (recent.length >= LIMIT) { hits.set(ip, recent); return true }
  recent.push(now)
  hits.set(ip, recent)
  return false
}

// The same email and message twice within the window (a double click, a resend): accept it but
// don't post it to n8n again.
const seen = new Map<string, number>()

export function isDuplicate(key: string, now = Date.now()): boolean {
  if (seen.size > 5000) seen.clear()
  const at = seen.get(key)
  if (at && now - at < WINDOW_MS) return true
  return false
}

export function rememberSent(key: string, now = Date.now()) {
  seen.set(key, now)
}
