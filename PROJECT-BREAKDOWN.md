# Effer Ventures site (v2): project breakdown

How the one-page site is put together: what each section does, how the animations work, and how
the contact form reaches n8n. For running and deploying, see `README.md`.

---

## 1. Stack at a glance

| Piece | What it is |
|---|---|
| Framework | Nuxt 3 (Vue 3, Options API) |
| Page | One page: `app.vue` holds all markup and behaviour |
| Styles | `assets/css/site.css` (plus inline styles in `app.vue`) |
| Images | `public/images/`, with `logos/` and `team/` subfolders |
| Server | `server/api/contact.post.ts` and `contact-token.get.ts` (contact form), with helpers in `server/utils/contactGuard.ts` |
| Hosting | Cloudflare Pages (`cloudflare_pages` Nitro preset). The home page is prerendered to static HTML; `/api/contact` runs as a Pages Function |
| Font | Figtree from Google Fonts, standing in for Circular until it is self-hosted |
| Icons | `@lucide/vue`, for the slim header's three icons (stroke width 1.25) |

### Where the page came from

The page was built from the **v2 design canvas** ("Effer Ventures one-page design – v2"), then
converted to Vue with a script. The conversion kept the canvas markup and inline styles as they
were, which is why `app.vue` is long and style-heavy. The converter script is not part of this
repo. From here on, treat `app.vue` as the source of truth and edit it directly. Splitting it into
section components is on the to-do list (section 9).

### Folder map

```
app.vue                     the whole page: <template> markup + <script> behaviour
assets/css/site.css         layout, breakpoints, keyframes, hover and transition rules
data/privacy-policy.js      the privacy policy wording (Codi's, word for word), as HTML
server/api/contact.post.ts  contact form route -> n8n webhook
server/api/contact-token.get.ts  signed form token (anti-spam)
server/utils/contactGuard.ts     token signing, rate limit and duplicate check
public/images/              illustrations (hero art is inline SVG, not a file)
public/images/logos/        group logos: colour (cards) and -white (footer)
public/images/team/         black-and-white team cut-outs (transparent PNG)
nuxt.config.ts              head tags, font, runtime config, Cloudflare preset
.env.example                the contact form's environment variables (copy to .env)
```

---

## 2. How the page code is organised

`app.vue` is a single Options API component:

- **`data()`**: `tmLoop` (team carousel copies added), `tmIdx` (current team dot) and
  `contactSending` (form button state).
- **`computed`**:
  - `team`: the team list (name, likes, does, photo, crop position, link).
  - `teamDots`: one dot per carousel position.
- **`mounted()`**: sets everything up in one place.
  - Grabs the refs: `plStage` (the plane), `girlBox`, `whySec` (the Join us section) and `teamTrack`.
  - Adds the scroll, resize, click and keyboard listeners.
  - Starts the IntersectionObservers and the carousel auto-slide.
- **`beforeUnmount()`**: removes every listener and observer that `mounted()` added.
- **`methods`**: one or more per feature, listed in each section below.

Most behaviour works by adding or removing a class (`nav-min`, `menu-open`, `open`, `in`) or by
writing a `transform`/`opacity` straight onto an element. The CSS does the actual visual
change. This keeps Vue re-renders out of scroll handlers, so scrolling stays smooth.

### Page-wide layout rules

- `.wrap`: the content container. Max 1600px wide with 24px side gutters; between 1280 and 1920 wide the maximum scales with the screen (`--wrap`), so side space grows steadily instead of only appearing above 1648. `--gutter` is the same side space for sections that bleed to one edge.
- **Big screens are drawn smaller** (`html { zoom }` in `site.css`), because on a 1920 x 1080
  screen the site looked best at 100% and too big at 125%:
  - 1500 to 1799px wide (e.g. 1920 x 1080 at 125%, which shows about 1536 x 745): 80%, so 125%
    looks the way 100% used to.
  - 1800px and wider (e.g. 1920 x 1080 at 100%): 90%, a lighter step so 100% isn't too zoomed out.
  - Below 1500px nothing changes.
  - `zoom` also shrinks anything sized in `vw`, `vh` or `svh`, so those would shrink twice. Use
    `calc(N * var(--vw))`, `var(--vh)` and `var(--svh)` instead (in `site.css` and in inline
    styles): they are the real unit on smaller screens and 1 / zoom of it on big ones.
  - Media queries see the real screen, so every rule that checks the screen height has a copy
    for each band with the limit times the zoom (760px becomes 608px at 80% and 684px at 90%).
  - On-screen positions (`getBoundingClientRect`) come back scaled, but page sizes and scroll
    offsets inside elements don't. `pageZoom()` reads the current zoom, and the in-page links,
    team dots and Join us clouds use it to convert between the two.
  - Tested in Chrome (and so Edge). Safari has supported `zoom` for years and Firefox since
    version 126, but check both on a big screen after changing it.
- Section heights: only the opening screen (`.sec-full`, `#top`) fills the screen,
  `min-height: calc(100svh - 88px)` (off on phones). The sections below are as tall as their
  content, so photos never get squashed to fit a short screen. Join us (`.ev-join`) is at least
  0.82 × its artwork width (`--lw`) tall from 768px up, so the clouds and mountains keep their
  places.
- Breakpoints:
  - `1279px`: group and team go from 4 to 3 across.
  - `1024px`: tablet, 2 across.
  - `767px`: phone, 1 across. The menu button replaces the links.
  - `max-height: 760px` (768px wide and up): short laptops get tighter group cards (mouse and
    trackpad only; touch screens keep the open cards at full height), square team photos (4:3 up
    to 1024px wide) and a more compact contact form, so the whole form down to Submit fits on one
    screen.
- Colours:
  - Navy `#00123D`, pink `#FF66CC`, purple `#7121FF`, grey text `#58595B`.
  - Cool grey sections `#E5EBF1`.
  - The pink-to-purple gradient is the `.gtxt` text gradient and the team photo background.

### In-page links (smooth scroll)

`onAnchor` is a capture-phase click listener on `window` that handles every `a[href^="#"]`. It:

1. Finds the target section.
2. Works out which element is scrolling (normally the window).
3. Glides there with `scrollTo({ behavior: 'smooth' })`.

