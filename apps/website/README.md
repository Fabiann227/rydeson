# RYDESON website

The official website of RYDESON Growth Agency and the home of its application catalog.
Bilingual: English (default, unprefixed) and Indonesian under `/id/` — see
[ADR 0007](../../docs/architecture/adr/0007-website-default-language-english.md).

|              |                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Preview deployed on 2026-11-25, before the redesign of 2026-11-30 and the new landing page of 2026-12-03; real domain not live yet                                                       |
| Project type | Internal product                                                                                                                                                                         |
| Live demo    | https://rydeson.76-13-22-7.sslip.io (preview) — record in [docs/deployment.md](docs/deployment.md). Real domain: https://rydeson.tech, moving there from 2026-12-24 and not yet verified |
| Decisions    | [ADR 0002](../../docs/architecture/adr/0002-website-stack.md), [ADR 0003](../../docs/architecture/adr/0003-catalog-content-model.md)                                                     |

## Pages

| Page                | Indonesian             | English             |
| ------------------- | ---------------------- | ------------------- |
| Home                | `/id/`                 | `/`                 |
| About               | `/id/tentang/`         | `/about/`           |
| Services            | `/id/layanan/`         | `/services/`        |
| Application catalog | `/id/proyek/`          | `/projects/`        |
| Application detail  | `/id/proyek/<slug>/`   | `/projects/<slug>/` |
| Contact             | `/id/kontak/`          | `/contact/`         |
| Message sent        | `/id/kontak/terkirim/` | `/contact/sent/`    |

Plus `/api/inquiry/` (POST), the only server-rendered route.

## Stack

| Layer     | Technology                                           |
| --------- | ---------------------------------------------------- |
| Framework | Astro 7, TypeScript (strict)                         |
| Styling   | Tailwind CSS 4, themed from `@rydeson/design-tokens` |
| Content   | Astro content collections (YAML, Zod schema)         |
| Server    | `@astrojs/node` standalone, for the inquiry endpoint |
| Font      | Nunito Sans variable, self-hosted                    |

## Prerequisites

- Node.js 22. Astro 7 needs 22.23.4 or newer; the repository pins a compatible Node as a dev
  dependency, so `npm run …` works even if the system Node is slightly older. Running `astro`
  or the built server directly requires a new enough system Node.

## Setup

```sh
# from the repository root
npm install
npm run dev          # http://localhost:4321
```

No environment variables are needed for development. Inquiries submitted locally are written to
`apps/website/.data/inquiries.jsonl`.

## Commands

Run from the repository root.

| Command                                      | What it does                                                                 |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                                | Development server with hot reload                                           |
| `npm run build`                              | Production build into `apps/website/dist/`                                   |
| `npm run check`                              | Type-checks Astro and TypeScript files, validates content against the schema |
| `npm run start --workspace @rydeson/website` | Runs the built server                                                        |
| `npm run format`                             | Prettier                                                                     |

## Environment variables

Documented in [.env.example](.env.example).

| Variable                                                   | Required                          | Purpose                                          |
| ---------------------------------------------------------- | --------------------------------- | ------------------------------------------------ |
| `INQUIRY_WEBHOOK_URL`                                      | One delivery option in production | JSON webhook that receives inquiries             |
| `RESEND_API_KEY`, `INQUIRY_TO_EMAIL`, `INQUIRY_FROM_EMAIL` | Alternative delivery option       | Sends inquiries by email through Resend          |
| `HOST`, `PORT`                                             | No                                | Server bind address and port (default port 4321) |

With no delivery option set, the production form answers with an explicit "cannot accept
messages" error (HTTP 503) rather than dropping the message.

## Project structure

```
apps/website/
├─ astro.config.mjs        Site URL, i18n, env schema, adapter, Tailwind
├─ docs/design-reference/  The design boards the owner chose from (mock-ups, not code)
├─ public/                 Favicon, icons, social preview image
└─ src/
   ├─ config/site.ts       Company facts and contact channels
   ├─ i18n/                Locales, translated routes, UI strings (id.ts, en.ts)
   ├─ data/catalog.ts      Categories, project types, statuses
   ├─ data/demo-shop.ts    Simulated shop data for the home page's miniature cashier
   ├─ content.config.ts    Collection schemas
   ├─ content/
   │  ├─ projects/*.yaml   Catalog entries — one file per application
   │  └─ services/*.yaml   Service groups
   ├─ lib/                 Content queries; inquiry validation and delivery
   ├─ assets/shop/         Product photographs for the miniature cashier (CC0, see ATTRIBUTION.md)
   ├─ components/          Shared components
   │  ├─ home/             Sections of the home page, with kasir/ and bento/ inside it
   │  └─ catalog/          The catalog stage and its cards
   ├─ views/               Each page, written once, taking a `locale`
   ├─ pages/               Thin route files per language, and api/inquiry.ts
   ├─ layouts/Base.astro   Document shell, metadata, hreflang
   └─ styles/global.css    Tailwind, shared tokens, the website's own `--web-*` tokens, component classes
```

