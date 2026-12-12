# Brand guidelines

Source: the brand guide "rydeson 2.0" (Adobe Illustrator PDF, five pages) supplied by the owner,
kept unmodified at `temp/rydeson 2.0.pdf`. Everything in "Confirmed" below is read directly from
that file. "Derived" items are RYDESON engineering decisions built on top of it.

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
- Preferred background: navy. Also allowed: white or a very light neutral. Never on
  photographs, gradients, or mid-tone colours where the fold loses contrast.
- On the web, the wordmark beside the mark is set as live text in Nunito Sans (light weight,
  wide tracking, lowercase) so it stays sharp and accessible. This follows the guide's wordmark
  but is not the original outline; replace it with the vector wordmark once available.

### Colour usage

Interface neutrals, hover shades and status colours extend the palette and are defined in
[../design-system/tokens.md](../design-system/tokens.md). Contrast pairs that pass WCAG AA for
body text:

- Navy on white (18.4:1), white on navy.
- Blue on white (5.8:1), white on blue. Purple on white (7.5:1).
- Cyan on navy (9.2:1). Cyan on white fails (2.0:1) — never use cyan for text or thin lines on
  light surfaces.
- Blue on navy is 3.2:1 — acceptable for large text and UI boundaries only, not body text.

### Gradient

The cyan → blue → purple gradient belongs to the logo. In interfaces it may appear as a single
thin accent rule per view, and nowhere else.