It lands on the section's content rather than its outer edge: it skips the section's top padding
except 24px, so the first heading or picture sits 24px below the bar. It allows for the bar's final
height: 66px when heading down (the bar will be slim) and 88px when heading up (`#top` always goes
to the very top). About a second later it checks the aim once more and corrects it if the page was
still loading or the bar was mid-resize, unless the visitor has scrolled, swiped or pressed a key
in the meantime. Visitors with reduced motion get an instant jump.

`setupSectionSnap()` is a custom "snap to section" helper. It's written but switched off in
`mounted()` (commented out) after testing showed it felt glitchy. Leave it off unless that's
revisited.

---

## 3. Section by section

### Header (`<header>`, mobile menu `#m-menu`)

- **Sticky bar**: navy with a 4px pink bottom border. Holds the logo and the three links from the
  approved wireframe: **Home** (`#top`), **About** (`#what`) and **Contact** (`#contact`). The
  phone menu has the same three.
- **Shrink on scroll**: `setupNavShrink()`.
  - Scrolling down past 120px adds `header.nav-min`; scrolling up removes it. Movements under
    6px are ignored to avoid flicker.
  - In `nav-min` the words (`.nav-txt`) collapse and the links become thin Lucide icons
    (`.nav-ico`): `House`, `Info` and `Mail`. They stay clickable, each with a 44px target, and
    the hidden words stay in the page as the links' names for screen readers. Phones keep the
    menu button instead.
  - The bar's `height` goes from 88px to 66px while its `margin-bottom` grows by the same 22px.
    The total space it takes never changes, so the page below does not jump.
  - The logo scales to 84%.
- **Phones** (≤767px) skip the shrink: the bar stays 66px, so scrolling never changes the layout.
- **Mobile menu** (≤767px):
  - The menu button calls `toggleMenu()` → `setMenu(open)`. That toggles `header.menu-open` and
    updates `aria-expanded` and `aria-label`.
  - `#m-menu` is a navy panel under the bar. It fades and slides in, and the links stagger in.
  - It closes when a link is picked, on Escape, or when the window gets wider than 767px.

### Hero (`#top`)

- The headline uses the pink-to-purple gradient text.
- The artwork is an **inline SVG** (`svg.hero-art`, viewBox 1828×1200). It has four paper-cut
  wave layers and fifteen fish.
- The two fish shapes (`#ev-fish-p` pink, `#ev-fish-v` violet) are drawn once in `<defs>` and
  reused with `<use>`, each with its own position, rotation and size.
  - They are the designer's fish (`fish 2.svg` pink, `fish 1.svg` violet, drawn 671×242),
    scaled by `matrix(0.3517 0 0 0.3517 1 -37.4)` to the old fish's length and axis. Their
    gradients are `#ev-nfp0-2` and `#ev-nfv0-2`.
  - The original fish are still in `<defs>` as `#ev-fish-p-old` and `#ev-fish-v-old` (unused). To
    go back, swap the ids.
  - The phone images (`fish-a.webp`, `fish-b.webp`, `fish-lead.webp`) still show the original
    fish until they are rendered again.
- The paper depth effect comes from the SVG filters in `<defs>`:
  - `#ev-paper` and `#ev-paper1`: inner shadows and highlights.
  - `#ev-fsh`: the fish drop shadow.
  - `#ev-soft-line`: a blur on the lines along the fish backs.
- How the waves and fish move: section 4.
- **Phones** (767px and under) don't run this SVG, because Safari redraws animated SVG blurs very
  slowly. They show `.hero-lite`: seven images in `public/images/hero/` (four waves, two fish
  groups and the lead fish), rendered once from the SVG's first frame, each moved only with CSS
  `transform`. They are CSS backgrounds in the phone media query, so desktops never download them.
- `heroRest()` pauses the waves when the hero is off screen or the phone menu is open.

### What we do (`#what`)

- Two columns: the plane illustration on the left; on the right an "About us" eyebrow, the
  one-line heading ("We don't write cheques and walk away") and the paragraph.
- The illustration is `.pl-stage`: the scene image, a soft white panel that hides it until the
  plane has passed (`.pl-wipe`) and the plane image (`plane-shadow.webp`, which is `plane.png` with
  its shadow built in). It sits against the left edge and on the bottom of the section (no bottom
  padding), touching Our group below.
- On phones the text comes first and the picture second, at 80% width.
- The plane fly-in: section 4.

### Our group (`#portfolio`)

- **Current** and **Exited** labels, each followed by a `.cards` row.
- **Exited band** (`.ev-exited`): the Exited label and row sit on a darker grey (`#C9D1E0`) than
  the section, so they read as separate from the current companies. A `box-shadow` spread paints
  the grey out to both edges and down to the end of the section, and `clip-path` stops it at the
  band's top edge, so the cards keep the same widths as the current row.
- **Exited cards** look greyed out at rest: a duller card (`#E5EBF1`, no shadow), the logo in
  greyscale at 55% opacity and the sector line in grey instead of pink. Hover or focus brings the
  logo back to full colour. Touch screens have no hover, so there the logo stays grey.
- **Layout**: `.cards` is a flex row. Each card is
  `flex-basis: calc((100% - 3 × gap) / 4)` (4 across). At ≤1279px that becomes 3 across, at
  ≤1024px 2, and on phones 1. Rows fill from the left.
- **Card design**:
  - At rest a card shows only the logo (`.d-logo`) and the sector (`.d-tag`).
  - On `:hover` or `:focus-visible`:
    - The logo moves up by half the height of its own panel, so it centres in the space above it, and shrinks to 80%. Cards are always at least 88px taller than the tallest panel (`--info` and `--info-max`, measured in `setupGroupCards`).
    - The sector fades out.
    - The navy `.d-info` panel (headline, description, visit link) slides up from
      `translateY(101%)` to `0`.
  - On touch screens (`@media (hover:none)`) and on phones, the details are shown open under the
    logo instead. The navy panel sits at the bottom of the card, so cards in a row line up.
  - The visit links end in `&nbsp;→`, so the arrow never wraps onto a line of its own.
- **Balloon girl** (`.ev-girl`): floats with scroll. See section 4.
- **To add a company**:
  1. Copy a `<a class="card" …>` block.
  2. Change the link, logo, sector, headline and description.
  3. Put the logo in `public/images/logos/`. Add a white version to the footer if it's a current
     company.

### Our team (`#team`)