## Common changes

| To                                | Do                                                                                                                                                         |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add an application to the catalog | Add `src/content/projects/<slug>.yaml`. See [catalog registration](../../docs/workflows/catalog-registration.md).                                          |
| Change a service                  | Edit `src/content/services/<slug>.yaml`, keeping `docs/company/identity.md` in step.                                                                       |
| Change page copy                  | Edit both `src/i18n/id.ts` and `src/i18n/en.ts`. TypeScript fails the check if their shapes differ.                                                        |
| Add contact details               | Fill in `src/config/site.ts`. Channels left as `null` are not shown.                                                                                       |
| Add a page                        | Add a route to `routes` in `src/i18n/index.ts`, a view in `src/views/`, and a route file per language in `src/pages/`.                                     |
| Add a catalog category            | Add it to `src/data/catalog.ts`.                                                                                                                           |
| Put an application on show        | Mark its entry `featured`, give it a verified demo, and give at least two screenshots a `label` and a `caption`. The first such entry leads the home page. |

Two visual directions are in use, both described in
[docs/design-system/principles.md](../../docs/design-system/principles.md), with the patterns
that implement them in
[docs/design-system/website-patterns.md](../../docs/design-system/website-patterns.md):

| Direction  | Chosen     | Where                           |
| ---------- | ---------- | ------------------------------- |
| "Panggung" | 2026-11-30 | Every page except the home page |
| "Etalase"  | 2026-12-03 | The home page                   |

The boards the owner chose from are kept in
[docs/design-reference/](docs/design-reference/README.md). They are mock-ups; the shipped code
differs from them where the content collections or the token layer say otherwise, and that
folder's README lists how.

## The miniature cashier

The home page's hero holds a working piece of the Takar POS checkout screen
(`src/components/home/kasir/`). It is the only interactive island on the site.

- Its menu, prices and the service grid's bar chart are **simulated data for a fictional shop,
  "Kopi Sudut Pagi"** (`src/data/demo-shop.ts`), matching the Takar POS demo catalogue. No real
  shop, client or revenue is described anywhere on the page, and the panel says so in the
  interface.
- The panel is server-rendered with an opening order. The script only lays a button over each
  product tile and reveals "Pay", "Clear" and the tap hint; without it the panel stays a static
  picture of a cashier screen and says so.
- The order tray becomes an `aria-live` region once the script is set up. One tile accepts at
  most nine of a product.
- Its product photographs are CC0; sources are in
  [src/assets/shop/ATTRIBUTION.md](src/assets/shop/ATTRIBUTION.md). They were copied from
  `apps/pos/public/products/`, because applications under `apps/` never import from each other.

## Motion

The site moves: drifting backdrop, a 3D catalog stage, sections rising as they scroll in, and
the press of a home-page button. All of it stops under `prefers-reduced-motion` and with the
"Pause animation" button in the footer, which remembers the choice in `localStorage`
(`rydeson:motion`). No content depends on it; the miniature cashier stays fully usable with
motion off.

## Inquiry endpoint

`POST /api/inquiry/` accepts JSON or a form post.

| Field     | Rules                          |
| --------- | ------------------------------ |
| `name`    | 2–120 characters               |
| `email`   | Valid address                  |
| `company` | Optional, up to 160 characters |
| `service` | A service slug, or `unsure`    |
| `message` | 20–4000 characters             |
| `locale`  | `id` or `en`                   |

Responses: `200 { "ok": true }`; `422` with `error.code = "validation"` and `error.fields`;
`429 rate_limited` (5 requests per 10 minutes per address); `503 delivery_not_configured`;
`502 delivery_failed`. A filled `website` field (honeypot) is answered with `200` and discarded.
Browsers without JavaScript are redirected to the confirmation page or shown a plain error page.

## Deployment

