# Design tokens

Values are defined once, in `packages/design-tokens/tokens.css`, as CSS custom properties
prefixed `--rds-`. `packages/design-tokens/tailwind.css` maps them to Tailwind CSS v4 utilities
without repeating any value. This page explains what the tokens are for; the CSS file is
authoritative for the values.

**Revision of 2026-12-25.** The owner replaced the light foundation with the dark one from the
Claude Design canvas "RYDESON website redesign" (see
[../brand/brand-guidelines.md](../brand/brand-guidelines.md), "Interface foundation"). The old
light-surface tokens (`navy-900` … `navy-700`, `slate-*`, `paper`, `surface*`, `inverse-*`,
`blue-700`, `blue-100`, `cyan-300`) were removed, not aliased: every app was restyled onto the
names below in the same change.

## Using the package

```css
/* app global stylesheet */
@import 'tailwindcss';
@import '@rydeson/design-tokens/tailwind.css';
```

Without Tailwind, import `@rydeson/design-tokens/tokens.css` and use the variables directly. The
fonts are self-hosted per app: `@fontsource-variable/instrument-sans` for interface text and
`@fontsource-variable/nunito-sans` for the wordmark.

## Colour

### Brand (fixed, from the brand guide)

| Token          | Tailwind | Value     | Use                                      |
| -------------- | -------- | --------- | ---------------------------------------- |
| `--rds-navy`   | `navy`   | `#0B1424` | Print and light-surface text; app icons. |
| `--rds-blue`   | `blue`   | `#4164AD` | Logo gradient; example screens.          |
| `--rds-purple` | `purple` | `#803392` | Logo gradient.                           |
| `--rds-cyan`   | `cyan`   | `#40C5EE` | Logo gradient; the action colour.        |
| `--rds-white`  | `white`  | `#FFFFFF` | Footer text; reversed type.              |

`--rds-gradient-brand` belongs to the logo and is not used on interface surfaces.

### Grounds and lines

| Token                | Tailwind              | Value     | Use                                    |
| -------------------- | --------------------- | --------- | -------------------------------------- |
| `--rds-ground`       | `bg-ground`           | `#070C17` | Page background.                       |
| `--rds-ground-deep`  | `bg-ground-deep`      | `#0A1120` | Footer, deep bands.                    |
| `--rds-panel`        | `bg-panel`            | `#0C1424` | Header, cards, form fields, menus.     |
| `--rds-panel-raised` | `bg-panel-raised`     | `#111C31` | A surface on a panel.                  |
| `--rds-panel-hover`  | `bg-panel-hover`      | `#142138` | Hover on secondary buttons and rows.   |
| `--rds-line`         | `border-line`         | `#1D2A44` | Hairlines, frame edges, section tops.  |
| `--rds-line-strong`  | `border-line-strong`  | `#33456A` | Secondary button border, menu edge.    |
| `--rds-line-control` | `border-line-control` | `#5B6C8E` | Form control borders (3.5:1 on panel). |

### Text and action

| Token                  | Tailwind          | Value     | Use                                           |
| ---------------------- | ----------------- | --------- | --------------------------------------------- |
| `--rds-text`           | `text-ink`        | `#F1F5FC` | Body text and headlines.                      |
| `--rds-text-muted`     | `text-ink-muted`  | `#9AA8C1` | Leads, descriptions, hints.                   |
| `--rds-text-quiet`     | `text-ink-quiet`  | `#A9B5CB` | Footer description and legal line.            |
| `--rds-accent`         | `bg-accent`       | cyan      | Primary button, current-page bar, status dot. |
| `--rds-accent-hover`   | `bg-accent-hover` | `#7DD8F4` | Primary button hover.                         |
| `--rds-text-on-accent` | `text-on-accent`  | `#05101E` | Text on cyan.                                 |
| `--rds-link`           | `text-link`       | `#6BD3F5` | Inline links.                                 |
| `--rds-link-hover`     | `text-link-hover` | `#A5E6FA` | Link hover.                                   |
| `--rds-focus`          | `outline-focus`   | cyan      | 3 px focus outline, 3 px offset.              |