- **Data**: the `team` computed list. Each entry has:
  - `name`: shown at the bottom-left of the photo, in white on a dark blue, slightly see-through
    box (`.tm-name` in `site.css`)
  - `likes`, `does`: shown as "Likes:" and "Does:" on the card. Alex's own text, from his
    Likes and Does sheet (the Notion task "Alex's feedback"); use it word for word, including
    the "&" signs and the quotation marks on Mbali's and Marcus's lines. Only the capitals were
    tidied after review: every line starts with a capital (FC, Chulu, Marcus, Mbali), and
    Juliet's, Nicayla's and Michael's Likes have no capitals after the commas. Each
    takes 1 or 2 lines on desktop and tablet, and up to 3 on phones; Lindyn's Likes takes 3 on
    1440px laptops and portrait tablets too. `keep` in `team` adds an invisible word joiner after
    a hyphen inside a word ("post-apocalyptic") and non-breaking spaces in "11 a side" and
    "5 a side", so they never split across lines
  - `photo`: a path, or `null` to show the placeholder icon
  - `pos`: a CSS `object-position` that sets the crop. The square frame trims the bottom of
    the 4:5 photos, so keep the vertical value at `0%` to keep the whole head in view
  - `shrink` (optional): draws the whole 4:5 photo smaller (`scale`), pinned to the frame's right
    edge (`transform-origin: 100% 20%`), for a cut-out framed tighter than the rest. Alex has
    `shrink: 0.77`: his hair touches the top of his photo, so without it his head is about a
    third bigger than everyone else's and his name box sits on his chin. It only works for
    someone whose body doesn't touch the photo's left edge, or a gap would show there
  - `noPhoto`
  - `link`

  To add or update someone, edit this list only.
