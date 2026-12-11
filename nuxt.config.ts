// Effer Ventures one-page site (version 2). Static (prerendered) page hosted on Cloudflare Pages.

// Link previews (Slack, LinkedIn, WhatsApp...) need absolute URLs. The domain has pointed at Cloudflare Pages
// since 11 December 2026 (effer-ventures.pages.dev still works too, and its pages name this one as the real
// copy: the canonical tags in app.vue). public/robots.txt and public/sitemap.xml spell the domain out as well.
const SITE_URL = 'https://effer-ventures.com'
// Privacy policy page (/privacy-policy) and its links in the footer and next to Submit. Live since
// 9 December 2026, ahead of the cookie banner and tracking (asked for that day). While it's off they only
// show on localhost (nuxi dev).
const PRIVACY_LIVE = true
// The policy's effective date: the day it went live. Empty shows "[the date it goes live]", as in Codi's wording.
const PRIVACY_DATE = '9 December 2026'

// The old WordPress site's pages (the Wayback Machine's list, December 2026), each sent on with a 301 to the
// matching part of this page, so old links, bookmarks and search results still land in the right place.
// Each is matched with and without the trailing slash.
const OLD_PAGES: Record<string, string> = {
  '/about-us': '/#what',
  '/capital-solutions': '/#what',
  '/our-clients': '/#portfolio',
  '/contact': '/#contact',
  '/careers': '/#join',
  '/apply': '/#join',
  '/category/careers': '/#join',
  '/cape-town-group-business-admin-assistant': '/#join',
  '/cape-town-group-finance-and-payroll-assistant': '/#join',
  '/cape-town-thinklocum-360-recruitment-consultant-uk-healthcare-market': '/#join',
  '/cape-town-thinklocum-head-of-recruitment-uk-market': '/#join',
  '/cape-town-thinklocum-recruitment-resourcer-uk-healthcare-market': '/#join',
  '/marketing-content-manager-cape-town': '/#join',
  '/highlights': '/',
  '/category/uncategorized': '/',
  '/effer-ventures-announces-thinkworkforce-acquisition-by-bluestones-group': '/',
  '/new-home': '/',
  '/maintenance': '/',
  '/new-starter-onboarding-form': '/',
}
const redirects = Object.fromEntries(Object.entries(OLD_PAGES).flatMap(([from, to]) => {
  const rule = { redirect: { to, statusCode: 301 as const } }
  return [[from, rule], [from + '/', rule]]
}))

const DESCRIPTION = "We build great businesses. We don't write cheques and walk away: we give every management team the infrastructure to scale."

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  css: ['~/assets/css/site.css'],
  // Server-only settings for the contact form, filled from NUXT_CONTACT_* environment variables.
  runtimeConfig: {
    contactWebhookUrl: '',
    contactWebhookAuthHeader: '',
    contactWebhookAuthValue: '',
    contactFormSecret: '',        // optional: signs the form token (falls back to the webhook auth value)
    contactFallbackSlackUrl: '',  // optional: Slack incoming webhook used when n8n does not answer
    public: {
      siteUrl: SITE_URL,
      privacyLive: PRIVACY_LIVE,
      privacyDate: PRIVACY_DATE,
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'en-GB' },
      title: 'Effer Ventures',
      meta: [
        { name: 'description', content: DESCRIPTION },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        // share card: public/og.png, 1200 x 630
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: 'Effer Ventures' },
        { property: 'og:title', content: 'Effer Ventures' },
        { property: 'og:description', content: DESCRIPTION },
        { property: 'og:url', content: SITE_URL + '/' },
        { property: 'og:image', content: SITE_URL + '/og.png' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: 'Effer Ventures: We build great businesses.' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Effer Ventures' },
        { name: 'twitter:description', content: DESCRIPTION },
        { name: 'twitter:image', content: SITE_URL + '/og.png' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/images/triangle.svg' },
        // iPhone/iPad home-screen icon (180 x 180, the triangle on white); also the logo in the Organization schema
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        // Figtree stands in for Circular until the licensed font files are self-hosted.
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Figtree:wght@300;400;800;900&display=swap' },
      ],
    },
  },
  routeRules: redirects,
  nitro: {
    preset: 'cloudflare_pages',
    prerender: { routes: PRIVACY_LIVE ? ['/', '/privacy-policy'] : ['/'] },
  },
})
