// Signed timestamp for the contact form (see server/utils/contactGuard.ts).
export default defineEventHandler(async (event) => {
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const secret = formSecret(useRuntimeConfig(event))
  if (!secret) {
    console.error('contact-token: no NUXT_CONTACT_FORM_SECRET or NUXT_CONTACT_WEBHOOK_AUTH_VALUE set')
    setResponseStatus(event, 500)
    return { ok: false }
  }
  return { ok: true, token: await makeFormToken(secret) }
})
