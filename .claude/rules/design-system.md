---
paths:
  - 'apps/**/*.{astro,tsx,jsx,vue,svelte,css,scss}'
  - 'packages/design-tokens/**'
  - 'docs/design-system/**'
---

# Design system

Full reasoning: `docs/design-system/principles.md`. Brand facts: `docs/brand/brand-guidelines.md`.

## Fixed brand elements

- Palette: navy `#0B1424`, blue `#4164AD`, purple `#803392`, cyan `#40C5EE`, white. These five
  values are written only in `packages/design-tokens/tokens.css`.
- Typefaces: Instrument Sans for every interface (since 2026-12-25); Nunito Sans at weight 300
  only in the wordmark.
- Logo: use the supplied artwork from `docs/brand/assets/`. Do not redraw, recolour, stretch,
  rotate, or add effects. Keep clear space of at least half the mark's width on every side.
- The lime, hot-pink and gold seen in early Instagram posts are not brand colours. Do not use them.

## Using tokens

- Reference semantic tokens (`ground`, `panel`, `ink`, `ink-muted`, `line`, `accent`, `link`) in
  components.
  Reach for a brand primitive only for a deliberate brand moment.
- Changing or adding a token is a design-system change: update `tokens.css`, the Tailwind
  mapping, and `docs/design-system/tokens.md` together.
- Portfolio apps may define their own product accent and density in their own stylesheet. They
  still use RYDESON neutrals, type and spacing unless the app's spec sets a distinct identity
  (for example, a demo for a fictional client brand).

## Direction

- Since 2026-12-25 one dark foundation carries `apps/website`, Takar POS and the Rydesea landing
  page. It replaces the light directions "Panggung" and "Etalase"; do not restore them. The
  reference is the Claude Design canvas "RYDESON website redesign", and the reasoning is in
  `docs/design-system/principles.md`.
- Near-black navy grounds (`ground`, `ground-deep`) with panels one step lighter, hairlines for
  structure, and content in a 1200 px frame between two hairline edges. Cyan (`accent`) is the
  only action colour: primary buttons, the bar under the current page, the focus ring.
- Lilac marks fictional data and nothing else: every screen that shows demo content carries
  the lilac "Fictional data" tag.
- The background pattern is right triangles at the 45 degree angle of the logo's fold
  (`Pattern.astro` on the website). It gathers in a corner of a hero or closing band and never
  sits behind text that must be read.
- Where a design colour has no token, mix tokens with `color-mix()` in the component's own
  style. Do not add raw hex, and do not add a shared token without updating
  `docs/design-system/tokens.md`.
- Each portfolio app keeps its direction in its own `04-ui-plan.md`. Takar POS follows this
  foundation through its `--pos-*` tokens; Rydesea's dashboard keeps its own palette.
- Cyan is for dark surfaces. On white it fails contrast for text; light surfaces inside a page
  (the website's miniature cashier, printed receipts) use navy for text and focus.
- Every animation honours `prefers-reduced-motion`. On the website and the Rydesea landing
  page it also stops with "Pause animation" in the footer, and content never depends on it.
- Icons label an action or clarify a category. If removing the icon loses nothing, remove it.

## Before calling an interface done

Look at the rendered result at mobile and desktop widths and check it against the direction
set in the UI plan: hierarchy reads in the intended order, spacing is consistent, nothing looks
like a default template, and every state has been seen. Use the `frontend-quality-review` skill.