### Status, data and screens

| Token                                          | Tailwind                                  | Use                                                     |
| ---------------------------------------------- | ----------------------------------------- | ------------------------------------------------------- |
| `--rds-success` `#5FD39A`                      | `success`                                 | Live status, sent messages, paid states.                |
| `--rds-warning` `#F0B95A`                      | `warning`                                 | In-development marker, low stock.                       |
| `--rds-danger` `#FF9188`                       | `danger`                                  | Field errors, failed sends.                             |
| `--rds-archived` `#8D97AB`                     | `archived`                                | Archived status.                                        |
| `--rds-lilac` `#D99AE8`, `--rds-text-on-lilac` | `lilac`, `on-lilac`                       | The "Fictional data" tag on demo screens.               |
| `--rds-blue-screen`, `--rds-blue-screen-soft`  | `screen-blue`, `screen-blue-soft`         | Fills inside drawings of built screens.                 |
| `--rds-screen-*`, `--rds-wire-*`               | `screen-*`, `wire-*`                      | Window, sidebar and wireframe shades in those drawings. |
| `--rds-pattern-1`, `-2`, `-pulse`              | `pattern-1`, `pattern-2`, `pattern-pulse` | The 45 degree triangle pattern. Decorative only.        |

Measured contrast for every text pair is in the brand guidelines' "Colour usage" table.

## Type

| Token                 | Tailwind        | Value                      |
| --------------------- | --------------- | -------------------------- |
| `--rds-font-sans`     | `font-sans`     | Instrument Sans Variable   |
| `--rds-font-wordmark` | `font-wordmark` | Nunito Sans Variable (300) |
| `--rds-font-mono`     | `font-mono`     | System monospace           |

| Size token           | Tailwind       | Desktop / phone | Line height | Use                   |
| -------------------- | -------------- | --------------- | ----------- | --------------------- |
| `--rds-text-display` | `text-display` | 86 / 43 px      | 1.02        | Home headline.        |
| `--rds-text-page`    | `text-page`    | 64 / 38 px      | 1.05        | Page headline.        |
| `--rds-text-section` | `text-section` | 58 / 31 px      | 1.1         | Section headline.     |
| `--rds-text-item`    | `text-item`    | 30 / 25 px      | 1.15        | Item headline.        |
| `--rds-text-lead`    | `text-lead`    | 20 px           | 1.5         | Lead paragraph.       |
| `--rds-text-body`    | `text-body`    | 17 px           | 1.6         | Body text.            |
| `--rds-text-small`   | `text-small`   | 15 px           | 1.5         | Captions, legal line. |

Headlines use weight 600 and negative tracking (`tracking-display`, `-page`, `-section`,
`-item`). The wordmark uses `tracking-wordmark` (0.22em).

## Shape, layout and motion

| Token                                  | Tailwind                          | Value                  |
| -------------------------------------- | --------------------------------- | ---------------------- |
| `--rds-frame`                          | `max-w-frame`                     | 1200 px content column |
| `--rds-gutter`                         | by variable                       | 40 px inside the frame |
| `--rds-radius-sm` / `md` / `lg` / `xl` | `rounded-sm` / `md` / `lg` / `xl` | 4 / 10 / 14 / 18 px    |
| `--rds-duration-fast` / `base`         | by variable                       | 120 / 300 ms           |
| `--rds-ease-out`                       | `ease-out`                        | standard deceleration  |

## Changing tokens

A token change is a brand or design-system decision. Update `tokens.css`, `tailwind.css` and
this page together, check contrast for any colour that carries text, and note the reason in the
commit. Brand values change only when the brand guide changes. Use the
`design-system-management` skill.

## Application-specific tokens

An app may add tokens in its own stylesheet under its own prefix (for example `--pos-*` in Takar
POS). It must not redefine `--rds-*` variables, and every colour it adds is built from `--rds-*`
values.
