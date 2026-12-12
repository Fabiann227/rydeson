# Design reference — Etalase (direction B)

Two artboards exported from the design canvas "RYDESON — Pilihan arah desain". The owner chose
direction **B, "Etalase"** for Takar POS on 2026-12-03, together with Etalase for the company
website's landing page and **E, "Panggung"** for the portfolio catalog.

| File               | Screen                             |
| ------------------ | ---------------------------------- |
| `Kasir-B.dc.html`  | The counter shell's sale screen    |
| `Dasbor-B.dc.html` | The office shell's owner dashboard |

**These are mock-ups, not shipped code.** They are single files with inline styles, literal
colour values, a canvas templating syntax (`sc-for`, `sc-if`, `{{ }}`) that exists nowhere in
this repository, and `/_blob/...` image URLs that resolve only inside the canvas. Read them for
layout, spacing, type scale, radii, shadows and density. Everything built from them uses the
`--pos-*` tokens and the RYDESON brand tokens; no value is copied as a raw hex.

The equivalent reference for the website lives in `apps/website/docs/design-reference/`.
