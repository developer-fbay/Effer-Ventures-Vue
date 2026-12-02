// Contact form -> n8n webhook. The webhook address and its auth header come from environment
// variables (never the repo): NUXT_CONTACT_WEBHOOK_URL, NUXT_CONTACT_WEBHOOK_AUTH_HEADER and
// NUXT_CONTACT_WEBHOOK_AUTH_VALUE (n8n "Header Auth"). Optional: NUXT_CONTACT_FORM_SECRET (signs
// the form token) and NUXT_CONTACT_FALLBACK_SLACK_URL (a Slack incoming webhook used when n8n
// does not answer). Always answers { ok, message? } so the page can show the sent or failed popup;
// a plain form post (JavaScript off) gets a short HTML page instead.
//
// Order of checks: same-site origin, honeypot, form token (signed, not too fast), fields,
// duplicate, per-IP rate limit, then delivery with retries and the optional Slack fallback.
// Spam signals (honeypot, too fast) get a fake "ok" so bots learn nothing.

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^[0-9+()\-.\s]{6,30}$/
const LINK = /https?:\/\/|www\./gi
const MAX_LINKS = 3
const MAIL = 'enquiries@effer-ventures.com'
const TRY_AGAIN = `We could not send your message just now. Please try again, or email us at ${MAIL}.`
const REFRESH = `Something went wrong loading the form. Please refresh the page and send your message again, or email us at ${MAIL}.`
const NO_JS = `Sorry, the form needs JavaScript switched on. Please email us at ${MAIL} instead.`
const SLOW_DOWN = `You've sent a few messages in a short time. Please wait a few minutes, or email us at ${MAIL}.`

type Body = Record<string, unknown>

function field(body: Body, key: string, max: number): string {
  const v = body[key]
  if (typeof v !== 'string') return ''
  // drop control characters (keeps tabs and line breaks), trim, cap the length
  return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, max)
}

function htmlPage(ok: boolean, message: string): string {
  const title = ok ? 'Thank you' : 'Message not sent'
  return `<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} | Effer Ventures</title></head>`
    + `<body style="font-family: system-ui, sans-serif; max-width: 560px; margin: 15vh auto; padding: 0 24px; color: #00123D; line-height: 1.6;">`
    + `<h1>${title}</h1><p>${message.replace(MAIL, `<a href="mailto:${MAIL}">${MAIL}</a>`)}</p><p><a href="/#contact">Back to the Effer Ventures website</a></p></body></html>`
}