- **Photos**:
  - Black-and-white cut-outs: transparent PNG, 800 x 1000, in `public/images/team/`. All 14 are
    from the graphic designer (November 2026; Marcus's December 2026) and are used as
    delivered, each with `pos: '50% 0%'` (Alex also has `shrink: 0.77`, see above).
  - They sit on the pink-to-purple gradient in a square frame (`object-fit: cover`), which
    keeps the cards short. On tablets (768 to 1024px wide) under 760px tall the frame is 4:3.
  - The background was removed with `rembg`, a local Python background-removal tool:
    - `isnet-general-use` model for most photos.
    - `u2net_human_seg` model where arms were being cut off.
  - The photos were then turned black and white with a light contrast boost.
  - Use the same process for new photos so they match. Chulu's (plain wall, 800 x 1000) and
    Juliet's (grey studio backdrop, navy border cropped off, 800 x 800) photos were cut out with a
    Pillow script instead (flood fill of the backdrop colour from the edges), with the same
    black-and-white finish.
- **Track**: `.tm-track` is a horizontal scroller with CSS scroll-snap (`x mandatory`).
  - Cards are 4 across on wide screens, 3 below 1280px, 2 on tablet and 80% wide on phones.
  - The slider never shows more than 4 cards across.
  - Short laptop screens (wider than 1024px, under 800px tall, e.g. 1366 x 768 or Alex's
    1280 x 587) get 4 cards across (also from 1025 to 1279px, where it's normally 3), 14px
    Likes and Does text, a 20px name and less space above the heading. The photo's
    screen-height cap is off there, so the photos stay square; on very short screens like
    Alex's the section is taller than the screen and the arrows sit just below the fold.
  - The cards run the full container width. The arrows sit with the dots underneath
    (`.tm-controls`).
- **Movement**: `teamGlide(left, duration)` animates `scrollLeft` with an ease-in-out curve.
  Snap is switched off during the glide and restored after it.
  - `teamMove(±1)` (arrows) steps one card in 0.9s.
  - Taps stack up: a tap during a glide counts on from where the glide is heading (`tmTo`) and
    finishes in 0.5s with an ease-out, so triple-tapping moves three cards.
  - `teamGo(i)` (dots) goes to person `i`, the short way round the loop.
- **Endless loop**: `teamCards` renders the team three times. The middle run is the real one; the
  outer two are copies (`aria-hidden`, links out of the tab order) added after load, so the page
  HTML only carries 14 cards.
  - The view always stays in the middle run. `teamWrap(x)` maps any position to the same view
    there, and the runs are identical, so the jump can't be seen.
  - Arrows, dots, mouse drag and momentum wrap on every frame. Native touch swipes and keyboard
    scrolling can't be moved mid-scroll without killing their momentum, so `teamRecentre()` wraps
    them 140ms after they stop, or the moment a new finger lands, and never during a touch or
    mouse drag.
- **Dots**: one per person. `measureTeam()` measures the card step, the first card's offset and the
  width of one run, and sets `tmIdx`. It runs on scroll (throttled with `requestAnimationFrame`)
  and on resize.
- **Drag**: `setupTeamDrag()`. With a mouse you can drag the track. On release it keeps gliding
  with momentum (velocity × 0.94 each frame), then settles on the nearest card. A drag never
  triggers a click on a LinkedIn link. Touch screens use native swipe.
- **Auto-slide**: `startTeamAuto()` moves one card every 5s.
  - It starts the first time the carousel is 40% on screen, so visitors always begin on card one.
  - It pauses while the carousel is off screen, while hovered or focused, and while the tab is
    hidden.
  - It is off for visitors with reduced motion.

### Join us (`#join`)

- The text is on the left. On the right is a scene from the old site's "Why we exist" artwork,
  stacked bottom-right:
  - `join-bank`: cloud bank
  - `join-land`: mountains
  - `join-pink-full`: pink cloud
- **Soft edges**:
  - The cloud bank and mountains use a CSS `mask-image` (two gradients intersected) so their cut
    edges fade out.
  - The pink cloud is 72% opaque with a bottom fade.
  - `.join-fade` is a short white gradient at the very bottom that blends into the Contact
    section.
- **Grey sky**: the section itself is white. `.join-sky` is a full-size `#E5EBF1` layer behind
  everything (`z-index: -1` inside an `isolation: isolate` section). Its opacity follows the
  clouds, so the clouds appear to bring the grey in. See section 4.
- **Divider**: `.join-rule` is a 1px line across the top, inset 50–250px from each side depending
  on screen width.
- On phones the small clouds are hidden and the mountains sit under the text.
- The "full cloud" test (pink clouds with a mirrored underside) is still in the CSS but switched
  off with `.join-pink-full img + img { display: none !important }`. Delete that rule to bring it
  back.

### Contact (`#contact`)

- Three columns: the head illustration, the London HQ and Cape Town addresses, and the form.
- The email address is a pink badge (`.chip.chip-mail`) and a `mailto:` link.
- The form, its popups and the server route: section 5.
- Next to the Submit button (`.send-row`): "See our privacy policy for how we use your details",
  opening the privacy policy in a new tab so the form isn't lost. Hidden until the privacy
  policy goes live (see Privacy policy below).
- On tablet the head is hidden. On phones it shows smaller (220px tall) above the addresses.

### Footer

- Pink-to-purple gradient, the white EV logo, white group logos (`.foot-logos`), contact details,
  company registration line.
- The logos slide in when the footer comes into view. See section 4.
- Three pink layers along the top edge (`.foot-tilt`), copied from the old site's footer (its
  Elementor "tilt opacity" divider): one SVG, 48px tall, pink at full, half and quarter strength,
  sitting over the bottom of the section above. `#contact` and `#privacy` get 40px more bottom
  padding (88px on phones) so the form and the privacy card clear it.
- A bottom row (`.foot-bottom`) under a thin white line: "© {year} Effer Ventures" on the left
  and the legal links (`.foot-legal`) on the right, stacked and centred on phones. The year
  comes from `setup()` when the page is built, so it moves on with the first push of a new
  year. The "Privacy policy" link sits there (hidden if the policy is switched off), and next to it
  "Cookie settings", once the CookieYes ID is filled in (see Cookie banner and tracking). That one is a
  button with the `cky-banner-element` class, styled like the links: CookieYes reopens the visitor's
  cookie choices when it's clicked. The footer links stay white on hover.

### Privacy policy (`/privacy-policy`)

- Alex asked for a privacy policy covering the data held in the UK and South Africa (Notion task
  "Alex's feedback"). The wording is Codi's (`effer-ventures-privacy-policy.md` on that task),
  used word for word in `data/privacy-policy.js`, except the Cape Town address, corrected to
  40 Solan Road (the file says 1). Only the layout is added: headings, lists, bold, and links on
  the web and email addresses. If Codi sends a new version, replace the HTML there
  and check the words still match the file.
- Laid out like legendseor.com/privacy-policy: a centred title with a short pink underline
  (`.legal-title`), then the wording in a white card (`.legal-card`) on the cool grey band.
- It's the same `app.vue` with the header and footer: when the address is `/privacy-policy`,
  `isPrivacy` (from `setup()`) swaps the home sections for `#privacy`, the menu links point back
  to `/#top`, `/#what` and `/#contact`, the tab title becomes "Privacy policy | Effer Ventures",
  and `mounted()` only sets up the header, menu and footer logos. The wording is loaded only on
  this page (a dynamic import), so the home page doesn't carry it. Its real address ends in a slash
  (`/privacy-policy/`; Cloudflare redirects the one without), so the links and canonical tag use that.
- **Live since 9 December 2026** (its effective date), ahead of the cookie banner and tracking:
  the Notion task said to wait for them, but it was put live early on request. The banner and the
  cookie settings link followed on 15 December 2026. Section 9 of the policy also describes Clarity,
  which is still waiting for its ID.
- **The switch**: `PRIVACY_LIVE` in `nuxt.config.ts` shows the page and its two links (the
  footer's bottom row, and next to Submit) and prerenders `/privacy-policy`. Turned off, the live site has neither
  and `/privacy-policy` shows "Page not found"; localhost (`npm run dev`) always shows them.
  `PRIVACY_DATE` replaces "[the date it goes live]". If the wording changes, update the date.

### Page not found (every other address)

- Any address that isn't `/`, `/privacy-policy` or an old WordPress page in `OLD_PAGES` gets the
  last `<main>` in `app.vue`: "Page not found", a line saying the site has changed, and a "Go to
  the home page" button, between the usual header and footer. Same grey band and title style as
  the privacy policy.
- It's sent with a real **404** status (`setResponseStatus` in `setup()`), so search engines drop
  the address. (Until 11 December 2026 these addresses showed the home page as a normal page.)
  These pages aren't prerendered: the Cloudflare worker builds them on request.
- In `setup()`, every `useHead` call and the status must come before the privacy page's `await`:
  after an `await`, Nuxt no longer knows which page it's building.

### Search engines and link previews

- **Canonical tags** (`setup()` in `app.vue`): the home page and the privacy policy each name their
  effer-ventures.com address, so effer-ventures.pages.dev counts as a copy. The 404 page has none.
- **Organization schema** (`setup()`, home page only): the company's name, legal name, address and
  email from the footer, for Google. Its logo is `public/apple-touch-icon.png`.
- **`public/robots.txt`** allows everything and points to the sitemap. Cloudflare's managed
  robots.txt (a dashboard setting) adds its own block above it that turns away AI training crawlers.
- **`public/sitemap.xml`** lists the pages we want in search results by hand (only the home page for now).
  Add a line when a page is added.
- **What Google shows for us** (Alex's requests, December 2026):
  - The description is `DESCRIPTION` in `nuxt.config.ts`, built on Alex's line. Google can still pick its
    own text from the page, so the footer's registration details have `data-nosnippet`: it was showing
    those for "effer ventures limited".
  - The privacy policy is `noindex` (`setup()` in `app.vue`) and not in the sitemap. Don't block it in
    robots.txt, or Google can't see the `noindex`.
  - The "Bluestones Group" result is an old WordPress page. Its news article already redirects to the home
    page (`OLD_PAGES`), so the listing goes when Google visits it again, or sooner through Removals in
    Google Search Console.
- **`public/apple-touch-icon.png`**: the triangle on white, 180 x 180, for iPhone home screens.
- The share card (`public/og.png`) and the title and description are in `nuxt.config.ts`.

### Cookie banner and tracking

The same tags as legendseor.com (Notion: "Alex's feedback", part 3): the CookieYes banner, Google Tag
Manager (GA4 and Google Ads inside it), Microsoft Clarity, Leadinfo, the Meta Pixel and the LinkedIn
Insight Tag. Everything is in `TRACKING` in `nuxt.config.ts`.

- **Switched on by the IDs.** Each tag is written into the page only when its ID is filled in (just
  the ID, never the Legends ones), and none at all until `cookieYes` is filled in too, so the banner and
  the tags go live together. Until then the build prints a warning if other IDs are set. The build stops
  if an ID doesn't match its format.
- **IDs so far:** GTM `GTM-MNDCKK6D` and CookieYes `61dde2af9d23da17723253f75c2637fc` (both 14
  December 2026). On that day GTM's published container was version 1 with no tags yet, so GA4 and
  Google Ads still have to be added in it. GA4's measurement ID is `G-6ZCE4S1Y3X`: it goes in a Google
  tag inside the GTM container, not in this repo. Still needed: Clarity, Leadinfo, the Meta Pixel and
  LinkedIn.
- **CookieYes only works on effer-ventures.com.** Its script checks the address it's on. On
  effer-ventures.pages.dev or localhost it stops with a console error and shows no banner, so none of the
  four tags it controls can run there (GTM still loads, with consent "denied"). Test the banner on the
  real domain, or locally as described under Tested below.
- **Don't add `GTM-W2NRWHZM`.** That's the "Google tag" Google made with the GA4 property (it only
  sends GA4). The site uses GTM-MNDCKK6D as its one container (decided 14 December 2026); loading both
  would count every visit twice. GA4's set-up page will say its tag isn't detected; that's expected.
- **Order in the head:** Google's Consent Mode defaults (everything "denied" except security),
  then CookieYes (not async, so it's in place first), then GTM, then the loader for the other four
  (only when at least one of their IDs is filled in).
- **Nothing tracks before the visitor accepts.** The privacy policy promises this:
  - Google's tags (GA4, Google Ads, set up in the GTM container) wait through Consent Mode. CookieYes
    sends the update when the visitor accepts, so "Support Google Consent Mode" must be on in CookieYes.
  - The other four wait in a small loader script (`CONSENT_LOADER`). It listens for CookieYes's
    `cookieyes_banner_load` event (when the page opens, with the visitor's saved choices) and
    `cookieyes_consent_update` (when they choose), and starts each tag once its category is accepted:
    Clarity and Leadinfo with Analytics, the Meta Pixel and LinkedIn with Advertisement. Visitors can
    accept one without the other. Clarity is also told the consent (`consentv2`).
  - If a visitor turns off a category whose tags are already running (Cookie settings in the footer),
    the page reloads so they stop.
  - Don't switch to CookieYes's own `type="text/plain"` / `data-cookieyes` blocking. It was tried
    first: on consent CookieYes only brings back a script's `src`, so inline snippets like these never
    ran.
  - No `<noscript>` fallbacks (Legends has them): without JavaScript nobody can accept cookies.
- **A sent enquiry** (`trackLead()` in `app.vue`, after the thank-you popup opens) pushes a
  `generate_lead` event (with `form_name: contact`) to GTM. That's the event to set up the GA4 key event
  and the Google Ads conversion on. It also sends the Meta Pixel a "Lead". Both do nothing until the
  visitor has accepted the matching cookies.
- Not copied from Legends: the Meta Conversions API (server-side events). Legends uses it for its
  many lead forms; add it here only if Meta's numbers need it.
- **How it looks:** CookieYes adds its own styles and inline colours, and the "Cookie notice" block at the
  end of `assets/css/site.css` overrides them (font, colours, cut corners, pink top line, site buttons), so
  colours changed in the CookieYes dashboard won't show. The wording does come from the dashboard.
  - Accept and Reject look the same on purpose: refusing has to be as easy as accepting.
  - CookieYes's floating button is hidden. "Cookie settings" in the footer is the only way back to the
    choices, so it has to stay on every page.
  - The notice is wide and low, and tighter on short screens, so the headline shows above it. On phones it's
    a card with Reject and Accept side by side.
- **Set up outside this repo** (whoever owns the accounts):
  - CookieYes: a site for effer-ventures.com, UK GDPR opt-in banner with Accept all / Reject all /
    Customise, the Analytics and Advertisement categories, and Google Consent Mode support on.
    Once the tags are live, run a cookie scan in CookieYes and publish, so each category lists its
    cookies. On 14 December 2026 no category had any cookies, and the Customise panel showed the
    categories with no on/off switches (it seems CookieYes hides a category's switch while the
    category is empty). Until then visitors can only accept or reject everything.
  - GTM: the GA4 tag, the Google Ads conversion linker and conversion tag, and the `generate_lead`
    trigger. Don't add Clarity, Leadinfo, Meta or LinkedIn in GTM as well: they're in the page already,
    so they'd count twice.
- **Tested** (14 December 2026) on a local build with the real CookieYes and GTM IDs and made-up IDs
  for the other four. Chrome opened it as effer-ventures.com using
  `--host-resolver-rules="MAP effer-ventures.com 127.0.0.1"`, plus
  `--unsafely-treat-insecure-origin-as-secure` for the http address (CookieYes's `cookieyes-consent`
  cookie is Secure, so without it nothing is remembered):
  - Before answering: only CookieYes and GTM load, consent is "denied" and none of the four run.
  - Reject all: nothing more loads, and nothing on the next visit either.
  - Accept all: Google's consent turns "granted" and all four load. On the next visit they start
    straight away, with no banner.
  - Analytics only brings Clarity and Leadinfo; Advertisement only brings Meta and LinkedIn. These
    were tested by sending CookieYes's events, because the Customise switches weren't showing yet.
  - Turning a category off again reloads the page, and nothing runs after.
  - With the build as it goes live (CookieYes and GTM only): the banner shows, choices are
    remembered, and there are no console errors.
  - When the other IDs come in, check again on effer-ventures.com in a private window: nothing but
    CookieYes and GTM before choosing, then the right tags for each choice.

### Popups (thank-you and failed)

- Two dialogs that share the `.ev-thanks` styles:
  - `.ev-thanks`: success.
  - `.ev-thanks.ev-fail`: failure (`role="alertdialog"`).
- `openThanks()` and `openFail(message)`:
  1. Remember which element had focus.
  2. Add `.open`.
  3. Set `aria-hidden="false"`.
  4. Move focus to the popup's button.

  `openThanks()` also clears the form. `openFail()` puts the server's reason into
  `.ev-fail-msg`, or shows the default "try again / email us" text.
- They close via the button, a click on the dimmed background, or Escape, and focus returns to
  where it was.

---

## 4. How the animations work

There are four techniques. Every one of them is switched off for visitors with
`prefers-reduced-motion: reduce`: through ten `@media (prefers-reduced-motion:reduce)` blocks in
the CSS, and checks in `mounted()`.

### a) CSS keyframes (always running, decorative)

| Keyframes | Used on | What it does |
|---|---|---|
| `ev-sway` | hero wave groups (`.wv`) | slow drift, tilt and skew of each wave layer, 7–14s, alternating |
| `ev-swim` | most fish (`.fs`) | small side-to-side swim, 5–9s, alternating |
| `ev-leap` | the lead fish (`.fs-lead`) | bigger diagonal leap |
| `ev-bob` | balloon girl (`.ev-girl-bob`) | gentle up-and-down bob with a slight rotation |
| `ev-drift` / `ev-float` | Join us clouds | idle float while the section is on screen, 20–26s loops |
| `ev-burst` | thank-you popup triangles | ten small triangles fly out from the tick and fade, each angle and distance set with CSS variables (`--a`, `--d`) |

Each element gets its own `animation-delay` and `animation-duration` so nothing moves in lockstep.

### b) SVG animation (SMIL) for shapes that change

- **Wave ripple**: each wave `<path>` has an `<animate attributeName="d">` with 12 pre-computed
  outlines. Together they form one full cycle of a travelling swell that rolls towards the loose
  tip of the wave.
  - A small Python script generated the outlines by offsetting every point of the original path
    along a sine wave. Points outside the artwork stay pinned, so no edge ever shows.
  - Cycles are 12–16s, with `calcMode="linear"` and `repeatCount="indefinite"`.
  - This runs on top of `ev-sway`.
- **Plane fly-in** (`fly()`):
  1. CSS keyframes (`ev-pl-fly`) move the plane along a curved path from bottom-left to its final
     spot, banking into the curve, over 3.4s. They are that path and easing sampled every 2.5%.
  2. A soft-edged white panel (`ev-pl-wipe`) moves with it at 82% opacity, so the scene ahead of
     the plane looks faded and the scene behind it shows in full. That leaves the "trail". It
     relies on the section background being white.
  3. After landing, a small CSS animation (`ev-pl-bob`) keeps the plane bobbing.

  Only `transform` and `opacity` change, so phones can run it on the GPU; the old version redrew a
  live-blurred SVG mask every frame. `fly()` adds `.go` to the stage when an IntersectionObserver
  sees it (once, with a 20% bottom margin so it starts slightly late), or `.done` for reduced
  motion.

### c) Scroll-driven effects (JS, `requestAnimationFrame`)

All scroll listeners are passive and throttled to one update per animation frame. They only write
`transform` or `opacity`, which the browser can animate cheaply.

- **Balloon girl** (`floatGirl()`):
  - Works out the section's scroll progress `p` (0 → 1 as it passes through the screen).
  - Target position: from low in the section up to just above its top, plus a small
    `sin`-based tilt.
  - Each frame she moves 9% of the way to the target (a lerp). She trails the scroll and eases to
    a stop, which reads as floating.
- **Join us clouds and sky** (`cloudsOut()`):
  - Entry progress `inP` goes from 0 to 1 over one screen of scrolling as the section comes in,
    eased with a smoothstep curve.
  - Each cloud wrapper with `data-ev-out="f"` slides in from the right by `(1 − inP) × distance × f`.
    Different `f` values give a parallax spread, and the clouds sit on separate rows so they never
    cross.
  - Each cloud fades in with `opacity = inP × 1.5`.
  - The grey `.join-sky` layer gets `opacity = inP`, slightly behind the clouds.
  - Scrolling back up plays it in reverse.
- **Header shrink**: `setupNavShrink()` (section 3). A class toggle; the CSS transitions do the
  animation.

### d) IntersectionObserver triggers and CSS transitions

- **Footer logos**: when the logo row is 40% visible, `.foot-logos` gets the class `in`.
  - Each logo transitions from `translateX(-56px) scale(.86)`, `opacity 0`, to its place.
  - The curve is `cubic-bezier(.34, 1.7, .6, 1)`: it overshoots, then snaps back.
  - Each logo starts 0.09s after the previous one.
  - The class is removed when the footer is below the screen again, so it replays on the next
    pass down.
- **Plane**: plays once (section b).
- **Team auto-slide start**: section 3.
- **Hover and focus polish**:
  - Buttons fade colour over 0.45s.
  - Group cards lift.
  - Form fields fade in a pink outline and glow when focused.
  - The card arrow buttons nudge right.

---

## 5. Contact form: end to end

```
Visitor clicks into the form
  -> prepContact(): GET /api/contact-token (a signed timestamp)
Visitor fills the form
  -> browser checks required fields, lengths and the phone format
  -> submitContact(): button shows "Sending…"; waits until the token is 3.3s old if needed;
     POST /api/contact (JSON, with the token as ev_t; gives up after 35s)
       -> server/api/contact.post.ts
            Origin from another site?  -> 403 { ok: false }
            honeypot filled?           -> 200 { ok: true }, send nothing
            token missing or forged?   -> 400 "please refresh the page" (no-JS post: HTML page)
            token under 3s old?        -> 200 { ok: true }, send nothing
            fields invalid?            -> 400 { ok: false, message: "Please add …" }
            same email + message sent in the last 10 min? -> 200 { ok: true }, not resent
            4th message from this IP in 10 min?            -> 429 "please wait a few minutes"
            POST to the n8n webhook, up to 3 tries (8s each, 0.6s then 1.8s apart)
               n8n answers 2xx         -> 200 { ok: true }
               all tries failed        -> Slack fallback webhook, if set -> 200 { ok: true }
               otherwise               -> 502 "We could not send … email us"
  -> ok:   form clears, thank-you popup
  -> fail: "Message not sent" popup with the message; the form keeps what they typed
```

### Front end (in `app.vue`)

- The `<form>` has `@submit.prevent="submitContact"`, and Submit is a real `type="submit"`
  button. The browser runs its own required-field and email checks first.
- **Required fields**: first name, last name, email and message, marked with a pink asterisk.
  Phone is optional.
- **Browser checks**: `maxlength` on every field (the same limits as the server) and a `pattern`
  on phone (digits, spaces and `+ ( ) - .`, 6 to 30 characters). The pattern escapes `(` and `)`
  because browsers compile `pattern` in the strict regex `v` mode, where bare brackets in a
  character class are an error and the check would be skipped.
- **Honeypot**: a hidden `ev_hp` field (`.hp`, moved off screen, `tabindex="-1"`,
  `aria-hidden`). People never fill it; bots usually do.
  - Don't give it a name or label that browser autofill recognises ("company", "website",
    "address", …). Chrome ignores `autocomplete="off"` for address data and fills off-screen
    fields too, so a real visitor's message would be dropped and they'd still see "Thank you!".
- **`prepContact()`**: runs on the form's first `focusin`. Fetches a token from
  `/api/contact-token` and keeps it (`evToken`, `evTokenAt`) for 23 hours.
- **`submitContact(e)`**:
  1. Collects the fields with `FormData`.
  2. Sets `contactSending = true`, which disables the button and changes it to "Sending…".
  3. Makes sure it has a token, and if the token is under 3.3 seconds old, waits out the rest,
     so a quick visitor is never mistaken for a bot.
  4. POSTs JSON to `/api/contact` with the token as `ev_t`. An `AbortController` gives up after
     35 seconds (the server can take up to about 27 seconds when it retries n8n).
  5. Calls `openThanks()` or `openFail(message)` depending on the reply. A 400 also throws the
     token away, so the next try gets a fresh one.
  6. A network error or timeout also opens the failed popup.

### Server route (`server/api/contact.post.ts`)

- **Input**: JSON with `first_name`, `last_name`, `email`, `phone`, `message`, `ev_hp` (the
  honeypot) and `ev_t` (the form token). A plain form post (JavaScript off) is also accepted,
  but it has no token, so it gets a short HTML page asking the visitor to email us.
- **Same-site check**: if the request has an `Origin` header for another host, it gets a 403.
- **Form token** (`server/utils/contactGuard.ts`): `/api/contact-token` returns
  `<timestamp>.<HMAC-SHA256 signature>`. The POST must carry a token with a valid signature that
  is less than 24 hours old. A token under 3 seconds old means a script filled the form, so the
  message is dropped with a fake "ok". The signing key is `NUXT_CONTACT_FORM_SECRET`, or the
  webhook auth value if that isn't set.
- **Cleaning**: control characters are removed (line breaks and tabs stay), and values are
  trimmed and cut to a maximum length:

  | Field | Max length |
  |---|---|
  | Names | 100 |
  | Email | 200 |
  | Phone | 50 |
  | Message | 5000 |
  | Honeypot | 200 |

- **Validation**: first and last name present, email matches `name@domain.tld`, message present.
  The reply lists what's missing in plain English. Then:
  - names may not contain a web address or `<` `>`
  - phone, if given, must be 6 to 30 digits, spaces and `+ ( ) - .`
  - the message may contain at most 3 links
- **Duplicates**: the same email and message again within 10 minutes (a double click or a
  resend) gets "ok" but is not posted to n8n again.
- **Rate limit**: at most 3 messages per IP (`cf-connecting-ip`) in 10 minutes. The 4th gets a
  429 and "please wait a few minutes, or email us". Only messages that pass the checks count.
  - The duplicate check and the rate limit are kept in memory, per Cloudflare isolate, so they
    are best effort: they stop one client hammering the form, but each data centre and each
    restart starts afresh. A Cloudflare rate-limiting rule on the custom domain is the hard limit.
- **Delivery**: up to 3 tries, 8 seconds each, waiting 0.6s and then 1.8s between them. A
  4xx answer other than 408 or 429 isn't retried, because it won't get better.
- **Fallback**: if every try fails and `NUXT_CONTACT_FALLBACK_SLACK_URL` is set, the lead is
  posted straight to that Slack incoming webhook (marked "n8n did not answer"), and the visitor
  sees success. Visitor text is escaped (`& < >`), so a message can't ping `@channel`.
- **Payload sent to n8n**:

  ```json
  {
    "firstName": "…", "lastName": "…", "email": "…", "phone": "…", "message": "…",
    "source": "effer-ventures.com",
    "submittedAt": "2026-11-06T10:15:00.000Z"
  }
  ```

- **Auth**: `NUXT_CONTACT_WEBHOOK_AUTH_HEADER` and `NUXT_CONTACT_WEBHOOK_AUTH_VALUE` are
  required. The header is sent with every request and pairs with the "Header Auth" credential on
  the n8n Webhook node, so n8n refuses anything that doesn't come through this route. If either is
  missing, the route logs an error and the visitor sees the failed popup.
- **Reply**: always `{ ok, message? }`, so the page can show the right popup.
- **Logging**: failures and spam drops go to the server log (`console.error` / `console.warn`)
  with the reason and status code. The visitor's details are not logged.

### Configuration (never in the repo)

| Variable | Purpose |
|---|---|
| `NUXT_CONTACT_WEBHOOK_URL` | the n8n Webhook node's **Production** URL |
| `NUXT_CONTACT_WEBHOOK_AUTH_HEADER` | header name for n8n Header Auth: `X-Webhook-Secret` |
| `NUXT_CONTACT_WEBHOOK_AUTH_VALUE` | header value (the secret) |
| `NUXT_CONTACT_FORM_SECRET` | optional: a long random string that signs the form token. Without it the webhook auth value is used |
| `NUXT_CONTACT_FALLBACK_SLACK_URL` | optional: a Slack incoming webhook for leads when n8n doesn't answer |

- **Locally**: copy `.env.example` to `.env` and fill it in. `.env` is git-ignored.
- **Cloudflare Pages**: add these as **encrypted** environment variables in the project's
  settings.
- `nuxt.config.ts` declares them under `runtimeConfig` (`contactWebhookUrl`, …). Nuxt fills them
  from the matching `NUXT_…` variables at runtime.
- **Testing locally without reaching n8n**: put test values in a git-ignored file such as
  `.env.localtest`, with the webhook pointing at a local fake server, and run
  `npx nuxt dev --dotenv .env.localtest`. Don't test against the real `.env`: every message
  you send lands in the Slack channel.

### n8n side

- Workflow: "Effer-Ventures Contact Form". Webhook -> **Valid lead?** -> **Edit Fields** ->
  **Send a message** (Slack, `#effer-ventures-contact-form`) -> **Respond OK**. The false branch
  of Valid lead? goes to **Respond invalid**.
- The **Webhook** node (POST) uses **Header Auth** (credential "EV-Webhook-Secret", header
  `X-Webhook-Secret`). A request without the right header gets a 403, so only this site's server
  route can post to it.
- The Webhook replies through the **Respond to Webhook** nodes (`responseMode: responseNode`):
  - **Respond OK** (200 `{ "ok": true }`) only runs after the Slack message is posted. If Slack
    fails, the run errors, n8n answers 500, and the site retries and then shows the visitor the
    failed popup (or uses the Slack fallback). The workflow's error workflow ("Error Catch") also
    fires.
  - **Valid lead?** repeats every check the site makes, so a lead the site accepts always passes:
    - first name, last name and message present (after trimming)
    - email matches `name@domain.tld`
    - lengths: names up to 100, email up to 200, message up to 5000
    - phone empty, or 6 to 30 of digits, spaces and `+ ( ) - .`
    - no web address or `<` `>` in the names
    - at most 3 links in the message

    Anything else gets **Respond invalid** (400). Keep these in step with
    `server/api/contact.post.ts` when either changes. To test the check without posting to
    Slack, use n8n's test run with pinned data: the Slack node is pinned, so nothing is sent.
- **Edit Fields** escapes `& < >` in every field, so visitor text can't ping `@channel` or add
  Slack links.
- Use the node's **Production URL**. The Test URL only works while the editor is listening.
- The workflow must be **active** (published). Earlier versions are in its version history.

### Build and deploy

- The site must be built with **`npm run build`**, not `npm run generate`. `generate` outputs
  static files only and would drop the `/api/contact` function.
- Cloudflare Pages settings: build command `npm run build`, output folder `dist`, plus the
  environment variables above.
- The Pages project is **effer-ventures** on the Marketing@fundingbay.co.uk Cloudflare account,
  connected to `developer-fbay/Effer-Ventures-Vue`. Every push to `main` deploys to
  https://effer-ventures.pages.dev; other branches get their own preview URL.
- Live on **effer-ventures.com** since 11 December 2026 (`SITE_URL` in `nuxt.config.ts`). Set up in
  the Cloudflare dashboard for the effer-ventures.com zone, not in this repo:
  - **DNS**: `www` is a CNAME to effer-ventures.com and is **Proxied** (orange cloud), so
    Cloudflare's rules apply to it. If it is set to "DNS only", www shows a 522 error.
  - **Rules → Redirect Rules**: "Redirect from WWW to root" (`https://www.*` → `https://${1}`, 301,
    query string kept).
  - **SSL/TLS → Edge Certificates → Always Use HTTPS**: on, so `http://www...` reaches that rule.
    HSTS is off on purpose.
- Still to set up in Cloudflare: a **rate-limiting rule on `/api/contact`** (from the Notion task).

### Testing

- **Validation**:

  ```bash
  curl -X POST http://localhost:3000/api/contact \
    -H 'Content-Type: application/json' -d '{"email":"nope"}'
  ```

  This should return 400 with a "Please add …" message.
- **Honeypot**: send any payload with `"ev_hp":"x"`. It should return `{ ok: true }`, send
  nothing and log `contact: honeypot filled, message dropped`.
- **Real send**: submit the form on a dev or preview build and check the n8n executions list.

---

## 6. Accessibility notes

- Real `<button>`, `<a href>`, `<input>` and `<label>` elements throughout.
- Icon-only buttons have an `aria-label`.
- The mobile menu sets `aria-expanded` and `aria-controls`.
- The popups are `role="dialog"` / `role="alertdialog"` with `aria-modal`. Focus moves into them
  and back out again.
- Visible focus outlines (pink) everywhere. The group cards open their details on keyboard focus,
  not only on hover.
- Decorative SVGs and images use `aria-hidden` or empty `alt`. Logos and team photos have real
  `alt` text.
- Reduced motion turns off all of the animation (section 4).

---

## 7. Common changes

| Change | Where |
|---|---|
| Team member: name, title, photo, crop, LinkedIn | the `team` list in `app.vue` (computed), photo in `public/images/team/` |
| Group company card | the `.cards` blocks in `#portfolio`, logo in `public/images/logos/` |
| Footer logos | `.foot-logos` in the footer, white logos in `public/images/logos/*-white.*` |
| Copy | directly in the `app.vue` markup |
| Colours, spacing, breakpoints | `assets/css/site.css` and inline styles |
| Page title, description, font | `nuxt.config.ts` |
| Old WordPress page redirects (301s) | `OLD_PAGES` in `nuxt.config.ts` (it also writes `dist/_redirects` at build time) |
| "Page not found" wording | the last `<main>` in `app.vue` |
| A new page | `setup()` in `app.vue` (so it isn't a 404, plus its canonical tag), `public/sitemap.xml`, and the prerender list in `nuxt.config.ts` |
| Where form messages go | the n8n workflow (not this repo) |
| Tracking IDs (CookieYes, GTM, Clarity, Leadinfo, Meta, LinkedIn) | `TRACKING` in `nuxt.config.ts` |
| Which tags fire on a sent enquiry | `trackLead()` in `app.vue` |

---

## 8. Known quirks

- **Long template**: `app.vue` keeps the canvas's inline styles, so a style change may need
  editing both inline and in `site.css`. When a stylesheet rule must beat an inline style it uses
  `!important`, so check for that if a change seems to have no effect.
- **Unused code**: section snapping (`setupSectionSnap`) is written but off. The "full cloud"
  variant in Join us is hidden by one CSS rule.
- **Restart the dev server after rebuilding**: running `npm run build`/`generate` while
  `npm run dev` is running can break the dev server (an `#app-manifest` error). Restart
  `npm run dev` afterwards.

---

## 9. Still to do

- Split `app.vue` into section components, and move the team and company data into data files.
- Self-host the Circular font (WOFF2) in place of Figtree.
- Team: Alex's and Marcus's real LinkedIn links (both go to linkedin.com for now). A centred,
  same-size framing of all the photos is saved outside the repo in
  Desktop/Effer-Ventures-team-photos/centred-style if we want it later.
- Cookie banner and tracking (see Cookie banner and tracking in section 3): the CookieYes and GTM IDs
  are in. Still needed:
  - Effer Ventures' own IDs from Codi for Clarity, Leadinfo, the Meta Pixel and LinkedIn, put in `TRACKING`.
  - GA4 and Google Ads added in the GTM container and published.
  - A CookieYes cookie scan once the tags are live, so the Customise switches appear.
  - The consent checks on effer-ventures.com.

  The privacy policy already describes all of it.
- Contact: the Cloudflare rate-limiting rule, and Cloudflare Turnstile if spam gets through.
- SEO: submit `https://effer-ventures.com/sitemap.xml` in Google Search Console. The domain already
  has Google verification records, so someone (probably from the old site) has the property.
