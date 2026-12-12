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
- Typeface: Nunito Sans.
- Logo: use the supplied artwork from `docs/brand/assets/`. Do not redraw, recolour, stretch,
  rotate, or add effects. Keep clear space of at least half the mark's width on every side.
- The lime, hot-pink and gold seen in early Instagram posts are not brand colours. Do not use them.

## Using tokens

- Reference semantic tokens (`surface`, `ink`, `ink-muted`, `line`, `accent`) in components.
  Reach for a brand primitive only for a deliberate brand moment.
- Changing or adding a token is a design-system change: update `tokens.css`, the Tailwind
  mapping, and `docs/design-system/tokens.md` together.
- Portfolio apps may define their own product accent and density in their own stylesheet. They
  still use RYDESON neutrals, type and spacing unless the app's spec sets a distinct identity
  (for example, a demo for a fictional client brand).

## Direction

- `apps/website` carries two related directions, both set out in
  `docs/design-system/principles.md`. **Panggung** (owner's choice, 2026-11-30) holds everywhere
  except the home page: real screens as imagery, soft white surfaces with large radii and
  navy-tinted shadows on a light ground, heavy tight titles, the brand gradient in a few named
  moments, round pill buttons, and motion that can always be stopped. **Etalase** (owner's
  choice, 2026-12-03) is the home page only: the same brand and typography, but the visitor is
  handed something to use — a working miniature of a built application in a tablet frame on a
  navy slab — and the page is built from solid blocks rather than a gradient stage. Buttons sit
  on a solid bottom edge and press down; corners are softened rectangles rather than pills;
  colour is flat navy and blue, with cyan reserved for the navy blocks.
- Which to reach for: a new home-page block is Etalase; anything on another page is Panggung.
  The earlier hairline look is retired on both.
- Website-only values (pastel washes, deepened stops, shadows, large radii, the button edge and
  the dashed outline) are `--web-*` tokens in `apps/website/src/styles/global.css`, derived from
  brand tokens with `color-mix()`. They are not shared tokens.
- Each portfolio app keeps the direction in its own `04-ui-plan.md`. The shared radii (2, 4,
  8 px) and motion durations in the token package still serve those apps.
- Cyan is for dark surfaces. On white it fails contrast for text; use blue, or the deepened
  cyan where the website sets text on a gradient.
- Every animation honours `prefers-reduced-motion`. On the website it also stops with the pause
  control in the footer, and content never depends on it.
- Icons label an action or clarify a category. If removing the icon loses nothing, remove it.

## Before calling an interface done

Look at the rendered result at mobile and desktop widths and check it against the direction
set in the UI plan: hierarchy reads in the intended order, spacing is consistent, nothing looks
like a default template, and every state has been seen. Use the `frontend-quality-review` skill.
