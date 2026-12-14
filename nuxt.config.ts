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

// Cookie banner and marketing tags: the same set as legendseor.com (Notion: "Alex's feedback", part 3).
// Fill in Effer Ventures' own IDs from Codi, never the Legends ones; only the ID, not the snippet around
// it. A tag stays off while its ID is empty, and none goes on the page until `cookieYes` is set too, so
// the banner and the tags go live together (the Notion task asks for that). The footer's Cookie settings
// link appears with the banner. The build stops if an ID doesn't look right, so a typo can't break the page.
const TRACKING = {
  cookieYes: '',  // CookieYes site key: the code after client_data/ in the script address CookieYes gives
  gtm: 'GTM-MNDCKK6D',  // Google Tag Manager container (from Codi, 14 December 2026). GA4 and Google Ads are set up inside it.
  clarity: '',    // Microsoft Clarity project ID
  leadinfo: '',   // Leadinfo site ID, LI-XXXXXXXXXXXXX
  metaPixel: '',  // Meta Pixel ID (digits)
  linkedin: '',   // LinkedIn Insight Tag partner ID (digits)
}
const ID_FORMAT: Record<keyof typeof TRACKING, RegExp> = {
  cookieYes: /^[a-z0-9]+$/i,
  gtm: /^GTM-[A-Z0-9]+$/,
  clarity: /^[a-z0-9]+$/,
  leadinfo: /^LI-[A-Z0-9]+$/,
  metaPixel: /^\d+$/,
  linkedin: /^\d+$/,
}
for (const [name, id] of Object.entries(TRACKING) as [keyof typeof TRACKING, string][]) {
  if (id && !ID_FORMAT[name].test(id)) throw new Error(`nuxt.config.ts: TRACKING.${name} "${id}" doesn't look like a ${name} ID`)
}
// The tags, in this order: Google's consent defaults, CookieYes, then the tags it controls.
// - Google tags (GA4, Google Ads) live in the GTM container and wait through Consent Mode: everything
//   starts "denied" and CookieYes sends the update when the visitor accepts ("Support Google Consent
//   Mode" must be on in CookieYes).
// - The other tags are held back by CookieYes itself: they're written as type="text/plain" with a
//   data-cookieyes category, and CookieYes runs each one only after that category is accepted.
//   Clarity and Leadinfo count as analytics; the Meta Pixel and LinkedIn as advertising.
// - No <noscript> fallbacks: without JavaScript nobody can accept cookies, so nothing should track them.
// Without the banner there are no tags at all (the IDs are kept for when it's added).
const T = TRACKING.cookieYes ? TRACKING : { cookieYes: '', gtm: '', clarity: '', leadinfo: '', metaPixel: '', linkedin: '' }
if (!TRACKING.cookieYes && Object.values(TRACKING).some(Boolean)) {
  console.warn('nuxt.config.ts: tracking IDs are set but TRACKING.cookieYes is empty, so no tags are added until it is.')
}
const heldBack = (category: 'analytics' | 'advertisement', js: string) =>
  ({ type: 'text/plain', 'data-cookieyes': `cookieyes-${category}`, innerHTML: js })
const TRACKING_SCRIPTS = [
  ...(T.gtm ? [{ innerHTML: "window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}"
    + "gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',"
    + "functionality_storage:'denied',personalization_storage:'denied',security_storage:'granted',wait_for_update:500});"
    + "gtag('set','ads_data_redaction',true);" }] : []),
  // not async: it has to be in place before anything below runs
  ...(T.cookieYes ? [{ id: 'cookieyes', src: `https://cdn-cookieyes.com/client_data/${T.cookieYes}/script.js` }] : []),
  ...(T.gtm ? [{ innerHTML: "(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});"
    + "var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;"
    + `j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${T.gtm}');` }] : []),
  ...(T.clarity ? [heldBack('analytics', '(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};'
    + 't=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})'
    + `(window,document,"clarity","script","${T.clarity}");`)] : []),
  ...(T.leadinfo ? [heldBack('analytics', '(function(l,e,a,d,i,n,f,o){if(!l[i]){l.GlobalLeadinfoNamespace=l.GlobalLeadinfoNamespace||[];'
    + 'l.GlobalLeadinfoNamespace.push(i);l[i]=function(){(l[i].q=l[i].q||[]).push(arguments)};l[i].t=l[i].t||n;l[i].q=l[i].q||[];'
    + 'o=e.createElement(a);f=e.getElementsByTagName(a)[0];o.async=1;o.src=d;f.parentNode.insertBefore(o,f);}}'
    + `(window,document,'script','https://cdn.leadinfo.net/ping.js','leadinfo','${T.leadinfo}'));`)] : []),
  ...(T.metaPixel ? [heldBack('advertisement', '!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};'
    + 'if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version="2.0";n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;'
    + 's=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,"script","https://connect.facebook.net/en_US/fbevents.js");'
    + `fbq('init','${T.metaPixel}');fbq('track','PageView');`)] : []),
  // LinkedIn asks for the end of the page
  ...(T.linkedin ? [{ ...heldBack('advertisement', `_linkedin_partner_id="${T.linkedin}";window._linkedin_data_partner_ids=window._linkedin_data_partner_ids||[];`
    + 'window._linkedin_data_partner_ids.push(_linkedin_partner_id);(function(l){if(!l){window.lintrk=function(a,b){window.lintrk.q.push([a,b])};window.lintrk.q=[]}'
    + 'var s=document.getElementsByTagName("script")[0];var b=document.createElement("script");b.type="text/javascript";b.async=true;'
    + 'b.src="https://snap.licdn.com/li.lms-analytics/insight.min.js";s.parentNode.insertBefore(b,s);})(window.lintrk);'), tagPosition: 'bodyClose' as const }] : []),
]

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
      cookieBanner: !!TRACKING.cookieYes,  // shows the footer's Cookie settings link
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
      // the cookie banner and marketing tags (TRACKING, above); none until their IDs are filled in
      script: TRACKING_SCRIPTS,
    },
  },
  routeRules: redirects,
  nitro: {
    preset: 'cloudflare_pages',
    prerender: { routes: PRIVACY_LIVE ? ['/', '/privacy-policy'] : ['/'] },
  },
})
