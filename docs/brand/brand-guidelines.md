# Brand guidelines

Source: the brand guide "rydeson 2.0" (Adobe Illustrator PDF, five pages) supplied by the owner,
kept unmodified at `temp/rydeson 2.0.pdf`. Everything in "Confirmed" below is read directly from
that file. "Derived" items are RYDESON engineering decisions built on top of it.

> **Foundation revision, 2026-12-25 (owner's decision).** The owner replaced the interface
> foundation with the one in the Claude Design canvas "RYDESON website redesign": dark grounds,
> cyan as the single action colour, and Instrument Sans for interface text. The logo, the five
> brand colours and the Nunito Sans wordmark are unchanged. The section "Interface foundation"
> below records what changed; where it differs from an older rule in this file, it wins.

## Confirmed

### Colour palette (guide, page 2)

| Name   | Hex       | Role                                                    |
| ------ | --------- | ------------------------------------------------------- |
| Navy   | `#0B1424` | Primary dark surface. The logo's home background.       |
| Blue   | `#4164AD` | Mid tone of the logo gradient.                          |
| Purple | `#803392` | End of the logo gradient.                               |
| Cyan   | `#40C5EE` | Start of the logo gradient; the brightest brand colour. |
| White  | `#FFFFFF` | Light surface and reversed type.                        |

### Typeface

Nunito Sans (embedded in the guide; used for all its text). The wordmark is lowercase "rydeson"
in a light weight with wide letter-spacing, a thin rule beneath, and "AGENCY" in small, widely
spaced capitals.

Since 2026-12-25 Nunito Sans is kept for the wordmark only; interface text uses Instrument Sans
(see "Interface foundation").

### Logo

A folded-ribbon letter R: two rounded bands joined by a diagonal fold, coloured with a gradient
from cyan through blue to purple, with a brushed-metal highlight at the fold.

Meaning stated in the guide (page 3):

- **The initial R** — Rydeson's identity.
- **The fold** — flexibility and adaptability.
- **Precision** — detail and quality.
- **The glossy colour** — modern, with a strong impression.

Variations (page 2): mark alone; horizontal lockup (mark left, wordmark right); vertical lockup
(mark above wordmark). The wordmark is silver on navy and grey on white.

Applications (page 4): profile picture, application icon, profile logo — the mark on a navy
rounded square.

## Asset inventory

| File                                                         | What it is                                                                    |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `temp/rydeson 2.0.pdf`                                       | The original brand guide.                                                     |
| `temp/feeds *.png`                                           | Four Instagram posts (4500 × 5625). Reference for tone only — see note below. |
| `docs/brand/assets/rydeson-mark.png`                         | The mark, transparent background, 1454 × 2043, extracted from the guide.      |
| `docs/brand/assets/rydeson-lockup-navy.png`                  | Horizontal lockup on navy, 2860 × 1360, rendered from guide page 1.           |
| `apps/website/src/assets/brand/rydeson-mark.png`             | 512 px square mark for the website.                                           |
| `apps/website/public/favicon.png`, `public/brand/icon-*.png` | Favicon and app icons.                                                        |

**Known gap.** The guide contains the logo only as layered raster images; no vector file was
supplied. The transparent mark was recovered by rendering it on the guide's navy and white
pages and solving for transparency, so it is faithful to the artwork but limited to about
1450 px wide. Ask the designer for the original `.ai` or `.svg` before producing print or
large-format material.

**About the Instagram posts.** They use lime green, hot pink and gold, which are not in the
palette, and they advertise social media services that RYDESON no longer offers. They are not a
source for colour or copy.

## Derived rules

### Logo usage

- Use the supplied artwork only. Do not redraw, recolour, outline, stretch, rotate, or add
  shadows or glows.
- Clear space on every side: at least half the width of the mark.
- Minimum size: 24 px tall for the mark on screen.
- Preferred background: navy or the interface grounds (`#070C17`, `#0A1120`, `#0C1424`). Also
  allowed: white or a very light neutral. Never on photographs, gradients, or mid-tone colours
  where the fold loses contrast.
- On the web, the wordmark beside the mark is set as live text in Nunito Sans, weight 300,
  0.22em tracking, lowercase, so it stays sharp and accessible. This follows the guide's wordmark
  but is not the original outline; replace it with the vector wordmark once available.
- Interface sizes (mark height / wordmark size): header 34 / 20 px, phone header 30 / 18 px,
  footer 44 / 24 px.

### Colour usage

Interface grounds, lines, text shades and status colours extend the palette and are defined in
[../design-system/tokens.md](../design-system/tokens.md). Measured contrast (WCAG 2.x) of the
pairs the interface uses:

| Pair                                                           | Ratio            | Use                                                     |
| -------------------------------------------------------------- | ---------------- | ------------------------------------------------------- |
| Text `#F1F5FC` on ground `#070C17` / panel `#0C1424`           | 17.9 / 16.8      | Body text, headlines                                    |
| Muted `#9AA8C1` on ground / panel / raised `#111C31`           | 8.1 / 7.7 / 7.1  | Leads, descriptions                                     |
| Quiet `#A9B5CB` on footer `#0A1120`                            | 9.1              | Footer description                                      |
| Cyan `#40C5EE` on ground                                       | 9.7              | Current-page bar, status dot, accents                   |
| `#05101E` on cyan / on cyan hover `#7DD8F4`                    | 9.5 / 11.8       | Text on the primary button                              |
| Link `#6BD3F5` on ground / panel                               | 11.4 / 10.7      | Inline links                                            |
| Error `#FF9188`, success `#5FD39A`, warning `#F0B95A` on panel | 8.5 / 9.9 / 10.3 | Status text                                             |
| Archived `#8D97AB` on panel                                    | 6.3              | Archived status                                         |
| Lilac `#D99AE8` on panel; `#1B0A22` on lilac                   | 8.5 / 8.7        | Fictional-data marker                                   |
| Control line `#5B6C8E` on panel                                | 3.5              | Field borders (non-text, ≥ 3:1)                         |
| Blue `#4164AD` on ground                                       | 3.4              | Inside example screens and the pattern only, never text |

Lines `#1D2A44` and `#33456A` are dividers; they carry no meaning on their own. On white, cyan
still fails for text (2.0:1), so printed and light surfaces keep navy text.

### Gradient

The cyan → blue → purple gradient belongs to the logo. In interfaces it may appear as a single
thin accent rule per view, and nowhere else.

## Interface foundation (2026-12-25)

Source: the Claude Design canvas "RYDESON website redesign", pages "foundation" (style tile,
focus states) and "chrome" (header, footer, menus). Tokens are in `packages/design-tokens/`.

| Area            | Rule                                                                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Grounds         | Page `#070C17`; footer and deep bands `#0A1120`; panels `#0C1424`; raised `#111C31`; hover `#142138`. `color-scheme: dark`.                                                                      |
| Lines           | `#1D2A44` hairlines; `#33456A` strong (secondary button, menu edge); `#5B6C8E` form controls.                                                                                                    |
| Text            | `#F1F5FC` text, `#9AA8C1` muted, `#A9B5CB` footer description.                                                                                                                                   |
| Action          | Cyan `#40C5EE` is the only action colour: primary buttons, the current-page bar, the focus ring. Links `#6BD3F5`.                                                                                |
| Example screens | Built-work screens and drawings use blue `#4164AD` and the screen shades in the tokens.                                                                                                          |
| Fictional data  | Lilac `#D99AE8` marks a "Fictional data" tag on any screen that shows demo content.                                                                                                              |
| Type            | Instrument Sans 400 to 700 for all interface text; the wordmark stays Nunito Sans 300. Scale: 86 / 64 / 58 / 30 px headlines (43 / 38 / 31 / 25 on phones), 20 px lead, 17 px body, 15 px small. |
| Shape           | Buttons 48 px high with 10 px corners; panels 14 px; large frames 18 px.                                                                                                                         |
| Frame           | Content sits in a 1200 px column between 1px `#1D2A44` side edges; sections open with a hairline.                                                                                                |
| Pattern         | Right triangles at the 45 degree angle of the logo's fold, in `#111E37` and `#15253F`, a few pulsing in `#1F4D86`, fading out. Decorative only.                                                  |
| Focus           | 3 px solid cyan outline, 3 px offset, on every interactive element.                                                                                                                              |
| Motion          | Every loop stops under reduced motion and under the footer's "Pause animation" control.                                                                                                          |

The gradient rule above is unchanged: the cyan → blue → purple gradient stays on the logo.
