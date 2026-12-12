# Design tokens

Values are defined once, in `packages/design-tokens/tokens.css`, as CSS custom properties
prefixed `--rds-`. `packages/design-tokens/tailwind.css` maps them to Tailwind CSS v4 utilities
without repeating any value. This page explains what the tokens are for; the CSS file is
authoritative for the values.

## Using the package

```css
/* app global stylesheet */
@import 'tailwindcss';
@import '@rydeson/design-tokens/tailwind.css';
```

Without Tailwind, import `@rydeson/design-tokens/tokens.css` and use the variables directly.

## Colour

### Brand (fixed — from the brand guide)

| Token          | Tailwind | Value     |
| -------------- | -------- | --------- |
| `--rds-navy`   | `navy`   | `#0B1424` |
| `--rds-blue`   | `blue`   | `#4164AD` |
| `--rds-purple` | `purple` | `#803392` |
| `--rds-cyan`   | `cyan`   | `#40C5EE` |
| `--rds-white`  | `white`  | `#FFFFFF` |

### Derived

Neutrals are tinted toward navy so greys sit comfortably beside the brand colour:
`navy-900`, `navy-800`, `navy-700` (raised and bordered areas on dark surfaces), `slate-600` to
`slate-100`, and `paper` (the off-white section background).

`blue-700` is the hover and pressed shade on light surfaces; `blue-100` is a quiet wash;
`cyan-300` is the hover shade on dark surfaces. `success`, `warning` and `danger` are status
colours chosen to pass AA on white.

### Semantic — use these in components

| Purpose                 | Light surface              | On navy            |
| ----------------------- | -------------------------- | ------------------ |
| Background              | `surface`, `surface-muted` | `navy`, `navy-900` |
| Primary text            | `ink`                      | `white`            |
| Secondary text          | `ink-muted`                | `slate-300`        |
| Tertiary text, captions | `ink-subtle`               | `slate-400`        |
| Hairlines               | `line`, `line-strong`      | `navy-700`         |
| Links and actions       | `accent`, `accent-hover`   | `cyan`, `cyan-300` |
| Focus ring              | `accent`                   | `cyan`             |

## Type

- Family: `font-sans` — Nunito Sans (variable, self-hosted), then system sans.
- `font-mono` for code and tabular identifiers.
- Sizes use Tailwind's default scale. In practice an interface uses about five: one display
  size, one heading, one sub-heading, body, and small.
- `tracking-label` (0.14em) for small uppercase labels. `tracking-wordmark` (0.22em) for the
  wordmark only.
- Body weight 400; emphasis 600–700. Display weight is set per surface: the website uses 800
  for titles, the wordmark stays light. Numbers in tables use `tabular-nums`.

## Space

Tailwind's default 4 px scale. Use the scale; do not write arbitrary values. Section rhythm on
marketing pages is built from a few large steps (`16`, `24`, `32`), not many slightly
different ones.

## Shape and motion

- Radius: `rounded-sm` 2 px, `rounded-md` 4 px, `rounded-lg` 8 px. The website adds larger
  corners of its own; see "Website tokens" below.
- Motion: 120 ms for small state changes, 200 ms for larger ones, `ease-out`. All motion is
  disabled under `prefers-reduced-motion`.

## Changing tokens

A token change is a brand or design-system decision. Update `tokens.css`, `tailwind.css` and
this page together, check contrast for any colour that carries text, and note the reason in the
commit. Brand values change only when the brand guide changes. Use the
`design-system-management` skill.

## Application-specific tokens

An app may add tokens in its own stylesheet under its own prefix (for example a product accent
or chart palette). It must not redefine `--rds-*` variables.

### Website tokens (`--web-*`)

The website's direction needs values no other app uses yet, so they live in
`apps/website/src/styles/global.css`, not in the shared package. Each colour is derived from a
brand token with `color-mix()`; no raw colour is written in the app.

| Token                                               | Tailwind                                           | Use                                                           |
| --------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------- |
| `--web-tint-cyan`, `-purple`, `-blue`               | `tint-cyan`, `tint-purple`, `tint-blue`            | The drifting backdrop washes. Decorative only.                |
| `--web-cyan-deep`, `--web-purple-deep`              | `cyan-deep` (the other by variable)                | Stops in coloured panels and gradients that carry white text. |
| `--web-glass`, `--web-glass-faint`                  | `glass`                                            | Frosted chrome over the backdrop; the planned catalog card.   |
| `--web-gradient-tile`, `-band`                      | by variable                                        | Number tiles, and the closing band.                           |
| `--web-shadow-rest`, `-raised`, `-stage`, `-action` | `shadow-rest`, `shadow-raised`, `shadow-stage`     | Three heights of surface, and the lift under a main button.   |
| `--web-radius-control`, `-card`, `-panel`           | `rounded-control`, `rounded-card`, `rounded-panel` | 14, 28 and 40 px corners.                                     |
| `--web-tracking-display`                            | `tracking-display`                                 | Negative tracking for titles.                                 |

Added on 2026-12-03 for the "Etalase" home page. Each value appears on the design board the
owner chose (`apps/website/docs/design-reference/Landing-B.dc.html`) and had no equivalent in
the scale above:

| Token                 | Tailwind        | Value   | Why the design needs it                                                                               |
| --------------------- | --------------- | ------- | ----------------------------------------------------------------------------------------------------- |
| `--web-radius-tile`   | `rounded-tile`  | 20 px   | Surfaces inside the tablet frame. 14 px reads as a form control, 28 px is too soft at that size.      |
| `--web-radius-block`  | `rounded-block` | 44 px   | The closing navy block: the softest corner on the site, one step past `rounded-panel`.                |
| `--web-radius-slab`   | `rounded-slab`  | 56 px   | The navy slab behind the hero, whose corner has to read at full-page scale.                           |
| `--web-edge-width`    | by variable     | 3 px    | The solid bottom edge of a chunky button, and the distance it travels when pressed.                   |
| `--web-cyan-edge`     | by variable     | derived | That edge under a cyan button on navy: `color-mix(cyan 72%, navy)`. The blue edge is `blue-700`.      |
| `--web-border-dashed` | by variable     | —       | "Not built yet": the planned-application list and the order total's rule. One definition, two places. |

Contrast, computed on 2026-11-30 (WCAG ratio; 4.5 needed for body text, 3 for large text):

| Pair                                             | Ratio |
| ------------------------------------------------ | ----- |
| White on `--web-cyan-deep`                       | 5.03  |
| White on `blue`                                  | 5.75  |
| White on `purple`                                | 7.48  |
| White on `--web-purple-deep`                     | 11.25 |
| `blue-700` on `paper` (`link-strong`)            | 7.41  |
| `blue-700` on `blue-100` (in-development tag)    | 6.46  |
| `cyan` on `navy` (demo-available tag)            | 9.16  |
| `ink-muted` on `paper`                           | 6.92  |
| `slate-300` on `--web-purple-deep` (page header) | 6.16  |

Contrast added on 2026-12-03, measured in the browser on the built page:

| Pair                                            | Ratio |
| ----------------------------------------------- | ----- |
| White on `blue` (chunky blue button)            | 5.75  |
| `navy` on `cyan` (chunky cyan button on navy)   | 9.16  |
| `blue` on `surface` (76 px process numerals)    | 5.75  |
| `purple` on `surface` ("Simulated data" chip)   | 7.48  |
| `slate-300` on `navy` (shelf and closing block) | 10.08 |

If a second app needs one of these for the same purpose, move it to the shared package with the
`design-system-management` skill.