See [docs/deployment/README.md](../../docs/deployment/README.md). A `Dockerfile` is provided;
build it from the repository root.

## Verification record

Checked on 2026-12-03 against the development server, after the home page was rebuilt in the
"Etalase" direction. Driven with Playwright against the installed Microsoft Edge:

- `npm run check`: 0 errors, 0 warnings, 0 hints across 62 files. `npm run build`: completes.
  `npm run test`: 1467 passed in 38 files — all of them `apps/pos`; the website has no test
  script of its own.
- Every page in both languages loaded at 360 and 1440 px, and the home and catalog pages also
  at 768 and 1024 px: HTTP 200, exactly one `h1`, no horizontal overflow, no console errors and
  no failed requests.
- Looked at rendered screenshots: the home page at 360, 768, 1024 and 1440 px in English and at
  360, 1024 and 1440 px in Indonesian; the hero and the tablet frame close up at 360, 768 and
  1440 px in both languages; the catalog at 1440 px (English) and 360 px (Indonesian); the
  services page at 1440 px.
- Heading outline of the home page read in order: one `h1`, then `h2` per section with `h3`
  beneath. No level skipped.
- Contrast measured in the browser for 27 text and control pairs on the home page at 360 and
  1440 px: every one passes its WCAG 2.2 AA threshold; the lowest are 5.75 (white on blue, and
  the blue numerals on white).
- 200% zoom simulated at 1280 px: no horizontal scrolling.
- The miniature cashier, by keyboard only: Tab reaches the first product tile after the header
  with a visible 3 px focus ring; Enter adds; Space on "Pay" saves the sale and moves focus to
  "New order"; "New order" and "Clear" both empty the order and return focus to the first tile;
  a tile stops at nine.
- The same page with JavaScript disabled: no buttons are laid over the tiles, "Pay" and "Clear"
  stay hidden, the opening order and total still read, and the panel says it is a static view.
- The footer's pause control: sets `data-motion="off"`, stores it, survives a reload, leaves
  every section fully visible, and the cashier still works.
- Reduced motion simulated: every section is laid out in place.

Checked on 2026-11-30 against the development server, after the previous redesign:

- `npm run check`: 0 errors. `npm run build`: completes, 27 HTML files.
- Every page in both languages, plus the 404 page, loaded at 360, 768, 1024 and 1440 px: no
  horizontal overflow, one `h1` each.
- Looked at rendered screenshots (headless Edge): home at 390, 768, 1024 and 1440 px; catalog at
  390, 768 and 1440 px; services, about, contact and an application detail page at 1440 px;
  detail and contact also at 390 px.
- Exercised in the browser: catalog stage (next, previous, dots, side cards, arrow keys),
  catalog filter and its deep link (`?category=`), the screen tour's picks, and the pause
  control (state, storage, and its effect on the rail, the backdrop and the scroll reveals).
- No console errors on any page, apart from the 404 requested on purpose.

Checked on 2026-11-25 and not repeated since: the inquiry endpoint (valid, invalid,
unknown-service, honeypot, malformed and rate-limited requests), the form's success and inline
error states, the Docker image and the deployed preview (see
[docs/deployment.md](docs/deployment.md)).

Not verified: any of it on a real phone or with a real touch screen; hover and press states by
eye (they were read from the stylesheet, not photographed mid-press); the open mobile menu by
eye; screen-reader behaviour with real assistive technology, including how the cashier's
`aria-live` tray actually reads out; Safari and Firefox; performance under real traffic; and
email or webhook delivery (no channel configured). The deployed preview still serves the design
from before 2026-11-30.

## Known limitations

- The About page's vision, mission and principles are drafts awaiting the owner's confirmation.
- The home and catalog section copy was rewritten for the redesigns of 2026-11-30 and
  2026-12-03 and awaits the owner's confirmation.
- The website has no test suite of its own: `npm run test` covers `apps/pos` only. The
  miniature cashier's behaviour is checked by hand, not by a test.
- The miniature cashier shows the menu in Indonesian in both languages, because the menu items
  are the fictional shop's proper names.
- Scroll reveals need scroll-driven animation support; other browsers show the sections
  without the rise. The catalog stage needs JavaScript; without it the cards scroll sideways.
- The logo is a raster extraction from the brand guide; no vector source was available.
- No contact details beyond Instagram are published.
- The rate limiter is in memory and suits a single server instance only.
- There is one 404 page, in Indonesian.
- No analytics, sitemap or privacy page yet.