// Slack treats <...> and & specially (<!channel> pings everyone), so escape visitor text.
function slackSafe(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

async function postWithRetry(url: string, headers: Record<string, string>, body: unknown): Promise<number | 'ok'> {
  const waits = [0, 600, 1800]                      // three tries, about 2.4s of waiting at most
  let last: number = 0
  for (const wait of waits) {
    if (wait) await new Promise(r => setTimeout(r, wait))
    try {
      await $fetch(url, { method: 'POST', headers, body, timeout: 8000, retry: 0 })
      return 'ok'
    } catch (err) {
      const e = err as { statusCode?: number, status?: number }
      last = e?.statusCode ?? e?.status ?? 0
      // a 4xx (other than timeout or too-many-requests) will not get better by retrying
      if (last >= 400 && last < 500 && last !== 408 && last !== 429) break
    }
  }
  return last
}

export default defineEventHandler(async (event) => {
  const isJson = (getRequestHeader(event, 'content-type') || '').includes('application/json')
  const reply = (status: number, ok: boolean, message?: string) => {
    setResponseStatus(event, status)
    if (isJson) return message ? { ok, message } : { ok }
    setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
    return htmlPage(ok, message || (ok ? 'Your message is on its way.' : TRY_AGAIN))
  }

  // Only accept posts from our own pages (browsers always send Origin on a cross-site POST).
  const origin = getRequestHeader(event, 'origin')
  if (origin) {
    let host = ''
    try { host = new URL(origin).host } catch {}
    if (host !== getRequestHost(event, { xForwardedHost: true })) {
      console.warn('contact: cross-site post refused')
      return reply(403, false, TRY_AGAIN)
    }
  }

  const body = await readBody<Body>(event).catch(() => null)
  if (!body || typeof body !== 'object') return reply(400, false, TRY_AGAIN)

  // Honeypot: real visitors never see or fill this field, bots do. Pretend it worked.
  // Its name and label must not look like anything browser autofill knows (e.g. "company"),
  // or a real visitor's autofill fills it and their message is silently dropped.
  if (field(body, 'ev_hp', 200)) {
    console.warn('contact: honeypot filled, message dropped')
    return reply(200, true)
  }

  const config = useRuntimeConfig(event)
  const secret = formSecret(config)
  if (!secret) {
    console.error('contact: no NUXT_CONTACT_FORM_SECRET or NUXT_CONTACT_WEBHOOK_AUTH_VALUE set')
    return reply(500, false, TRY_AGAIN)
  }
  const token = await checkFormToken(secret, field(body, 'ev_t', 200))
  if (token === 'bad') {
    console.warn('contact: missing or invalid form token')
    return reply(400, false, isJson ? REFRESH : NO_JS)
  }
  if (token === 'fast') {
    console.warn('contact: sent too soon after the form was opened, message dropped')
    return reply(200, true)
  }

  const firstName = field(body, 'first_name', 100)
  const lastName = field(body, 'last_name', 100)
  const email = field(body, 'email', 200)
  const phone = field(body, 'phone', 50)
  const message = field(body, 'message', 5000)

  const problems: string[] = []
  if (!firstName) problems.push('your first name')
  if (!lastName) problems.push('your last name')
  if (!EMAIL.test(email)) problems.push('a valid email address')
  if (!message) problems.push('a message')
  if (problems.length) {
    const list = problems.length > 1 ? problems.slice(0, -1).join(', ') + ' and ' + problems.at(-1) : problems[0]
    return reply(400, false, `Please add ${list}, then send it again.`)
  }
  if (/https?:|www\.|[<>]/i.test(firstName + ' ' + lastName)) {
    return reply(400, false, 'Please enter your name without a web address or < > characters.')
  }
  if (phone && !PHONE.test(phone)) {
    return reply(400, false, 'Please check your phone number (digits, spaces and + ( ) - only), or leave it empty.')
  }
  if ((message.match(LINK) || []).length > MAX_LINKS) {
    return reply(400, false, `Please include no more than ${MAX_LINKS} links in your message.`)
  }

  const dupKey = email.toLowerCase() + '|' + message
  if (isDuplicate(dupKey)) return reply(200, true)

  const ip = getRequestHeader(event, 'cf-connecting-ip') || getRequestIP(event, { xForwardedFor: true }) || 'unknown'
  if (rateLimited(ip)) {
    console.warn('contact: rate limit reached')
    return reply(429, false, SLOW_DOWN)
  }

  if (!config.contactWebhookUrl || !config.contactWebhookAuthHeader || !config.contactWebhookAuthValue) {
    console.error('contact: NUXT_CONTACT_WEBHOOK_URL / _AUTH_HEADER / _AUTH_VALUE are not all set')
    return reply(500, false, TRY_AGAIN)
  }

  const lead = {
    firstName, lastName, email, phone, message,
    source: 'effer-ventures.com',
    submittedAt: new Date().toISOString(),
  }
  const sent = await postWithRetry(config.contactWebhookUrl, {
    'Content-Type': 'application/json',
    [config.contactWebhookAuthHeader]: config.contactWebhookAuthValue,
  }, lead)
  if (sent === 'ok') {
    rememberSent(dupKey)
    return reply(200, true)
  }
  console.error('contact: webhook failed after retries', sent || 'no response')

  // n8n did not take it: post the lead straight to Slack if a fallback webhook is set up.
  if (config.contactFallbackSlackUrl) {
    const text = [
      ':warning: Website enquiry sent straight to Slack because n8n did not answer',
      `${slackSafe(firstName)} ${slackSafe(lastName)}`,
      slackSafe(email),
      slackSafe(phone),
      '',
      slackSafe(message),
    ].join('\n')
    const fb = await postWithRetry(config.contactFallbackSlackUrl, { 'Content-Type': 'application/json' }, { text })
    if (fb === 'ok') {
      rememberSent(dupKey)
      return reply(200, true)
    }
    console.error('contact: Slack fallback failed too', fb || 'no response')
  }
  return reply(502, false, TRY_AGAIN)
})
