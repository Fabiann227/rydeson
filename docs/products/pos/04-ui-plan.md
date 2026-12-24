# Takar POS — UI plan

> **Revision 2.3, 2026-12-25 — the dark foundation replaces Etalase.** RYDESON's new dark
> foundation (`packages/design-tokens/tokens.css` and `tailwind.css`, 2026-12-25), the one the
> company website now uses, replaces the Etalase direction of revision 2.1 in Takar POS.
> `apps/pos` 0.5.0 builds it. Like 2.1, revision 2.3 changes **no** route, requirement, state
> list, wording or query: only how the screens look. §5.0 states the direction, its token layer
> and its contrast figures. Where §5 to §8, §10.4 and §11 describe Etalase — the paper ground,
> white objects under shadows, the navy pill, the navy slab, round photographs, the pressed
> edge on Pay, Nunito Sans, heavy 800/900 titles, radii of 14/18/22/24/30 px — read them as
> superseded by §5.0. The two shells, the board and the tray, the density targets (§7), the
> one-colour-per-job rule (§8) and every screen specification in §13 still stand.
>
> **Revision 2.2, 2026-12-24 — the product page.** `/` stops redirecting and becomes a public
> page that presents Takar POS before the demo, for its move to `pos.rydeson.tech`. Revision 2.2
> adds one row to §4 and one screen, §13.30. No other route, requirement, state list or wording
> changes; `apps/pos` 0.4.0 builds it.
>
> **Revision 2.1, 2026-12-11 — the Etalase restyle.** The owner chose the design direction
> **Etalase (B)** for Takar POS on 2026-12-03, from the artboards now kept in
> `apps/pos/docs/design-reference/`. Revision 2.1 rewrites §5 to §8, §10.4 and §11 to describe
> that direction, and marks the four revision-1 clauses it overturns in the table in §1. It
> changes **no** route, requirement, state list, wording or query: only how the built screens
> look. Everything in revision 2 that is not restated here still stands. What the restyle
> measured, and the three figures it moved, are in §22.
>
> **Revision 2, 2026-11-26.** Replaces revision 1 (2026-11-25, same path, in git history), which
> planned a single-shop demo with a cashier and an owner. Revision 2 follows PRD revision 2 and
> architecture revision 2: one business, a central store and four branches, an owner with 16
> menus and branch staff with 6, four simulated integrations, product photography, and the
> owner's instruction that the interface was "masih polos banget" — far too plain.

|                 |                                                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status          | Draft — awaiting checkpoint B                                                                                                                       |
| Date            | 2026-11-26                                                                                                                                          |
| PRD             | [02-prd.md](02-prd.md) — revision 2, including "Owner decisions — 2026-11-26"                                                                       |
| Architecture    | [03-architecture.md](03-architecture.md) — revision 2; §7.3 page list, §8.5 permission matrix, §10.4 simulated integrations                         |
| QA on rev 1     | [06-qa-report.md](06-qa-report.md) — design findings 3, 4, 5, 6 and open items 1, 3, 4, 6 are closed here (§17)                                     |
| Built today     | `apps/pos` 0.1.0 (revision 1), `https://pos.76-13-22-7.sslip.io`                                                                                    |
| Downstream      | frontend-engineer (implementation), qa-engineer (the direction and state lists are what the built interface is judged against)                      |
| Scope of design | Everything in architecture §7.3: 46 routes — 1 redirect, 1 sign-in, 8 staff, 34 owner, 2 system — plus the error boundary. 29 screen specifications |

**Nothing in this plan has been rendered.** Contrast ratios are computed by hand from the values
in `packages/design-tokens/tokens.css` and from the five values proposed in §6.3, by the WCAG
formula; the method and the figures are in §6.4 and reproduce the four ratios published in
`docs/brand/brand-guidelines.md`. Image file sizes were **not** measured (no shell in this
session); §10 states the budget the engineer must measure against. Raw colour values appear in
exactly one place in this document, the proposed-token table in §6.3; everywhere else a token
is named.

All Indonesian copy below is final text for the message catalogue (NFR-9); `{…}` marks a runtime
value. Every string needs an `en` entry; English wording is the engineer's to draft from these,
except where an English string is given.

---

## 1. What changes from revision 1, and the licence for it

Revision 1's direction — "a counter tool built like a ruled ledger… no cards, no icons, no
shadows, hairlines only, no product pictures" — was right for a one-shop demo with 13 pages. It
does not survive three facts: the owner asked for product photography and for the design to suit
it; 16 owner menus will not fit the app bar; and the staff's 6 menus are now used one-handed on
a phone at a counter while the owner reads a 34-page back office.

**The licence.** `.claude/rules/design-system.md` ("Using tokens"): a portfolio app may define
its own product accent and density in its own stylesheet, and may depart from RYDESON neutrals
when the app's spec sets a distinct identity — "for example, a demo for a fictional client
brand". PRD §10 does exactly that: the demo business is **Kopi Sudut Pagi (Demo)**, a fictional
coffee shop in Bandung. Takar POS therefore gets a product identity of its own, under the
app's `--pos-` prefix, in `apps/pos/src/app/globals.css`. No `--rds-*` token is redefined, no
brand colour is substituted, and the typeface, the spacing scale, the radii and the text
neutrals stay RYDESON's.

| Revision 1 clause                                                                                                                                | Revision 2                                                                                                                                                                   | Why it changed, or why it stands                                                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| "No product pictures"                                                                                                                            | **Dropped.** 30 photographs; 6 products and every visitor-created product use a designed no-photograph tile                                                                  | The owner asked. It also serves the primary journey: a first-time visitor recognises "Es Kopi Susu" faster from a picture than from a word, and the demo exists to be tried by first-time visitors. Cost: fewer tiles per screen, and bytes. Both priced in §10 |
| "No cards"                                                                                                                                       | **Stands.** A photograph sits inside a ruled cell that shares its hairlines with its neighbours — no shadow, no radius, no gap. The board is a contact sheet                 | A card is a self-contained object with its own action and mixed content. A menu tile is one of 34 comparable things chosen by recognition, so it is a ruled cell with a picture in it                                                                           |
| "Hairlines only; white surfaces"                                                                                                                 | **Narrowed.** One warm ground is added behind the counter-side screens; the sheets on it stay white                                                                          | A photograph on pure white reads as a catalogue export, and the slip loses its edge as a separate sheet. Figure and ground do structurally what the owner asked for, without decoration                                                                         |
| "No icons"                                                                                                                                       | **Stands. No icon library, no icons at all.** The staff tab bar is four words plus "Lainnya"; the owner's index is sixteen words                                             | The remaining glyphs are still only `−`, `+`, `×`, `⌫`, each the label of its own action. An icon set would cost a dependency, 22 drawing decisions and the generic look the owner is complaining about; short Indonesian labels fit the targets (§11)          |
| "No shadows, no gradient, no modal"                                                                                                              | **Stands**, including on the sale path                                                                                                                                       | Nothing in revision 2 needs them                                                                                                                                                                                                                                |
| "No sidebar at any width"                                                                                                                        | **Dropped for the owner only.** A plain index rail from 1024 px                                                                                                              | 16 destinations in 6 groups cannot sit in a top bar, and a disclosure for every navigation step would tax the owner's most common move. The staff shell still has no sidebar at any width                                                                       |
| "The navy block, at most one per screen"                                                                                                         | **Stands**, with the rule tightened: a block appears only on a screen whose question is "how much?" — five office-room screens (§8); on Kasir the tray's total does that job | It is the signature. Putting it on every page would retire it                                                                                                                                                                                                   |
| "Nothing moves except a 120 ms tap flash"                                                                                                        | **Stands.** No photograph zooms, lifts, fades in or reveals on scroll                                                                                                        | The obvious temptation once pictures arrive. Named here so it can be checked                                                                                                                                                                                    |
| Six type sizes, hairline tables, tabular figures, formatting rules, inline confirmation instead of dialogs, `aria-disabled` with a stated reason | **All stand** and are restated in §7, §9, §14, §15                                                                                                                           | They were the parts QA found held up                                                                                                                                                                                                                            |

**Four of those rows were overturned by revision 2.1**, when the owner chose Etalase: "No
cards" (the board is now tiles and the order a tray — both objects with their own radius and
shadow), "Hairlines only; white surfaces" (one cool ground under both rooms; hairlines survive
only inside an object, to separate the rows of one list), "No shadows" (the two-part lift is
how Etalase separates surfaces at all) and "Nothing moves except a 120 ms tap flash" (a tile
scales 4% while pressed and the Pay button travels onto its edge; both stop under
`prefers-reduced-motion`). The rest of the table still holds — no icon set arrived, no modal
is on the sale path, the navy slab is still at most one per screen, and the staff shell still
has no sidebar.

## 2. Users and context of use

| Role                                   | Where                                                                           | Device and input                                           | Frequency, duration                                 | Pressure, cost of a mistake                                                                | Consequence for the interface                                                                                                                                                                                                                                          |
| -------------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Visitor** (real person, no role yet) | Anywhere; arrives from rydeson.tech or a link; judging RYDESON                  | Own phone first, laptop second; ordinary mobile data       | Once, a few minutes, unaided                        | Leaves at the first confusion. Nothing to lose but RYDESON's credibility                   | Sign-in is one tap per account with one line on what to try; the staff account lands on Kasir, the owner on the dashboard; no tour, no dialog; after the first sale one line points at the owner's side                                                                |
| **Staff (karyawan)**, fictional        | Standing at one branch's counter, queue waiting, often low light, one hand free | Phone first, tablet second; touch; occasionally a keyboard | One sale after another, ~20 s each, the whole shift | A wrong total or wrong change costs money and an awkward conversation in front of a queue  | Counter shell: 48 px targets everywhere, the branch named in the `h1` of every page, no page scroll of the total, no confirmation dialog on the happy path, every tap answered under 100 ms, the primary action always in the lower half                               |
| **Owner (pemilik)**, fictional         | Away from the branches — desk or sofa; four branches to hold in mind            | Laptop first (mouse, keyboard), phone second               | Once or twice a day, several minutes, unhurried     | A void, a confirmed deposit, a distribution and an HPP change are permanent ledger entries | Office shell: a stable index of all 16 menus, figures on hairlines at the top of every page, tables wherever things are compared, the branch scope always visible and always in the URL, every irreversible action one inline confirmation that states the consequence |
| **Reviewer** (a visitor who checks)    | At a laptop, with the PRD open                                                  | Laptop                                                     | Once, 10–20 minutes                                 | Finds a figure that does not reproduce, or a cost figure in a staff response               | Every figure shown beside the arithmetic that produced it (deposit, margin, variance, running balance); the simulation stated where the simulated control is, not as a banner on every page                                                                            |

## 3. Primary journey, and the second journey

### Primary — staff completes a three-item cash sale at their branch (flow 1)

Budget: **6 taps, under 20 seconds, no page change, no dialog.** FR-4 allows 8 actions. Photographs
may not add a tap; they do not.

| #   | Action                                                       | Taps | What the screen shows                                                                                                                                                                                                                  |
| --- | ------------------------------------------------------------ | ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | From `/masuk`, taps "Masuk sebagai Staf — Cabang Sudut Dago" | —    | Kasir. The band naming the shop; `h1` "Kasir — Cabang Sudut Dago"; the tall white search pill; the category rail with "Semua" on a navy pill; the board of white tiles; the empty order tray with `Total Rp 0` and "Bayar" unavailable |
| 1   | Taps the "Es Kopi Susu" tile                                 | 1    | The tile scales to 96% while pressed, then carries a 3 px navy ring for 120 ms; a blue ring and a `×1` badge stay while it is in the order; a line appears on the slip; the block total updates; polite announcement                   |
| 2   | Taps "Croissant Mentega"                                     | 1    | Same. The tile also reads "Sisa 3"                                                                                                                                                                                                     |
| 3   | Taps "Es Teh Manis"                                          | 1    | Same. "Bayar" has been available since the first line                                                                                                                                                                                  |
| 4   | Taps "Bayar"                                                 | 1    | The left pane becomes the payment panel, "Tunai" preselected, quick amounts and keypad. The slip stays in place, read-only. The block keeps `TOTAL`; its button now reads "Selesaikan penjualan", unavailable until covered            |
| 5   | Taps a quick amount, "Rp 50.000"                             | 1    | "Uang diterima Rp 50.000", "Kembalian Rp 6.000"; the step button becomes available                                                                                                                                                     |
| 6   | Taps "Selesaikan penjualan" (same place as #4)               | 1    | "Menyimpan…"; on success the slip becomes the receipt, the block switches to `KEMBALIAN Rp 6.000` with the button "Transaksi baru", the left pane returns to the board under a one-line confirmation                                   |
| 7   | Taps the next customer's first tile                          | 0    | From 768 px the receipt is replaced by a new slip holding that product. On a phone: "Transaksi baru" (1 tap)                                                                                                                           |

QRIS variant: steps 1–4, then "QRIS (simulasi)" (1), then "Tandai lunas (simulasi)" (1) — also 6
taps. Promo variant: step 4 becomes "Pakai promo" → the promo row → "Terapkan promo" (3 taps) and
then payment, so 8 taps, still inside FR-4's limit.

Keyboard: `F2`, type part of a name, `Enter` × 3, `F9`, type the amount, `Enter`. No pointer.

### Second journey — the owner finds that sale inside four branches (flow 6)

The demo is judged on this too (PRD §3 objective). Budget: **2 page loads, no filter typing.**

1. "Ganti peran" → `/masuk` → "Masuk sebagai Pemilik". Lands on `/dasbor`.
2. The dashboard's all-branch block shows today's net sales including that sale; the per-branch
   table row for Cabang Sudut Dago shows it in net sales, count, average, gross profit and
   margin; "Perlu tindakan" lists what is waiting.
3. One tap on that branch row opens `/laporan?cabang={id}&rentang=hari-ini`, where the same
   figure is decomposed into cost of goods, gross profit, margin and net result.

The hint that makes step 1 happen is one line on Kasir's completion row: "Demo: lihat penjualan
ini dari sisi pemilik — Ganti peran."

## 4. Product classification (sets the density in §7)

| Area                                                                                                                                                                                              | Class                    | Consequence                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| Kasir                                                                                                                                                                                             | Operational, touch-first | One fixed screen from 768 px, 48 px controls, weight-and-position hierarchy, nothing below the fold               |
| The five other staff screens                                                                                                                                                                      | Operational, phone-first | Short forms and short lists, 48 px controls, the primary action in the lower half                                 |
| Transaksi, Produk, Bahan, Monitor Stok, Distribusi, Setoran Kas, Kelola Pengeluaran, Kelola Staff, Kelola Cabang, Promo, Catatan, Absensi Karyawan, Log Aktivitas, Pesan, Pengaturan, Kelola Data | Operational, desk-first  | Compact tables, visible labels, master–detail in a pane from 1024 px, 44 px controls                              |
| Dasbor, Laporan, Petty Cash                                                                                                                                                                       | Analytical               | Figures are the display type; tabular numerals; every bar series has its table; text quieter than data            |
| Masuk                                                                                                                                                                                             | Entry                    | Short, left-aligned, one action per account; not a marketing page                                                 |
| Product page `/` (§13.30)                                                                                                                                                                         | Presentation             | Reading width, real screens as the imagery, one interactive moment; the page that explains, not one that operates |

## 5. Visual direction

### 5.0 The dark foundation (revision 2.3, 2026-12-25)

> **Takar POS is a working tool lit from the inside.** Both rooms stand on the near-black
> ground of the RYDESON foundation. Everything that holds content — a tile, a card, a sheet,
> the order tray, a bar — is a panel one step lighter, separated from the ground by a 1 px
> hairline rather than a shadow, with 10 px corners on a control and 14 px on a panel. **Cyan
> is the one action colour**: the Pay button, the selected chip and segment, the 3 px bar under
> the current destination or beside the current menu item, the count badge on a tile that is in
> the order, and the 3 px focus outline with a 3 px offset that every focusable element shows.
> Links are a lighter cyan and underlined. **Lilac is for everything simulated** and nothing
> else. All interface text is Instrument Sans at 400 to 700, amounts in tabular figures;
> nothing is set in capitals by the stylesheet. The counter room draws each product as a tile
> with its photograph edge to edge across the top (16:10), the name and price below; the order
> tray is a panel with a dashed hairline above a large total. The office room keeps the index
> card at the left and the page's work on one panel; the one amount to say out loud sits on a
> raised panel. Print is black on white whatever the screen theme. It has **no** gradients, **no**
> shadows except under an open menu, **no** light surface anywhere on screen, and **no** modal on
> the sale path.

The direction comes from the foundation's own drawings of the product (the MiniCashier
artboards and the Takar page of the company site); those artboards draw the cashier in light
colours inside the dark site, and 0.5.0 follows the foundation's dark surfaces instead, so the
application and the site read as one system. The public page at `/` follows the site's product
page: a sticky panel header, a triangle pattern behind the hero on tablet and wider (none on a
phone), hairline-separated bands, screenshots in frames with a title bar and a lilac marker,
and a closing band.

**Token layer.** Every `--pos-*` token aliases an `--rds-*` value; the only raw value left in the
stylesheet is `--pos-print-ink` (black, print only). The two no-photograph SVG files repeat
`--rds-panel-raised` and `--rds-wire-line` literally, because an image file cannot read a custom
property (§10.4).

| Token                                                            | Value                                                    | Job                                                                          |
| ---------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `--pos-ground`                                                   | `--rds-ground`                                           | The ground of both rooms                                                     |
| `--pos-surface` · `-raised` · `-hover` · `-sunk`                 | `panel` · `panel-raised` · `panel-hover` · `ground-deep` | A panel; a panel inside a panel or an open menu; hover; disabled or sold out |
| `--pos-edge` · `--pos-edge-strong`                               | 1 px ring in `line` · `line-strong`                      | A panel's hairline; an open menu's edge                                      |
| `--pos-shade`                                                    | ground colour at 72 %                                    | Under an open menu only                                                      |
| `--pos-radius-control` · `-group` · `-tile` · `-card` · `-sheet` | `radius-md` (10 px) · `radius-lg` (14 px) for the rest   | Controls; every panel                                                        |
| `--pos-block-surface` · `-text` · `-label` · `-chip`             | `panel-raised` · `text` · `text-muted` · `panel`         | The figure block                                                             |
| `--pos-sim`                                                      | `--rds-lilac`                                            | Everything simulated                                                         |
| `--pos-control-border`                                           | `--rds-line-control`                                     | Every control boundary: fields, outline buttons, keypad keys                 |
| `--pos-tap`                                                      | `--rds-panel-hover`                                      | Tap feedback, row hover, the selected row                                    |
| `--pos-stock-low` · `--pos-stock-out`                            | `warning` · `danger`                                     | Stock words                                                                  |
| `--pos-bar` · `-today` · `-track`                                | `blue-screen` · `accent` · `ground`                      | Day bars                                                                     |
| `--pos-bar-cost` · `--pos-bar-profit`                            | `blue-screen` · `link`                                   | The two-part cost-and-profit bar                                             |
| `--pos-photo-frame`                                              | `--rds-panel-raised`                                     | Behind a photograph; the no-photograph tile                                  |
| `--pos-target` · `--pos-target-office`                           | 3 rem · 2.75 rem                                         | Unchanged from revision 2                                                    |
| `--pos-print-ink`                                                | `#000000` (raw)                                          | Receipt ink in print                                                         |

**Contrast (computed, WCAG formula of §6.4, from the token values).**

| Foreground                       | Ground | Panel  | Raised panel | Need | Used for                                                        |
| -------------------------------- | ------ | ------ | ------------ | ---- | --------------------------------------------------------------- |
| `text`                           | 17.88  | 16.83  | 15.56        | 4.5  | Body, headings, figures (14.72 on hover)                        |
| `text-muted`                     | 8.14   | 7.66   | 7.09         | 4.5  | Secondary text, labels (6.70 on hover)                          |
| `link`                           | 11.42  | 10.74  | 9.93         | 4.5  | Links                                                           |
| `lilac`                          | 9.07   | 8.53   | 7.89         | 4.5  | Simulation wording                                              |
| `success` · `warning` · `danger` | ≥ 8.99 | ≥ 8.46 | ≥ 7.82       | 4.5  | Status words                                                    |
| `line-control`                   | 3.71   | 3.49   | 3.22         | 3    | Control boundaries                                              |
| `accent` (cyan)                  | 9.72   | 9.15   | 8.46         | 3    | Focus outline, current-item bar, selected ring                  |
| `line`                           | 1.37   | 1.29   | —            | —    | Decorative hairline only, never a boundary that carries meaning |

`text-on-accent` on cyan is 9.50 (11.83 on the hover cyan); on the danger button 8.79. In the
cost-and-profit bar the two parts are 3.36 apart, and every figure is also a table cell.

> **Takar POS is a shop window you are invited to use.** Both rooms stand on the same cool
> paper ground, and everything you can touch is a white object lying on it under a soft
> two-part lift — a 1 px contact shadow and a wide, slow drop — with generously rounded
> corners: 14 px on a control, 22 px on a tile, 30 px on the order tray and the navy block.
> **The counter room** — sign-in, Kasir and the six other staff screens — puts the menu on
> the ground as a board of white tiles, each carrying a **round photograph** under its own
> drop shadow, and gives the order its own heavy white tray at the right: the deepest shadow
> on the screen, a dashed rule above a total set large and tabular, and one blue **Pay**
> button that sits on a solid bottom edge and travels down onto it when pressed. **The office
> room** — the owner's sixteen menus — puts the index on a floating white card down the left
> and the page's work on one white sheet, with the one amount to say out loud on a navy slab.
> Whatever is current anywhere — a rail item, a destination, a segment, a branch scope — is a
> **navy pill with a soft navy shadow**. Both rooms share Nunito Sans with heavy, tightly
> tracked titles, amounts in tabular figures heavier than the words beside them, and one
> colour per job: navy for the amount and for what is current, blue for what can be acted on,
> purple for everything simulated. It deliberately has **no** gradients, **no** icon set,
> **no** hero image on the sign-in page, **no** photograph that enlarges, fades in or lifts on
> hover, **no** hairline as the main way of separating two surfaces, and **no** modal anywhere
> on the sale path.

Tests on the statement. Could it describe another product in the portfolio? The website's
landing page is the other Etalase surface, and it is a scrolling argument built from navy slabs
and a tablet frame; this is a working tool at a counter, dense, bottom-anchored and
photograph-led. Could a finished screen violate the statement? Yes, and visibly: a square
product photograph, a hairline used where an object should be, a second navy slab on one
screen, cyan text on white, a flat primary button with no edge, or purple used for anything
other than "simulated" each break a named clause.

**Where this direction comes from.** The owner chose **Etalase (direction B)** for Takar POS on
2026-12-03, from three options drawn on the design canvas, together with Etalase for the
company website's landing page and Panggung for the portfolio catalog. The two artboards are in
`apps/pos/docs/design-reference/` — `Kasir-B.dc.html` (the counter shell's sale screen) and
`Dasbor-B.dc.html` (the office shell's owner dashboard). They are mock-ups with literal colour
values and a canvas templating syntax; they are read for layout, spacing, type scale, radii,
shadows and density only. The boards draw two screens; §11 to §13 extend the same vocabulary to
the other forty-seven.

## 6. Identity

What distinguishes Takar POS, in order of weight — layout archetype first, colour last.

1. **Two shells, chosen by the place rather than the role.** The counter shell (the band, the
   board of tiles, the order tray) and the office shell (the floating index card, the sheet,
   the figure band). The owner who opens Kasir from a branch row on the dashboard enters the
   **counter** shell, with a notice that they are selling as the owner. The shell follows the
   task.
2. **The board and the tray.** The menu is a board of white tiles with round photographs
   floating on the ground; the order is a single heavy white card with a 30 px radius, the
   deepest shadow on the screen, and the completing action sitting on a solid edge at its
   foot. Nothing else in the portfolio looks like it.
3. **The navy block.** The one amount to say out loud, on a 30 px navy slab under its own
   deeper shadow: the headline figure on the five office-room screens whose question is "how
   much?". On Kasir the same job is done by the tray's total, set in navy at 40 px over a
   dashed rule — the board draws it that way, and a navy slab inside the tray would make the
   tray a frame rather than an object.
4. **The navy pill.** One mark for "this is the current one", everywhere: the rail item, the
   counter destination, the segment, the branch scope, the category. It carries a soft navy
   shadow, so the current item reads as lifted rather than merely tinted.
5. **Density.** 48 px in the counter room, 44 px in the office room, stated as tokens in §7.
6. **Colour.** One job each (§8). Cyan appears only as the focus ring on the navy block, which
   is the only dark surface in the product.

Kept from RYDESON: Nunito Sans; the navy-tinted text neutrals (`ink`, `ink-muted`,
`ink-subtle`), `line`, `surface`, `surface-muted`, `accent`; the 4 px spacing scale; `navy`,
`blue`, `cyan`, `purple` in their brand-guide roles; the mark in the band. Not used: the brand
gradient, and the 2/4/8 px radii except on the small status tag — Etalase's corners are its
own, declared as `--pos-radius-*` in §6.3.

### 6.1 Token scope decision

`design-system-management` step 1, question by question:

1. _Can an existing token do it?_ For the ground, **yes, now** — and that is the change
   revision 2.1 makes. Revision 2's warm paper `#F7F1E8` existed because RYDESON's neutrals
   are tinted toward navy and were judged to cast cool under a warm food photograph. Etalase's
   ground is cool by design, so the reason no longer holds, and the question was settled by
   looking: the 32 seeded photographs were rendered as 72 px circles on the derived cool
   ground at 360, 768, 1024 and 1440 px. On round tiles with a white tile behind them the
   photographs sit on white, not on the ground, and nothing reads as a cast. The ground is now
   `color-mix(in srgb, var(--rds-blue-100) 50%, var(--rds-white))` — half the quiet blue wash
   over white — and **no raw colour value is left in the counter room**. For print black, still
   no: the darkest token is `navy`, which is why QA found the receipt printing in navy
   (finding 6).
2. _Is it specific to one product?_ The radii, the lifts and the pressed edge are Etalase
   values. The website holds its own copies under `--web-*` for the same reason; a shared set
   is premature until a second portfolio app needs them. They go in
   `apps/pos/src/app/globals.css` under `--pos-`, never in `packages/design-tokens/`.
3. Print black is the one borderline case: it is generic, but Takar POS is the only app that
   prints anything today, and the rule is "not before two consumers". It stays `--pos-print-ink`
   with a note to promote it to `--rds-print-ink` when a second app prints.

### 6.2 Tokens carried unchanged from revision 2

`--pos-block-surface`, `--pos-block-text`, `--pos-block-label`, `--pos-sim`,
`--pos-control-border`, `--pos-tap`, `--pos-stock-low`, `--pos-stock-out`, `--pos-bar`,
`--pos-bar-today`, `--pos-bar-track`, `--pos-bar-cost`, `--pos-target`, `--pos-target-office`,
`--pos-print-ink`, and the `.pos-num` / `.pos-label` / `.pos-link` / `.btn*` / `.field-input` /
`.notice*` / `.data-table` component classes.

### 6.3 The token layer, after Etalase

Every token below either aliases an `--rds-*` primitive or is derived from one with
`color-mix()`. **`--pos-print-ink` is the only raw value left in the application**, and it is
only used inside `@media print`.

| Token                              | Value                                        | Tailwind mapping                                               | Job — and nothing else                                                                      |
| ---------------------------------- | -------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `--pos-ground`                     | `color-mix(blue-100 50%, white)` → `#F1F4FA` | `--color-ground` → `bg-ground`                                 | The ground of both rooms. White objects lie on it; it never carries text of its own         |
| `--pos-lift`                       | `0 1px 2px navy/6%, 0 8px 20px navy/7%`      | `--shadow-lift` → `shadow-lift`                                | The resting height: a tile, a card, a sheet, a control that floats                          |
| `--pos-lift-raised`                | `0 1px 2px navy/6%, 0 10px 24px navy/9%`     | `shadow-raised`                                                | A surface that has opened over the page: a disclosure panel, a tap confirmation             |
| `--pos-lift-tray`                  | `0 1px 2px navy/6%, 0 22px 46px navy/13%`    | by variable                                                    | The order tray, and nothing else on its screen                                              |
| `--pos-lift-block`                 | `0 22px 40px navy/25%`                       | `shadow-block`                                                 | Under the navy slab, which is dark and throws a darker shade                                |
| `--pos-lift-pill`                  | `0 8px 16px navy/22%`                        | by variable                                                    | Under the navy pill that marks the current item                                             |
| `--pos-lift-photo`                 | `0 7px 14px navy/20%`                        | by variable                                                    | Under a round photograph, so it reads as an object lying on the tile                        |
| `--pos-lift-action`                | `0 16px 26px blue/30%`                       | by variable                                                    | Under the one completing action, in its own colour                                          |
| `--pos-radius-control`             | 14 px                                        | `--radius-control` → `rounded-control`                         | Buttons, inputs, keypad keys, a pill inside a group, a rail item                            |
| `--pos-radius-group`               | 18 px                                        | `rounded-group`                                                | A container that holds controls: the search field, a segment set                            |
| `--pos-radius-tile`                | 22 px                                        | `rounded-tile`                                                 | Product tiles, figure tiles, the completing action                                          |
| `--pos-radius-card`                | 24 px                                        | `rounded-card`                                                 | A card inside a page, and the one large product photograph                                  |
| `--pos-radius-sheet`               | 30 px                                        | `rounded-sheet`                                                | The order tray, a page sheet, the navy slab, the index card                                 |
| `--pos-edge` · `--pos-edge-colour` | 4 px · `blue-700`                            | by variable                                                    | The solid bottom edge the completing action sits on, and how far it travels when pressed    |
| `--pos-block-chip`                 | `navy-800`                                   | `--color-block-chip` → `bg-block-chip`                         | The quiet chip that carries the sentence under a navy slab's figure                         |
| `--pos-block-focus`                | `cyan`                                       | by variable                                                    | The focus ring on the navy slab. Cyan is for dark surfaces only, and this is the only one   |
| `--pos-photo-frame`                | `blue-100`                                   | `--color-photo-frame` → `bg-photo-frame`, `border-photo-frame` | The ground of the no-photograph tile, and the frame behind any photograph with transparency |
| `--pos-print-ink`                  | `#000000` (raw)                              | none — used only inside `@media print`                         | Receipt ink and receipt rules in print (NFR-11)                                             |

**Retired with the warm ground**, and gone from the stylesheet: `--pos-shop-surface`,
`--pos-shop-line`, `--pos-brew`, `--pos-brew-wash`, `--pos-brew-ring` (the roast-brown band and
its wash have no place in Etalase; the no-photograph tile's wash is now `--pos-photo-frame` and
the tap confirmation is a navy ring), and `--pos-step`, `--pos-step-hover`, `--pos-step-text`,
`--pos-step-off-surface`, `--pos-step-off-text` (the cyan button inside the navy block: the
board gives the sale screen a blue Pay button on a white tray, so the only cyan left in the
product is the focus ring named above).

### 6.4 Contrast pairs (computed)

Method: sRGB channel `c` in 0–1, linearised as `c <= 0.04045 ? c/12.92 : ((c+0.055)/1.055)^2.4`;
`L = 0.2126R + 0.7152G + 0.0722B`; ratio `(L_lighter + 0.05) / (L_darker + 0.05)`. Computed for
revision 2.1 from the token values, and reproducing the ratios published in
`brand-guidelines.md`.

**Pairs introduced by the cool ground (`--pos-ground` = `#F1F4FA`, luminance 0.903):**

| Foreground                  | Background          | Ratio | Need | Used for                                                                      |
| --------------------------- | ------------------- | ----- | ---- | ----------------------------------------------------------------------------- |
| `ink` (navy)                | `--pos-ground`      | 16.72 | 4.5  | `h1`, body and figures on the ground of either room                           |
| `ink-muted` (slate-600)     | `--pos-ground`      | 6.67  | 4.5  | Secondary text, `pos-label`, the demo strip, a quiet pill                     |
| `accent` (blue)             | `--pos-ground`      | 5.22  | 4.5  | Links on the ground; the focus ring there (needs 3)                           |
| `blue-700`                  | `--pos-ground`      | 7.15  | 4.5  | A link in its hover state                                                     |
| `danger`                    | `--pos-ground`      | 5.93  | 4.5  | "Habis", refusals, shortfalls                                                 |
| `warning`                   | `--pos-ground`      | 4.92  | 4.5  | "Sisa {n}", "Menipis"                                                         |
| `success`                   | `--pos-ground`      | 4.82  | 4.5  | Saved confirmations                                                           |
| `--pos-sim` (purple)        | `--pos-ground`      | 6.79  | 4.5  | Simulation wording on the ground, including the demo strip's marker           |
| `--pos-control-border`      | `--pos-ground`      | 4.44  | 3    | Input and keypad edges where a control lies on the ground                     |
| `ink`                       | `--pos-photo-frame` | 15.13 | 4.5  | Text on the no-photograph tile at detail size                                 |
| `ink-muted`                 | `--pos-photo-frame` | 6.04  | 4.5  | "Tanpa foto" caption under the detail-size placeholder                        |
| `blue-700`                  | `--pos-photo-frame` | 6.46  | 4.5  | The 45° mark inside the no-photograph tile                                    |
| `slate-200` (`line`)        | `surface` (white)   | 1.32  | —    | Row dividers inside a sheet: a divider, never a boundary that carries meaning |
| `slate-300` (`line-strong`) | `surface`           | 1.83  | —    | The dashed rule above the total: decorative, the words carry the meaning      |
| white                       | `accent-hover`      | 7.87  | 4.5  | The `F9` hint on the Pay button, on a recessed chip rather than a pale one    |
| `--pos-control-border`      | `surface`           | 4.89  | 3    | Every input edge, and the dashed edge of the two reduction buttons            |
| `--pos-block-label`         | `--pos-block-chip`  | 8.16  | 4.5  | The sentence under a navy slab's figure                                       |

**Pairs that fail, and are therefore forbidden.** `ink-subtle` (slate-500) on `--pos-ground` is
**4.44:1 — below 4.5**, which is why `.pos-label` is `ink-muted` and not `ink-subtle`, and why
no caption on the ground or on a table's header band uses `ink-subtle`; `ink-subtle` on
`--pos-photo-frame` is 4.01; `slate-400` on `--pos-ground` is 2.67; `cyan` on `--pos-ground` is
1.86 and on white 1.90, so cyan never carries text or a boundary on a light surface.

**Carried from revision 2 and re-stated because they are still in use:** `ink`/white 18.42 ·
`ink`/`paper` 17.34 · `ink`/`--pos-tap` 15.13 · `ink-muted`/white 7.35 · `ink-subtle`/white 4.89 ·
`accent`/white 5.75 · white/`accent` 5.75 · white/`accent-hover` 7.87 · white/`navy` 18.42 ·
`slate-300`/`navy` 10.08 · `cyan`/`navy` 9.16 (the focus ring on the slab) · `purple`/white 7.48 ·
`warning`/white 5.43 · `danger`/white 6.54 · white/`danger` 6.54 · `success`/white 5.31 ·
`slate-500`/white 4.89 (boundary) · `blue`/white 5.75 (bar) · `navy`/white 18.42 (bar) ·
`slate-500`/white 4.89 (`--pos-bar-cost`).

## 7. Type and density

Family `font-sans` (Nunito Sans). `font-mono` for SKU, transaction number, branch code and
sign-in name only.

| Role          | Size                                      | Weight                             | Where                                                                                                                 |
| ------------- | ----------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Tray total    | `.pos-total` — 24 px < 768, 40 px ≥ 768   | 900, `-0.025em`                    | The total and the change on Kasir's tray. Drops to `-medium` above 12 characters and `-small` above 15                |
| Block amount  | `text-4xl`                                | 700                                | The amount on a navy slab; stock on hand on a stock card; the petty-cash balance                                      |
| Page title    | `.pos-heading` — 24 px < 768, 32 px ≥ 768 | 800, `-0.025em`                    | The `h1` of every page in both rooms. In the counter room it is "{Layar} — Cabang {Nama}", the intended largest paint |
| Figure        | `text-2xl`                                | 700                                | Secondary figures in a figure band; the change preview                                                                |
| Section title | `text-xl`                                 | 800                                | A card's or a pane's `h2` ("Pesanan", "Perlu tindakan", "Bagaimana penjualan…")                                       |
| Body          | `text-base`                               | 400 text · 700 names · 700 amounts | Tile names, slip lines, inputs (16 px avoids iOS zoom), buttons, prose                                                |
| Small         | `text-sm`                                 | 400 / 700                          | Table cells, unit prices, stock text, helper and error text, a pill's label                                           |
| Label         | `text-xs`                                 | 700, uppercase, `tracking-label`   | Column headers, block labels, group labels in the rail, the demo strip                                                |

No light-weight display type anywhere — that is the website's voice.

| Density decision                       | Counter room                                                                                                                                     | Office room                                                                                                    |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| Control height                         | `h-12` (48 px, `--pos-target`); the search field `h-14`; Pay `h-16` from 768 px                                                                  | `h-11` (44 px, `--pos-target-office`)                                                                          |
| Every control in the chrome            | `min-h-12` — **including** the band's wordmark link, locale buttons, "Akun" and "Menu" (closes QA finding 3)                                     | `min-h-11`; rail items `min-h-11`                                                                              |
| Link inside a table cell or ledger row | `inline-flex min-h-12 px-3`                                                                                                                      | `inline-flex min-h-11 px-3` (closes QA finding 4)                                                              |
| Row height                             | `h-14` (56 px) in staff lists and the tab bar                                                                                                    | `h-12` (48 px) body rows; `h-10` header rows; `h-14` only on the Master Produk list, which carries a thumbnail |
| Tile                                   | `min-h-36` with a 72 px round photograph; two to a row at 360 px, `auto-fill minmax(7.5rem, 1fr)` from 768                                       | —                                                                                                              |
| Slip line                              | `min-h-12` plus `py-2`                                                                                                                           | —                                                                                                              |
| Pane / page padding                    | `p-4`                                                                                                                                            | `p-4` < 768, `p-6` ≥ 768, plus the sheet's own `p-4` / `p-6`                                                   |
| Gap between objects                    | `3` between tiles, `4` elsewhere                                                                                                                 | `3` inside a band, `4` between cards, `5`–`6` between page sections                                            |
| Radius                                 | §6.3: 14 on controls, 18 on groups, 22 on tiles, 24 on cards, 30 on the tray                                                                     | Same                                                                                                           |
| Shadow                                 | `--pos-lift` at rest; `--pos-lift-tray` on the order tray only; `--pos-lift-pill` under the current pill; `--pos-lift-photo` under a circle      | `--pos-lift` at rest; `--pos-lift-block` under the navy slab                                                   |
| Motion                                 | A tile scales to 96% while pressed (120 ms); Pay travels 4 px down onto its edge (100 ms); a 120 ms navy ring confirms a tap. Nothing else moves | None                                                                                                           |

All motion is off under `prefers-reduced-motion`.

## 8. Colour use

| Token                                                               | Job — and nothing else                                                                                                                                                                                                                                                      |
| ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--pos-ground`                                                      | The ground of both rooms. Objects (board tiles, the tray, sheets, cards, the index) sit on it in `surface`                                                                                                                                                                  |
| `--pos-photo-frame`                                                 | The no-photograph tile's ground; the frame behind a transparent photograph                                                                                                                                                                                                  |
| `surface`                                                           | Every object: tile, tray, sheet, card, index, app bar control, disclosure panel                                                                                                                                                                                             |
| `surface-muted`                                                     | Read-only fields and an unavailable action                                                                                                                                                                                                                                  |
| `line`                                                              | Hairlines **inside** an object only, to separate the rows of one list. Never the edge of an object — that is the lift                                                                                                                                                       |
| `--pos-control-border`                                              | The edge of an input or a keypad key (`line-strong` is 1.83:1 on white, below 3:1)                                                                                                                                                                                          |
| `ink` / `ink-muted` / `ink-subtle`                                  | Text in three steps. `ink-subtle` on white and `surface-muted` only — never on the ground or the frame (§6.4)                                                                                                                                                               |
| `--pos-block-*`                                                     | The navy slab. **At most one per screen**, and only on the five office-room screens whose question is "how much?": Setor Kas (expected cash), Setoran Kas detail (variance), Dasbor (today's all-branch net sales), Laporan (net sales for the range), Petty Cash (balance) |
| `navy` as a pill                                                    | "This one is current": rail item, destination, segment, branch scope, category. Always with `--pos-lift-pill`, never as a page background                                                                                                                                   |
| `accent`                                                            | What can be acted on: links, the completing action and its edge (`blue-700`), the ring on a tile already in the order, the count badge, bars, the focus ring                                                                                                                |
| `--pos-sim`                                                         | Simulation markers only (§16)                                                                                                                                                                                                                                               |
| `--pos-stock-low` / `-out`, `success`, `danger`                     | Status text, always with wording that carries the meaning alone                                                                                                                                                                                                             |
| `--pos-bar`, `--pos-bar-today`, `--pos-bar-cost`, `--pos-bar-track` | Bars (§8.1)                                                                                                                                                                                                                                                                 |
| `cyan`                                                              | The focus ring on the navy slab, and nowhere else                                                                                                                                                                                                                           |
| `--pos-print-ink`                                                   | Print only                                                                                                                                                                                                                                                                  |

### 8.1 Chart sequence

Three series exist in the whole product, and there is no fourth, so there is no palette:

1. **Net sales per business date** (Dasbor 7 days, Laporan up to 60) — one series, `--pos-bar`;
   today's bar `--pos-bar-today` and also labelled "hari ini" in text.
2. **Net sales per branch** (Laporan, 4 bars) — one series, `--pos-bar`. The branch name labels
   each bar, so no second hue is needed.
3. **Cost of goods and gross profit per branch** (Laporan) — a two-part bar: `--pos-bar-cost`
   then `--pos-bar`, each part's figure given in the table in the same row, and the two parts
   named in the bar's accessible name. Two hues, 4.89:1 and 5.75:1 on white. The bar's column
   is shown from 1280 px only: below that the figures take the room and the bar, which repeats
   them, is hidden.

Every bar series is followed or accompanied by its own table (`<details>` where it is long), so
no figure exists only as a bar. Track `--pos-bar-track` is decorative and carries nothing.

## 9. Formatting rules

One module; components never format inline. Carried from revision 1 with four additions marked
**new**.

| Thing                        | Rule                                                                                                            | Example                     |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------- |
| Money                        | `id-ID`, prefix `Rp`, non-breaking space, period thousands, no decimals — always, including tables and receipts | `Rp 25.000`, `Rp 0`         |
| Negative money               | True minus (U+2212), space, amount                                                                              | `− Rp 7.950`                |
| **Signed money (new)**       | Expected cash, variance and petty-cash delta carry an explicit sign, `+` or `−`, never bare                     | `+ Rp 15.000`, `− Rp 5.000` |
| Compact money                | Bar labels only, where the full value is in the same row's cell                                                 | `Rp 2,4 jt`                 |
| Quantity, stock              | Integer, period thousands                                                                                       | `24`, `9.999`               |
| Signed quantity              | Ledgers only, explicit `+` / `−`                                                                                | `+24`, `−2`                 |
| Percentage                   | Integer, no space                                                                                               | `15%`                       |
| **Margin (new)**             | One decimal, Indonesian comma, no space; `—` when net sales is 0 (FR-58)                                        | `46,7%`, `—`                |
| Date                         | `d MMM yyyy`, Indonesian month abbreviations (Jan Feb Mar Apr Mei Jun Jul Agu Sep Okt Nov Des)                  | `26 Nov 2026`               |
| Date with weekday            | Bars and per-day tables (Sen Sel Rab Kam Jum Sab Min)                                                           | `Kam, 26 Nov`               |
| Time                         | 24-hour, period separator, always followed by `WIB`                                                             | `14.05 WIB`                 |
| Date and time                | Date, comma, time                                                                                               | `26 Nov 2026, 14.05 WIB`    |
| Time zone                    | Every instant computed in `Asia/Jakarta` whatever the device says (FR-20). "Hari ini" is the WIB date           |                             |
| Relative names               | "Hari ini" / "Kemarin" replace the date in list rows only; details and receipts keep the full date              |                             |
| **Branch (new)**             | Name, then the code in `font-mono` `text-sm` in brackets, wherever branches are compared                        | `Sudut Dago (DAG)`          |
| **Transaction number (new)** | As stored, `font-mono`, never reformatted or shortened. It carries the branch code                              | `DAG-261126-0042`           |
| SKU, sign-in name            | As stored, `font-mono`                                                                                          | `KOP-001`                   |
| Numerals                     | `tabular-nums` on every figure; amounts right-aligned in columns                                                |                             |
| Amount inputs                | Grouped while typing (`100.000`); the `Rp` prefix is a fixed adornment, not typed                               |                             |
| Durations                    | Seconds below one minute, otherwise minutes rounded up                                                          | `40 detik`, `2 menit`       |

## 10. Product photography

### 10.1 What exists

30 files in `apps/pos/public/products/`, named after the SKU in lower case
(`kop-002.webp`), 440 × 440 WebP, CC0 1.0 or public domain, each one's title, creator, licence
and source page recorded in `ATTRIBUTION.md` beside them. **Six seeded products have no file:**
NON-004 Susu Jahe, TEH-002 Teh Tarik, RTI-004 Bolu Pisang, RTI-007 Risoles Sayur, KMS-002 Teh
Melati Botol 350 ml, KMS-003 Kopi Susu Botol 250 ml.

A mixed grid is therefore the **normal** case, not an exception: besides those six, the owner can
create up to 200 products in a reset cycle (FR-34) and none of them can ever have a photograph —
there is no upload and no image column anywhere (FR-35, PRD §9). The no-photograph tile has to be
a designed, first-class state. It is (§10.4).

Which file a product uses is decided by a pure function in `domain/product-photo.ts` holding the
constant list of SKUs that have a file; a product whose SKU is not in the list gets the
placeholder. No filesystem check at render time, no 404 image request, no broken-image glyph.

### 10.2 Sizes served, per screen

Two served sizes, so there is one decision per place rather than a sprite of variants:

| Where                                                                                  | Displayed | File served                     | Element                                                                                                 |
| -------------------------------------------------------------------------------------- | --------- | ------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Kasir tile, < 768 px                                                                   | 56 × 56   | `products/sm/<sku>.webp` 144 px | `<img width="144" height="144" class="size-14 object-cover" loading="lazy" decoding="async" alt="">`    |
| Kasir tile, ≥ 768 px (photo band, full tile width)                                     | 144 × 80  | `products/sm/<sku>.webp` 144 px | Same file, `class="h-20 w-full object-cover object-center"`                                             |
| Master Produk list row (`/produk`)                                                     | 40 × 40   | `products/sm/<sku>.webp` 144 px | Same, `size-10`                                                                                         |
| Master Produk detail (`/produk/[id]`, `/produk/baru`)                                  | 220 × 220 | `products/<sku>.webp` 440 px    | `width="440" height="440" class="size-55 object-cover"`, `loading="lazy"`                               |
| Everywhere else — Monitor Stok, Transaksi, receipts, reports, Stok Harian, Klaim Promo | none      | —                               | Products are named, not pictured. Stated so the engineer does not add thumbnails for consistency's sake |

`products/sm/` does not exist yet. It must be produced once, by the same centre-crop-and-WebP
step that produced the 440 px files (`ATTRIBUTION.md` records that one existed), and committed —
30 files plus `tanpa-foto.svg`. This is a build-time, one-off step with **no runtime
dependency**: `next/image` is not used anywhere in this app because it emits an inline `style`
attribute, which the nonce-only CSP forbids (the existing `app-bar.tsx` records the same
finding), and its optimiser would need `sharp` at runtime. Cost, named: a `devDependency` (or an
external tool) used once, and 30 extra committed files of a few kilobytes each. If the main
session refuses that, the fallback is to serve the 440 px file at every size and accept the
bytes — in which case §10.3's budget must be measured before the build is called done, because it
is the number most likely to break.

Every `<img>` carries explicit `width` and `height` attributes, so CLS stays at 0 without an
inline aspect-ratio style. Attributes, not inline styles: CSP-safe.

### 10.3 Keeping Kasir's largest paint off the images (QA open item 1)

NFR-1 asks LCP under 2,5 s on a mid-range phone profile over simulated 4G. On revision 1 the
tightest figure in the whole product was `/masuk` at 2,48 s, and Kasir's board is now the heaviest
thing in the application. Three decisions keep the budget, and the last one is the one that
matters:

1. **Every product image is `loading="lazy" decoding="async"`.** None is `fetchpriority="high"`,
   none is a CSS background, none is preloaded. The document, the stylesheet and the font are the
   only things on the critical path.
2. **The intended LCP element is the page heading, by arithmetic.** The counter-room `h1` is
   "Kasir — Cabang Sudut Dago" at `text-2xl` (24 px) below 768 px and `text-3xl` (30 px) above
   it. Its text box is roughly 320 × 60 px when it wraps to two lines at 360 px (≈ 19.200 px²)
   and roughly 420 × 38 px on one line at 768 px and up (≈ 15.960 px²). The largest image
   candidate in the first viewport is one tile photograph: 56 × 56 = 3.136 px² below 768 px, and
   144 × 80 = 11.520 px² above it. The heading wins at every width, with the narrowest margin
   (1,4×) at 768 px. **This is why the heading is set large and why it names the branch rather
   than just saying "Kasir"** — it is doing two jobs, and the second one is measurable.
3. **A stated transfer budget for the engineer to measure**, since no file size could be read in
   this session: the first paint of `/kasir` must stay under **350 KB** of total transfer, of
   which product images in the first viewport are at most **60 KB** (6 tiles at 360 px, 12 at
   1024 px, from the 144 px files). If the 144 px files average more than 5 KB, the fallback
   above is not viable and the small variant is mandatory.

**What QA must check and report, not assume:** the element Lighthouse names as the LCP element on
`/kasir` at the mid-range phone profile (it must be the `h1`), the LCP value at 360 and 1024 px,
the CLS value with images loading, the total transfer of `/kasir`, and the same three figures for
`/masuk` and `/produk`. "LCP under budget" is not a claim this plan is entitled to make.

### 10.4 The no-photograph tile

One static file, `apps/pos/public/products/tanpa-foto.svg`, 440 × 440, reused at every size, so
the markup is identical for a photograph and for its absence — only the `src` differs. Inside it:

- a square of `--pos-photo-frame` (`blue-100`);
- **one 45° mark** in `blue-700`, corner to corner, drawn with `stroke` presentation
  attributes (no inline style, no `<style>` block, CSP-safe). Stroke 3 in the 440 px file,
  which is 1,5 px at the 220 px detail size; the 144 px copy draws it at 8 so that it still
  reads once the tile clips it to a 72 px circle. **Neither file's comment may contain a
  double hyphen** — that is not well-formed XML, and a blank tile is what it looks like;
  `src/domain/product-photo.test.ts` is the guard;
- nothing else. No camera glyph, no "image missing" icon, no text at tile size.

This is the one place the RYDESON fold motif appears in Takar POS, and it has a job: it reads as
"deliberately blank" rather than "broken". On the board it is clipped to the same circle as a
photograph and carries the same drop shadow, so a mixed board reads as one set of objects with
some of them unexposed. The file repeats the two token values literally, because an `img`
cannot read a custom property from the page; the comment at the top of the file says so.

- At tile size the placeholder is `alt=""`: the product's name and price are beside it, and the
  absence of a photograph is not information a cashier needs.
- At detail size (`/produk/[id]`) the same file is shown at 220 px with the caption "Tanpa foto"
  in `text-sm`, `ink-muted`, below it, plus the sentence "Foto produk hanya ada untuk sebagian
  produk contoh. Produk yang Anda buat tidak punya foto, dan tidak ada cara mengunggahnya di
  demo ini." This is the only place the absence is explained.
- A photograph with an alpha channel sits on `--pos-photo-frame`, so it can never show as a
  white hole on the tile.

### 10.5 Honesty about the photographs

The pictures are generic free-stock food and drink; they are not pictures of a shop that exists.
Stated once, where products are managed, in `text-sm` `ink-muted` under the Master Produk list:
"Foto produk adalah foto stok bebas lisensi (CC0 atau domain publik), bukan foto toko ini. Sumber
dan lisensi setiap file tercatat di repositori." It is **not** repeated on Kasir, where it would
be noise during a sale, and the photographs are never presented as the shop's own anywhere.

## 11. Navigation — two shells

### 11.1 Counter shell (staff on 8 screens; the owner when they open Kasir)

Ground `--pos-ground`. Top to bottom:

1. **Demo strip** — `h-6` < 768, `h-8` ≥ 768, on the ground, no rule, `text-xs`. Left:
   "Demo — data simulasi" in `--pos-sim`, weight 700; then in `ink-muted`: "· Reset berikutnya
   {HH.mm} WIB", becoming "· Reset {n} menit lagi" (weight 700) in the last five minutes. Not
   interactive. Sticky on Kasir at every width; scrolls away on the other staff screens below
   768 px.
2. **Shop band** — on the ground, with its controls as white objects. Row 1 (`min-h-14`, wraps
   below 360 px of room): the RYDESON mark (28 px tall, clear space) and "Takar POS"
   (`text-lg`, 800) as a link to the role's home, in a `min-h-12 px-2` hit area — which fixes
   the 25 px-wide logo link QA found; then `pos-label` "KOPI SUDUT PAGI (DEMO)" (hidden below
   768 px, where the `h1` carries the context). At the right: the locale switch (two `min-h-12`
   buttons on one white pill, "ID" / "EN", the chosen one a navy pill) and "Akun" (a `btn-lg`
   white pill disclosure holding the role name, the branch sentence, "Ganti peran" and
   "Keluar"). Row 2, from 768 px: the seven destinations on one white pill (`--pos-radius-group`,
   `--pos-lift`), each `min-h-12`, the current one a navy pill with `--pos-lift-pill` and
   `aria-current="page"`, the others `ink-muted`.
3. **Page heading row** — on the ground, `px-4 pt-2 pb-3`: `h1` "{Layar} — Cabang {Nama}" per
   §7, and under it on screens that need it one `text-sm` line of context. Every staff page
   names its branch here, which is FR-1's acceptance criterion discharged in one place.
4. **Content** — white objects on the ground: sheets, cards, tiles, the order tray. Never a
   hairline as the edge of one.
5. **Bottom, below 768 px only** — one of two bars, never both:

| Screen      | Bottom bar                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kasir       | The **tray's foot** as a fixed bar: white, `--pos-radius-sheet` on its top corners, `--pos-lift-tray`, `min-h-18` plus `env(safe-area-inset-bottom)`, holding the total and Pay. No tab bar: during a sale the bottom of the screen belongs to the total and the one action that completes it, and a tab bar there is a mis-tap that loses the order. Navigation on Kasir is a `min-h-12` "Menu" disclosure in the band, listing the seven destinations |
| The other 7 | The **tab bar**, fixed, white, the same top corners and an upward lift: four destinations plus "Lainnya". Each item is a `min-h-14` pill, ~68 px wide at 360 px, label `text-xs` 700, the current one a navy pill with `aria-current="page"`, the others `ink-muted`                                                                                                                                                                                    |

Tab bar items: **Kasir · Riwayat · Stok · Setor · Lainnya**. "Lainnya" is an upward disclosure
(not a modal, no focus trap, `Esc` closes and returns focus) with three `h-12` rows:
"Pengeluaran", "Klaim Promo", "Absensi". Why those three are behind it: a promo is claimed from
inside a sale, not from the menu; an expense and a clock-in happen once or twice a shift. Why
there is no fifth tab instead: seven labels at 360 px leave 51 px each, below the 44 px target
once padding is counted, and abbreviating "Riwayat" to fit would be worse than one extra tap.

From 768 px there is no bottom bar on any staff screen: the seven destinations are in the band's
second row, and Kasir's foot rejoins the order tray as one white card.

Destination labels and their routes:

| Tab label | `h1` and menu name | Route                       | PRD menu                                                          |
| --------- | ------------------ | --------------------------- | ----------------------------------------------------------------- |
| Kasir     | Kasir              | `/kasir`                    | Kasir                                                             |
| Riwayat   | Riwayat Transaksi  | `/riwayat`, `/riwayat/[id]` | Riwayat Transaksi                                                 |
| Stok      | Stok Harian        | `/stok-harian`              | Stok Harian                                                       |
| Setor     | Setor Kas          | `/setor-kas`                | Setor Kas                                                         |
| (Lainnya) | Pengeluaran        | `/pengeluaran`              | Pengeluaran                                                       |
| (Lainnya) | Klaim Promo        | `/klaim-promo`              | Klaim Promo                                                       |
| (Lainnya) | Absensi            | `/absensi`                  | — (FR-53; the owner's list of six omits it, see §20 assumption 3) |

**The branch is shown and not changeable.** It appears in the `h1` of every page, as plain text
with no affordance — no select, no chevron, nothing to press. The explanation lives in one place,
the "Akun" disclosure: "Anda masuk sebagai staf Cabang {Nama} ({KODE}). Cabang hanya bisa diubah
oleh pemilik." No other screen repeats it.

### 11.2 Office shell (the owner's 34 routes)

Ground `--pos-ground`. The owner's 16 menus, grouped into 6, map onto 34 routes:

| Group label (`pos-label`) | Menu               | Routes                                                                                                                                |
| ------------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| PENJUALAN                 | Dashboard          | `/dasbor`                                                                                                                             |
|                           | Laporan            | `/laporan`                                                                                                                            |
|                           | Transaksi          | `/transaksi`, `/transaksi/[id]`                                                                                                       |
| PRODUK & STOK             | Master Produk      | `/produk`, `/produk/baru`, `/produk/[id]`, `/produk/[id]/resep`, `/bahan`, `/bahan/[id]`                                              |
|                           | Monitor Stok       | `/monitor-stok`, `/monitor-stok/[branchId]/[productId]`, `/monitor-stok/pusat/[supplyItemId]`, `/distribusi/baru`, `/distribusi/[id]` |
| KAS                       | Petty Cash         | `/petty-cash`                                                                                                                         |
|                           | Setoran Kas        | `/setoran-kas`, `/setoran-kas/[id]`                                                                                                   |
|                           | Kelola Pengeluaran | `/kelola-pengeluaran`                                                                                                                 |
| ORANG                     | Catatan Karyawan   | `/catatan-karyawan`                                                                                                                   |
|                           | Absensi Karyawan   | `/absensi-karyawan`                                                                                                                   |
|                           | Kelola Staff       | `/kelola-staff`, `/kelola-staff/baru`, `/kelola-staff/[id]`                                                                           |
| USAHA                     | Kelola Cabang      | `/kelola-cabang`, `/kelola-cabang/baru`, `/kelola-cabang/[id]`                                                                        |
|                           | Promo Instagram    | `/promo`, `/promo/baru`, `/promo/[id]`                                                                                                |
| SISTEM                    | Kelola Data        | `/kelola-data`                                                                                                                        |
|                           | Log Aktivitas      | `/log-aktivitas`                                                                                                                      |
|                           | Pengaturan         | `/pengaturan`, `/pengaturan/pesan`                                                                                                    |

Sixteen menus exactly as the owner listed them, in his order within the groups. **Kasir is not in
the index**, as he asked. The owner reaches it from a per-branch row on the dashboard ("Buka
kasir") and by URL; doing so switches to the counter shell.

Two sub-views sit under a parent menu rather than becoming a seventeenth: "Bahan & kemasan"
(`/bahan`) under Master Produk and "Distribusi" (`/distribusi/baru`) under Monitor Stok. Each
appears as a second-level link under its parent in the rail when that parent is current, and as
two links under the parent's `h1` — the pattern revision 1 used for Produk/Kategori. Flagged as
§20 open issue 5.

Structure, top to bottom:

1. **Demo strip** — as the counter shell, not sticky.
2. **App bar** — on the ground, `min-h-14`, no rule, its controls white objects. Left: the mark
   and "Takar POS" (link to `/dasbor`, `min-h-11 px-2`, `text-lg` 800), then `pos-label`
   "KOPI SUDUT PAGI (DEMO)". Right: "Pemilik" (`text-sm`, `ink-muted`), the locale switch,
   "Akun" (a `btn` white pill: "Ganti peran", "Keluar"). Below 1024 px a "Menu" disclosure is
   the first control at the left after the wordmark, and its panel is a `--pos-radius-card`
   white card.
3. **Index rail**, from 1024 px only — `w-60` (240 px) on its own white card
   (`--pos-radius-sheet`, `--pos-lift`), inset `m-4`, sticky, its own scroll container capped at
   `100dvh − 2rem`. Six `pos-label` group headings (`h-6`) and sixteen `min-h-11` rounded menu
   buttons. Current item: a **navy pill** with `--pos-lift-pill` and `aria-current="page"`;
   others `ink-muted`, hovering to a ground-coloured pill. No icons. Below 1024 px the same list
   is the content of the "Menu" disclosure, full width, group headings included, items `min-h-12`.
   The card is about 930 px tall, so below roughly 960 px of viewport the last group needs a
   short scroll inside the card. Accepted, as in revision 2: the owner's work is laptop-first and
   the groups never move, so the position is learnable.
4. **Page heading row** — `h1` `.pos-heading` (24 px < 768, 32 px ≥ 768, weight 800), and at its
   right the page's primary action where it has one ("Tambah produk", "Buat promo",
   "Distribusi baru"…).
5. **Branch scope rail** — on the eleven screens whose query takes one branch or all: links
   "Semua cabang · Sudut Dago · Dipatiukur · Buahbatu · Antapani" on one white pill, the current
   one a navy pill with `aria-current="true"`, each a `min-h-11` hit area.
   Scrolls sideways below 768 px. **The scope is in the URL** (`?cabang=semua|{id}`), so it is
   shareable, survives a reload and needs no client state. Screens with the rail: `/transaksi`,
   `/monitor-stok`, `/setoran-kas`, `/petty-cash`, `/kelola-pengeluaran`, `/catatan-karyawan`,
   `/absensi-karyawan`, `/log-aktivitas`, `/pengaturan/pesan`, `/promo` (filter on applicable
   branches), `/kelola-staff`.
   `/laporan` uses a **checkbox group** instead, inside its filter form, because FR-30 requires
   one, several or all branches. `/dasbor` has no rail: it always shows all branches, per-branch
   rows included. The remaining screens are business-wide and say so in one `text-sm` line under
   the `h1`: "Berlaku untuk semua cabang." (`/produk*`, `/bahan*`, `/kelola-cabang*`,
   `/kelola-data`, `/pengaturan`, `/distribusi/baru` — where the destination branch is a field in
   the form, not a scope).
6. **Figure band** — see archetypes.
7. **Content**, on one white sheet (`--pos-radius-sheet`, `--pos-lift`) with `p-4` < 768 /
   `p-6` ≥ 768 inside the page's own padding, within a 1280 px measure. One screen passes
   `surface="bare"` and brings its own cards instead, because the design board draws it that
   way: `/dasbor` — the navy slab, four figure tiles, two cards and the per-branch card.
   A tile inside a sheet is filled with the ground colour rather than white, since white on
   white would be no object at all — the board sets its quiet rows the same way.

### 11.3 Navigation feedback instead of page skeletons

Every page is rendered per request on the server and arrives complete, so there is no page-level
loading state to skeleton — which is the honest reason revision 1 shipped without skeletons, and
the CSP was only the second reason (QA open item 7). Instead:

- The navigation item that was activated is marked `aria-busy="true"` and shows "memuat…" in
  `text-xs` beside its label until the new document paints (Next's `useLinkStatus` in the rail,
  tab bar and band; the engineer may choose another mechanism with the same behaviour).
- Submitted forms: the pressed button reads "Menyimpan…", `aria-busy`, and the form's controls go
  `disabled` for the duration of the request. No overlay, no spinner.
- Only two surfaces genuinely load after the first paint, and both get a skeleton of the real
  layout in `surface-muted` blocks after 300 ms: **Kasir's catalogue** (12 ruled tiles, each a
  `size-14`/`h-20` muted block plus two muted bars at `w-24` and `w-16`) and **the attendance
  camera preview** (a `aspect-square` muted block). Every skeleton width is a scale step, so no
  inline style is needed and the nonce-only CSP is not a factor. This closes QA open item 7's
  skeleton deviation by scoping it to where loading actually happens.

## 12. Page archetypes

Twenty-nine screens would otherwise repeat the same state table twenty-nine times. Five
archetypes carry the states, the responsive behaviour and the component hierarchy; **each screen
in §13 names its archetype, and the archetype's tables are that screen's specification** for
every row the screen does not override. A screen that overrides nothing still has a complete
state list and a layout at all four widths.

### 12.1 States every archetype has (the global set)

| State                      | What is shown                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                    | Per §11.3: no page skeleton, because the document arrives complete. The activated navigation item reads "memuat…"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Empty                      | A sentence saying what belongs here and the action that puts it there. Never an illustration, never "No data"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Empty because of a filter  | "Tidak ada {benda} untuk pilihan ini." plus a button "Hapus filter" that returns to the default URL                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Error (whole page)         | `h1` kept, content replaced: "Gagal memuat {benda}. Periksa koneksi, lalu coba lagi." plus "Muat ulang"                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Error (one block)          | That block alone: "Gagal memuat bagian ini." plus "Coba lagi". The rest of the page renders                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Invalid URL parameter      | The page's error state with a message naming the parameter; never a 500 (architecture §7.3)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Saving                     | Button "Menyimpan…", `aria-busy`, form controls `disabled`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Success                    | The record appears or updates in place; `role="status"` announces it in words ("{Benda} {nama} disimpan.")                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Validation error           | Under the field, in `danger`, wired with `aria-describedby`, input kept, focus to the first invalid field                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Permission denied          | Staff requesting an owner route: the "Tidak diizinkan" page (§13.29), no owner data in the body. A record of another branch: the "Tidak ditemukan" page — the wording never reveals that the record exists elsewhere (FR-41)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Rate limited               | At the action: "Terlalu banyak perubahan dalam waktu singkat. Coba lagi dalam {n} detik." Input kept                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| Cap reached                | At the action: "Batas {n} {benda} untuk demo sudah tercapai. Data direset pukul {HH.mm} WIB." Input kept                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Reset in progress          | Content replaced: `h1` "Data demo sedang direset", "Biasanya selesai dalam satu menit. Halaman ini memuat ulang sendiri." Retries every 10 s; "Coba sekarang" does it at once. At an action instead: "Data demo sedang direset. Coba lagi dalam kira-kira satu menit."                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Reset happened, told once  | A `NoticeRow` under the chrome, `role="status"`: "Data demo baru saja direset pukul {HH.mm} WIB. Semua perubahan sebelumnya dihapus." On Kasir it adds "Pesanan yang sedang Anda susun tetap ada." Dismissible, never timed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Record gone after a reset  | "{Benda} ini sudah tidak ada karena data demo direset pukul {HH.mm} WIB." plus a link back to the list                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Session expired            | Redirect to `/masuk?alasan=sesi-berakhir`, which shows the session notice. An unsaved owner form is lost and the notice says so                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Account moved or disabled  | Redirect to `/masuk?alasan=sesi-tidak-valid`: "Akun ini sudah tidak berlaku untuk cabang tersebut."                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Device offline             | A line under the chrome: "Tidak ada koneksi internet." On Kasir the longer wording in §13.2                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Awkward data: 0 / 1 / many | Every list states which: the empty sentence, one row, or the result line "{n} {benda}" with paging at 50 (FR-27, FR-61). A 60-character name wraps in a cell and is never truncated in a table; it is clamped to 2–3 lines only on a Kasir tile, where the full name is in the accessible name                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Awkward data: long numbers | Amounts step down one type size above 12 characters (§7); table columns never shrink below their content, the table scrolls inside its container instead. A ledger of prose rather than figures may instead divide a fixed width among its columns so the cells wrap — but it still keeps a floor under that width (40 rem, or 48 rem at six columns) and scrolls inside its container below it, because columns that shrink without a floor run their headings into one another. The scroll container carries `contain: paint`: `overflow-x: auto` alone lets the overflow reach the root scroller, so without it a table wider than the container scrolls the page as well as itself (measured 2026-12-11, §22) |

### 12.2 A1 — Sheet (one form or one read-only statement)

Used by: Masuk, Setor Kas, Klaim Promo, Absensi, Pengeluaran (staff), Stok Harian, Distribusi
baru, Kelola Data, Pengaturan, Resep, Setoran Kas detail.

- **Structure:** heading row → (figure band, where there is a headline figure) → one column of
  labelled sections → the primary action at the end of the flow, full width below 768 px.
- **Form:** a form, or a definition list where nothing is editable. Never a table for a single
  thing's attributes, never a card.
- **Components:** `FormField`, `Segmented`, `AmountField`, `NoticeRow`, `InlineConfirm`,
  `NavyBlock` (only on the three "how much?" sheets).
- **Responsive:** 360 — one column, `p-4`, fields full width, action full width and in the lower
  half. 768 — one column at `max-w-2xl`, left-aligned, fields full width, action left-aligned at
  its natural width. 1024 — same, `max-w-2xl`; a read-only summary beside the form in a second
  column where the sheet has one (Setor Kas, Setoran Kas detail). 1440 — unchanged; `max-w-2xl`
  stays, because a 1.400 px-wide form is worse, not better. Nothing is centred at any width.

### 12.3 A2 — Ledger (filters, one table, paging)

Used by: Riwayat (staff), Transaksi, Kelola Pengeluaran, Catatan Karyawan, Absensi Karyawan, Log
Aktivitas, Pengaturan › Pesan.

- **Structure:** heading row → branch scope rail (owner) → figure band (2–4 figures for the
  current scope) → filter row → result line → table → paging.
- **Form:** a **table**, because every row has the same attributes and rows are compared and
  scanned. Not cards. Column order puts the identifier first and the amount last, right-aligned.
- **Filters:** range presets as toggle buttons ("Hari ini", "Kemarin", "7 hari terakhir", "30
  hari terakhir", "Bulan ini") plus "Dari"/"Sampai" native date inputs, and the screen's own
  selects. Everything in the URL. An exact-match search field where FR-27 asks for one.
- **Paging:** 50 per page. "Sebelumnya" / "Berikutnya" (outline, `h-11`) with "Halaman {x} dari
  {y}" between them. Result line `aria-live="polite"`: "{n} {benda} · Menampilkan {a}–{b} dari
  {n}".
- **Responsive:** 360 — filters stack, presets in a sideways-scrolling row, dates side by side;
  the table becomes **stacked rows**, each a list item of `min-h-16` naming its values in words
  ("Total Rp 53.000") so nothing depends on column position; the row is the link to the detail.
  768 — the full table with its priority columns; filters in two rows; the header row sticky
  under the chrome. 1024 — all columns; where the screen has a detail, a split view: list
  `flex-1` and a `w-96` detail pane on the right with a left hairline, scrolling on its own, the
  selected record in the URL. 1440 — same inside `max-w-screen-xl`; detail pane `w-112`.
- **Column priority** (what drops first below 1024 px): the actor, then the branch code, then the
  note; the identifier, the time, the amount and the status never drop.

### 12.4 A3 — Register (list plus a detail or an edit form)

Used by: Master Produk, Bahan, Monitor Stok, Kelola Staff, Kelola Cabang, Promo, Setoran Kas,
Petty Cash's ledger.

- **Structure:** heading row with the primary action → branch scope rail where applicable →
  figure band → toolbar (search and up to two selects) → result line → table → the detail or
  form in a pane from 1024 px, on its own page below that.
- **Form:** table for the list; the detail is a **definition list** for attributes plus a form
  for what is editable, plus a ledger table where the record has history.
- **Create and edit:** the same form. Fields each have a visible label above, helper text below,
  and the limits from the FR tables in the helper text, in words. There is no delete anywhere in
  the product; where a visitor might look for it, the form says what to do instead ("Produk tidak
  bisa dihapus. Nonaktifkan bila tidak dijual lagi.").
- **Irreversible actions** (void, confirm a deposit, confirm a variance, distribute, deactivate)
  are an `InlineConfirm` in place: a heading that asks once, a sentence stating the consequence, a
  reason control where the FR requires one, then the confirming button (filled `danger` where the
  action destroys value, outline otherwise) and "Tidak jadi". Focus moves to the heading on open
  and back to the trigger on cancel. **No dialog anywhere in the product.**
- **Responsive:** as A2, plus: below 1024 px the form is its own page at `max-w-lg` with a
  "Kembali ke daftar" link; from 1024 px, while the pane is open the list drops its two lowest
  priority columns into the name cell.

### 12.5 A4 — Report (figures first, then breakdowns)

Used by: Dasbor, Laporan, Petty Cash.

- **Structure:** heading row → range and scope controls → **figure band** → "Perlu tindakan" or
  the arithmetic statement → breakdown sections, each a heading, an optional bar series and its
  table.
- **Figure band:** a row of figures set on the grid and separated by hairlines, **never boxed and
  never with an icon**. Where the screen has one headline figure it is the navy block, first in
  the row; the others are `text-2xl` with `pos-label` labels above.
- **Every breakdown states the question it answers** in its heading, in words: "Penjualan bersih
  per cabang", "Laba kotor dan HPP per cabang", "Pengeluaran per kategori".
- **Long pages** (Laporan) open with a "Di halaman ini" list of anchor links — a numbered list,
  because the sections are read in order.
- **Responsive:** 360 — one column; the navy block full width, then two figures side by side per
  row divided by hairlines; bars get their own line under the date and the value; tables keep
  their numeric columns and drop the lowest priority column into the row's first cell. 768 —
  figure band in one line (block 6 of 12, figures 3 + 3); breakdowns one column; two short tables
  side by side where both fit. 1024 — the grid of §13; chart height `h-64`. 1440 — the same grid
  inside `max-w-screen-xl`.

### 12.6 A5 — Counter (Kasir only)

Specified in full in §13.2. It is the only archetype with modes, the only one with a fixed
viewport-height layout, and the only one with keyboard shortcuts.

## 13. Screens

Twenty-nine specifications covering all 46 routes of architecture §7.3 plus the error boundary.
Each one gives the purpose, the dominant element, the content in priority order with its layout
form and the reason for it, the components, the states **beyond** §12.1, and the responsive
behaviour **beyond** its archetype.

### 13.1 Masuk — `/masuk` · A1 · anonymous · FR-1, FR-32, FR-37

**Purpose:** get a first-time visitor into one of five accounts with one tap, knowing what to
try. **Primary action:** "Masuk sebagai Staf — Cabang Sudut Dago". **Dominant element:** the
account rows.

Counter shell ground, no band (there is no branch yet): the mark and "Takar POS · oleh RYDESON"
sit at the top of the warm page, the sheet of accounts is white.

1. Identity: mark, `h1` "Takar POS" (`text-3xl`), under it "oleh RYDESON" (`text-sm`).
2. What this is, prose at a `max-w-prose` measure: "Ini aplikasi kasir dan operasi cabang buatan
   RYDESON untuk dicoba langsung. Usahanya, Kopi Sudut Pagi (Demo), punya empat cabang — dan
   semua datanya fiktif. Tidak ada pembayaran, pesan WhatsApp, atau unggahan Instagram yang
   sungguhan."
3. **Account rows** — list rows with hairlines on a white sheet, grouped by role under two
   `pos-label` headings, "PEMILIK" and "STAF CABANG". Not cards: each row is a title plus three
   facts and one action. Each row: role and branch (`text-base`, 700), one line on what to try,
   credentials as a two-row definition list (`Masuk`, `Kata sandi`, values `font-mono`,
   selectable), and the button.
   - Pemilik — "Lihat empat cabang dalam satu dasbor, lalu buka Laporan untuk laba dan margin." —
     "Masuk sebagai Pemilik" (primary).
   - Staf — one row per seeded branch — "Layani satu pelanggan: pilih tiga produk, tekan Bayar,
     lihat struknya." — "Masuk sebagai Staf — Cabang {Nama}" (primary on the first, outline on
     the rest).
   - The deactivated branch's account is the last row, in `ink-muted`, with the word "Nonaktif"
     (700) and no button, and the line "Akun ini sengaja dinonaktifkan supaya Anda bisa melihat
     keadaannya." — the one place the inactive state is demonstrated from outside.
   - Under the rows, `text-sm`: "Saran: mulai sebagai staf cabang, selesaikan satu penjualan,
     lalu masuk sebagai pemilik untuk melihat penjualan itu muncul di dasbor dan laporan."
4. Demo notice (`notice notice-sim`): "Apa pun yang Anda masukkan dihapus otomatis setiap jam.
   Reset berikutnya pukul {HH.mm} WIB."
5. Manual sign-in in a native `<details>`: summary "Masuk dengan mengetik nama akun dan kata
   sandi"; fields "Nama masuk", "Kata sandi"; button "Masuk".
6. Footer: "Dibuat oleh RYDESON" linking to the company website (URL from configuration). No
   contact details, no claims, no metrics.

**No photograph on this page**, deliberately: `/masuk` was the tightest LCP figure in revision 1
(2,48 s) and a hero image would be the generic answer to "too plain". The warm ground, the brown
heading area and the white account sheet carry it.

| State beyond §12.1      | Shown                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Signing in              | The pressed button reads "Sedang masuk…", `aria-busy`; every other button unavailable                                           |
| Wrong credentials       | Above the rows, `role="alert"`: "Gagal masuk. Nama akun atau kata sandi salah." Which field was wrong is never said. Input kept |
| Rate limited (FR-34)    | "Terlalu banyak percobaan masuk. Coba lagi dalam {n} detik." Buttons unavailable until then                                     |
| Account deactivated     | "Akun ini sudah tidak aktif. Coba akun lain di daftar." Nothing about which branch                                              |
| Branch deactivated      | "Cabang akun ini sudah tidak aktif, jadi akun ini tidak bisa masuk."                                                            |
| Session expired         | Above the rows: "Sesi Anda sudah berakhir. Masuk lagi untuk melanjutkan. Pesanan di perangkat ini tetap tersimpan."             |
| Session no longer valid | "Akun ini sudah tidak berlaku untuk cabang tersebut. Pesanan yang sedang disusun dibuang."                                      |
| Signed out              | "Anda sudah keluar."                                                                                                            |
| Already signed in       | No page: redirect to the role's home                                                                                            |
| Reset time unknown      | Item 4's sentence ends after "setiap jam."                                                                                      |

**Responsive beyond A1:** 1024 and 1440 — a 12-column grid at `max-w-6xl`: items 1, 2, 4, 6 in
columns 1–5 and items 3, 5 in columns 7–12, so the five account rows are the first thing on the
right and the reading matter is on the left. Nothing centred. At 360 the first "Masuk sebagai
Staf" button is within the first viewport height.

### 13.2 Kasir — `/kasir` · A5 · staff (own branch), owner (any branch) · FR-4 to FR-20, FR-37, FR-56

**Purpose:** complete a sale at one branch. **Dominant element:** the total at the foot of the
order tray. **Primary action:** the Pay button under it, which never moves.

#### 13.2.1 Modes

Two panes plus the tray's foot. The pane contents change with the mode; the foot and its button
do not move.

| Mode         | Left pane                          | Right pane (the slip)             | Foot label → amount                                          | Pay button                                                        |
| ------------ | ---------------------------------- | --------------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- |
| `pesanan`    | The board                          | Editable order lines, summary     | TOTAL → total                                                | "Bayar"                                                           |
| `diskon`     | Discount panel                     | Order lines, read-only            | TOTAL → total with the previewed discount                    | "Terapkan diskon"                                                 |
| `promo`      | Promo panel (FR-56)                | Order lines, read-only            | TOTAL → total with the previewed promo discount              | "Terapkan promo"                                                  |
| `pembayaran` | Payment panel                      | Order lines, read-only            | TOTAL → total                                                | "Selesaikan penjualan" (Tunai) / "Tandai lunas (simulasi)" (QRIS) |
| `selesai`    | The board under a confirmation row | The receipt of the sale just made | KEMBALIAN → change (Tunai) / LUNAS · QRIS (SIMULASI) → total | "Transaksi baru"                                                  |
| `cabang`     | Branch chooser (owner only)        | Hidden                            | No block                                                     | —                                                                 |

Layout forms and why: products are chosen by **recognition** from a set of about 34 and now carry
photographs, so a **ruled grid of tiles** — the one grid in the product, and the reason the
"avoid a card grid for every list" row is satisfied (§19). The order is a short sequence of
same-shaped rows whose amounts are compared, so **list rows on a slip** with right-aligned
figures. Payment is one thing to do, so a **form with a keypad** in the content flow, never a
dialog. The promos active today are two or three items each identified by a title and terms, so
**list rows with the terms as prose**, not tiles.

#### 13.2.2 Wireframe — tablet landscape 1024 × 768, mode `pesanan`

```
+----------------------------------------------------------------------------------------------+
| Demo — data simulasi · Reset berikutnya 14.00 WIB                                       h-8  |
+----------------------------------------------------------------------------------------------+
| [R] Takar POS   KOPI SUDUT PAGI (DEMO)                       ID EN  [ Akun ]            h-12 | brown
| Kasir  Riwayat  Stok Harian  Setor Kas  Pengeluaran  Klaim Promo  Absensi               h-12 | brown
| =====                                                                                        |
+----------------------------------------------------------------------------------------------+
| Kasir — Cabang Sudut Dago                                                      (warm ground) |
+-----------------------------------------------------------+----------------------------------+
| [ Cari nama atau SKU                              F2 ]    | PESANAN · 3 barang   [Kosongkan] | h-12
| Semua  Kopi  Non-Kopi  Teh  Makanan  Roti & Camilan  Kemasan                                 |
| =====                                                     +----------------------------------+
+--------------+--------------+--------------+--------------+ Es Kopi Susu     [−] 2 [+]       |
| [photo    ]  | [photo    ]  | [photo    ]  | [photo    ]  | Rp 18.000            Rp 36.000   |
| [       ×2]  | [         ]  | [         ]  | [         ]  +----------------------------------+
| Es Kopi Susu | Americano    | Es Kopi Gula | Cappuccino   | Croissant        [×] 1 [+]       |
| Rp 18.000    | Rp 20.000    | Aren         | Rp 24.000    | Mentega              Rp 18.000   |
|              |              | Rp 20.000    |              | Rp 18.000 · Sisa 3               |
+--------------+--------------+--------------+--------------+----------------------------------+
| [photo    ]  | [45° mark ]  | [photo    ]  | [photo    ]  |                                  |
| [         ]  | [         ]  | [         ]  | [         ]  |       (lines scroll here)        |
| Caffe Latte  | Teh Tarik    | Es Teh Manis | Donat Gula   |                                  |
| Rp 25.000    | Rp 15.000    | Rp 8.000     | Rp 9.000     |                                  |
|              |              |              | Sisa 4       +----------------------------------+
+--------------+--------------+--------------+--------------+ Subtotal             Rp 62.000   |
|   (the board scrolls inside this pane only)               | [ Tambah diskon ] [ Pakai promo ]|
|                                                           +==================================+
|                                                           | TOTAL                            |
|                                                           | Rp 62.000                        |
|                                                           | [          Bayar          F9 ]   |
+-----------------------------------------------------------+==================================+
  left pane: warm ground, white board sheet                   slip: white, w-96; block navy
```

Prices and names are the seeded catalogue (`src/features/demo/seed/catalog.ts`); the `45° mark`
cell is TEH-002, one of the six without a photograph.

#### 13.2.3 Wireframe — phone 360 px, mode `produk`

```
+--------------------------------------+
| Demo — data simulasi · Reset 14.00   | h-6, sticky
+--------------------------------------+
| [R] Takar POS   ID EN [Menu] [Akun]  | h-14, brown
+--------------------------------------+
| Kasir —                              |
| Cabang Sudut Dago                    | h1 text-2xl, warm, scrolls away
+--------------------------------------+
| [ Cari nama atau SKU               ] | h-12, sticky
| Semua  Kopi  Non-Kopi  Teh  Makan >  | h-12, sticky, scrolls sideways
+------------------+-------------------+
| [ph] Es Kopi  ×2 | [ph] Americano    |
|      Susu        |                   | h-28 each
|      Rp 18.000   |      Rp 20.000    |
+------------------+-------------------+
| [ph] Es Kopi     | [ph] Cappuccino   |
|      Gula Aren   |                   |
|      Rp 20.000   |      Rp 24.000    |
+------------------+-------------------+
|       (the page scrolls)             |
+======================================+
| 3 barang · Lihat pesanan  [  Bayar ] | h-16, fixed, navy
| Rp 62.000                            |
+======================================+
```

#### 13.2.4 The board

1. **Search** — `<input type="search">` on a tall white pill (`h-14`, `--pos-radius-group`,
   `--pos-lift`, a `--pos-control-border` edge so the field's boundary meets 1.4.11), with the
   `F2` key hint in a quiet chip at its right on pointer devices. Accessible name "Cari produk", placeholder
   "Cari nama atau SKU", a 48 px "Hapus pencarian" button when not empty. Case-insensitive match
   on name or SKU from 2 characters, over the catalogue already in memory — **no request per
   keystroke** (FR-5). One character: "Ketik minimal 2 huruf." Typing selects "Semua"; choosing a
   category clears the query. `Enter` adds the first match, clears the query, keeps focus.
2. **Categories** — large rounded menu buttons (`aria-pressed`), `min-h-12`, `text-base` 700:
   "Semua" then the categories in `sort_order`. The chosen one is a **navy pill** with
   `--pos-lift-pill`. From 1152 px they stand in a rail down the left of the board, level with
   the search field, as the design board draws them; below that they are a scrolling row between
   the search field and the tiles. Categories with no active product at this branch are not shown
   — which is how the seeded empty category "Menu Musiman" behaves here while still existing on
   the owner's side.
3. **The board** — tiles floating on the ground with a `3` gap, no sheet behind them. CSS grid,
   `repeat(auto-fill, minmax(7.5rem, 1fr))` from 768 px and `repeat(2, minmax(0, 1fr))` below it.
   Only this region scrolls from 768 px.

**Product tile** — a `<button>`, `--pos-radius-tile`, `surface`, `--pos-lift`, `min-h-36`,
`p-3`, everything centred. One anatomy at every width: the photograph is a 72 px **circle** with
`--pos-lift-photo` under it, then the name, then the price and the stock wording pinned to the
foot so a row of tiles agrees on where its figures are.

| Part        | Style                                                                     | Content                                      |
| ----------- | ------------------------------------------------------------------------- | -------------------------------------------- |
| Photograph  | §10.2, `size-18` clipped to a circle, `alt=""` — the name is beside it    | `products/sm/<sku>.webp` or `tanpa-foto.svg` |
| In-cart tag | `text-sm` 700, white on `accent`, a `rounded-full` badge at the top right | `×{qty}`                                     |
| Name        | `text-base`, 700, `ink`, 2-line clamp                                     | Full name in the accessible name             |
| Price       | `pos-num`, `text-sm`, `ink`                                               | `Rp 18.000`                                  |
| Stock       | `text-sm`; tracked products only                                          | Below the price                              |

| Stock condition (tracked)      | Text       | Style                  | Tile                                                                                                                                                                                           |
| ------------------------------ | ---------- | ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Above threshold                | `Stok {n}` | `ink-muted`, 400       | Normal                                                                                                                                                                                         |
| At or below threshold, above 0 | `Sisa {n}` | `--pos-stock-low`, 700 | Normal                                                                                                                                                                                         |
| 0                              | `Habis`    | `--pos-stock-out`, 700 | The tile lies flat on the ground — ground fill, no lift — name and price `ink-muted`, `aria-disabled="true"`, focusable, does not flash. The photograph stays: it still identifies the product |

Revision 1 shipped "Stok {n}" where the plan asked for "Sisa {n}" at or below threshold (QA open
item 7). The three words are **required**, because they are what carries the stock state for
anyone who cannot see the colour difference.

Accessible name: "{nama}, {harga}" + ", stok {n}" / ", sisa {n}" / ", stok habis" + ", {qty} di
pesanan".

**Interaction.** Press → the tile scales to 96% for as long as it is held (120 ms, `ease-out`),
then carries a 3 px **navy** ring for 120 ms; quantity +1 (or a new line at the end of the
slip), the badge updates, polite announcement. A tile already in the order keeps a 3 px **blue**
ring, so the momentary confirmation and the standing state never read alike — and neither is
carried by colour alone, because the badge states the quantity.
Activating a "Habis" tile changes nothing and announces "Stok {nama} habis." Activating a tile
whose order quantity already equals the known branch stock: no change, and the slip line shows
"Stok tersedia hanya {n}." Activating a tile in mode `selesai` starts a new order with that
product. **No photograph zooms, lifts, fades in or reveals on scroll.**

In mode `selesai` a confirmation row (`min-h-12`, bottom hairline) sits above the search:
"Penjualan No. {nomor} tersimpan." (`success`, 700, `tabindex="-1"` to receive focus), then in
`text-sm`: "Demo:" (`--pos-sim`, 700) "lihat penjualan ini dari sisi pemilik —" link "Ganti
peran". For an owner selling, the hint reads "lihat penjualan ini di" link "Dasbor".

#### 13.2.5 The order tray

From 768 px the slip and its foot are **one white card** — `--pos-radius-sheet`,
`--pos-lift-tray`, the deepest shadow on the screen, inset from the window by `4` — at 21 rem
from 768 px, 24 rem from 1024 and 27 rem from 1280. Below 768 px the slip is a full-width pane
and the foot is the fixed bottom bar of §11.1.

Header `min-h-14`: `h2` "Pesanan" (`text-xl`, 800) with "· {n} barang" beside it in `text-sm`,
and at the right a text button "Kosongkan" (`min-h-12`, only with lines). "Kosongkan" empties the order at once and shows "Pesanan
dikosongkan." with "Urungkan", which stays until the next change. No dialog.

**Order line** — a list item with a bottom hairline:

- From 1024 px, one row, `min-h-16`: [name (600, 2-line clamp) over unit price (`text-sm`,
  `ink-muted`, plus "· Sisa {n}" for a tracked product at or below threshold)] [stepper] [line
  total, `pos-num`, right-aligned, `min-w-24`].
- Below 1024 px, two rows: name and line total first; unit price and stepper second.
- No photograph on the slip, although the design board draws one: at 1024 px the tray is 384 px
  wide and a 48 px circle plus its gap leaves the name 80 px, which truncated "Americano". The
  figures win the width. Recorded as a deliberate departure from the board.

**Stepper** — three adjoining 48 px controls with `--pos-control-border`. Decrease "−" ("Kurangi
{nama}"), which becomes "×" ("Hapus {nama} dari pesanan") at quantity 1; the quantity as
`<input inputmode="numeric">`, `w-12`, centred, `pos-num` ("Jumlah {nama}"), 1–99, arrows ±1,
empty or 0 on blur restores the previous value; increase "+" ("Tambah {nama}"), `aria-disabled` at
99 or at the known branch stock. Limit message under the line, `text-sm`, `--pos-stock-low`:
"Stok tersedia hanya {n}." / "Maksimal 99 per produk."

In `diskon`, `promo` and `pembayaran` the stepper becomes plain text `{qty} ×` and the header
button reads "Ubah pesanan".

**Summary** above the foot, `text-sm`, label left and `pos-num` right:

- "Subtotal" — always.
- The reduction slot — **one** of a discount or a promo, never both (FR-7). Empty: two
  **dashed** buttons (2 px dashed `--pos-control-border`, `--pos-radius-control`, `min-h-12`;
  the dashed edge is the control's only boundary, so it takes the 3:1 colour rather than the
  lighter one the board draws), "Tambah
  diskon" (`F4`) and "Pakai promo" (`F6`) — the boards' mark for "an action that is offered but
  not yet filled in" — both unavailable while the order is
  empty, and "Pakai promo" also unavailable with the text "Tidak ada promo aktif untuk cabang ini
  hari ini." when there is none. Applied: "Diskon 15%" or "Promo {nama}" with `− Rp 7.950` and
  text buttons "Ubah" and "Hapus".
- "Pajak {n}%" with its amount — only when tax is on **for this branch** (FR-36).

**The foot** — part of the tray's card, `px-4 pb-4`. A **2 px dashed rule** in `line-strong`
runs above it; under the rule the label ("Total", then "Kembalian" or "Dibayar QRIS") in 700
`ink-muted` at the left and the amount at the right in `.pos-total` — 40 px, weight 900,
`-0.025em`, tabular, in `ink`. Then the **Pay** button: full width, `h-16`, `--pos-radius-tile`,
white on `accent`, sitting on a 4 px solid `blue-700` bottom edge under `--pos-lift-action`, and
travelling 4 px down onto that edge when pressed. The `F9` hint sits at its right on fine
pointers **and only from 768 px** (the hint overlapped the label at 640 px in revision 1 — QA
defect D-2). Unavailable: `surface-muted` with `ink-muted`, no edge, no travel,
`aria-disabled="true"` and `aria-describedby` pointing at the reason. The button ignores
activation for 300 ms after its label changes, so a double tap on "Bayar" cannot also confirm
the sale.

On a phone the same foot is the fixed bottom bar: the label and amount become one button that
opens the order ("3 barang · Lihat pesanan" over the total), with Pay beside it at `min-w-32`,
and the total drops to 24 px.

**Empty slip:** "Pesanan masih kosong. Ketuk produk di sebelah kiri untuk menambahkannya." (below
768 px: "Ketuk produk untuk menambahkannya.")

#### 13.2.6 Discount panel (`diskon`), promo panel (`promo`), payment panel (`pembayaran`)

**Discount** — header `h-12` with `h2` "Diskon" and "Kembali ke pesanan" (`Esc`). Type as a
two-segment radio group (`h-12`): "Persen (%)" default, "Rupiah (Rp)". "Nilai diskon" as an
`AmountField` (`h-14`, `text-2xl`, `inputmode="none"`, clear button). Quick values for percent:
`5%`, `10%`, `15%`, `20%` (`h-12`). Keypad. Preview, `aria-live="polite"`: "Potongan Rp 7.950 ·
Total menjadi Rp 54.050". Errors: "Diskon paling besar 100%." / "Diskon tidak boleh melebihi
subtotal {Rp}." / "Isi nilai diskon lebih dulu." The previously applied discount survives until a
valid one replaces it; if the order later shrinks below a rupiah discount, the discount is removed
and the slip says "Diskon dihapus karena melebihi subtotal."

**Promo** — header `h-12` with `h2` "Promo aktif hari ini" and "Kembali ke pesanan". **List rows**
(a title plus terms): promo name (`text-base`, 700), terms as prose (`text-sm`, up to 500
characters, wrapping, never clamped), the rule in words ("Potongan 15%" / "Potongan Rp 5.000"),
"Berlaku {tanggal}–{tanggal}", and "Klaim {dipakai} dari {maksimum}". The row is a radio
(`h-full`, `min-h-16`); the selected one carries a 4 px `accent` left rule and weight 700 —
a rule and not a fill, so the state never rests on colour alone (§6.4). Preview and the step button
"Terapkan promo". Under the list, `text-sm`: "Satu penjualan hanya bisa memakai satu promo atau
satu diskon, tidak keduanya." Where two promos overlap for this branch, that sentence is the
answer to flow 8 1b. Refusal (FR-56) shows the reason in words at the top of the panel: "Promo ini
sudah mencapai batas {n} klaim." / "Promo ini tidak berlaku untuk cabang ini." / "Promo ini sudah
lewat masa berlakunya." / "Promo ini sudah dinonaktifkan." — the promo is dropped from the order
and the order is otherwise untouched.

**Payment** — header `h-12` with `h2` "Pembayaran" and "Kembali ke pesanan" (`Esc`). Method as a
two-segment radio group: "Tunai" default, "QRIS (simulasi)".

_Tunai:_ "Uang diterima" (`AmountField`, `Rp` adornment, autofocused, maximum Rp 100.000.000 with
"Paling banyak Rp 100.000.000."); quick amounts (`h-12`, `pos-num`): "Uang pas" then the three
smallest distinct values above the total among the next multiples of Rp 5.000, 10.000, 20.000,
50.000 and 100.000; keypad; result line `aria-live="polite"` with the label `text-sm` and the
value `text-2xl` `pos-num` — "Kembalian {Rp}" (`ink`) when covered, "Kurang {Rp}" (`danger`) when
not, with the step button described as "Uang diterima kurang Rp {n}.", and "Masukkan uang diterima
atau pilih nominal." when empty. Total Rp 0: the field shows `Rp 0`, quick amounts and keypad are
hidden, "Tidak ada yang perlu dibayar.", and the step button is available.

_QRIS (simulasi):_ a `size-48` square with a dashed 2 px `--pos-sim` border and **no pattern of
any kind inside** — nothing that could be mistaken for a scannable code — containing "QRIS
(simulasi)" (700, `--pos-sim`) and "Bukan kode pembayaran. Tidak ada yang perlu dipindai." Beside
it: "Pembayaran non-tunai di demo ini hanya dicatat. Tidak ada uang yang berpindah." Step button
"Tandai lunas (simulasi)". No amount entry.

Inside the pane: two columns at 1024 and 1440 (`gap-6`) — method, amount, quick amounts and
result on the left, keypad (`w-64`) on the right; one column at 768 and below, in the order
listed. While saving: step button "Menyimpan…", `aria-busy`, every control in both panes
unavailable, no overlay.

#### 13.2.7 Branch chooser (`cabang`, owner only)

`/kasir` without `?cabang=` in an owner session: the board is replaced by `h2` "Pilih cabang untuk
mulai menjual" and **list rows**, one per active branch — name, code (`font-mono`), city, and
"{n} produk dilacak di cabang ini" — each row a `min-h-16` link to `/kasir?cabang={id}`. The `h1`
reads "Kasir — pilih cabang"; no block is shown. Inactive branches appear in `ink-muted` with the
word "Nonaktif" and no link (FR-38: a deactivated branch accepts no new sale).

With a branch chosen, the `h1` reads "Kasir — Cabang {Nama}", a `NoticeRow` says "Anda menjual
sebagai Pemilik di Cabang {Nama}. Penjualan ini tercatat di cabang tersebut.", and a text button
"Ganti cabang" sits beside the `h1`. Pressing it with a non-empty order opens an `InlineConfirm`:
"Ganti cabang akan mengosongkan pesanan ini. Pesanan belum tersimpan." with "Ya, ganti cabang"
and "Tidak jadi".

#### 13.2.8 Receipt (slip in mode `selesai`; reused by `/riwayat/[id]` and `/transaksi/[id]`)

Header `h-12`: `pos-label` "STRUK" and an outline button "Cetak struk". Body, `text-sm`, in FR-19
order:

1. "Kopi Sudut Pagi (Demo)" (`text-base`, 700), then "Cabang {Nama} ({KODE})".
2. Definition rows: "No." {nomor} (`font-mono`) · "Waktu" {tanggal, jam} WIB · "Dilayani"
   {nama tampilan} ({peran}).
3. If void: a bordered line in `danger`: "DIBATALKAN — {alasan}, {tanggal dan waktu}, oleh
   {peran}".
4. Lines: name on one row; `{qty} × Rp 18.000` left and the line total right on the next.
5. "Subtotal"; "Diskon {n}%" or "Promo {nama}" with `− Rp …` (only if any); "Pajak {n}%" (only if
   any); "Total" (700, `text-base`).
6. "Tunai" or "QRIS (simulasi)" with the amount received; "Kembalian".
7. A bordered line in `--pos-sim`: "Data simulasi — bukan bukti pembayaran yang sah".

**No HPP, cost, profit or margin appears on a receipt in any role** (FR-19, FR-41).

**Print (NFR-11):** a print stylesheet shows the receipt body only; `--pos-print-ink` on white —
text, every rule and the two bordered lines — so nothing prints in brand navy (QA finding 6);
`80mm` maximum width with `4mm` padding, at the top left of an A4 page; `12pt` body; long names
wrap and nothing is clamped; no background, no photograph.

#### 13.2.9 Phone flow (below 768 px)

Modes become full-screen steps; the navy bar stays fixed at the bottom (`h-16` plus
`env(safe-area-inset-bottom)`) and replaces the tab bar (§11.1).

| Step         | Screen                                                                                             | Bar: left                                                                      | Bar: step button (`h-12`, `min-w-32`) |
| ------------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------- |
| `produk`     | Band, `h1`, sticky search and categories, 2-column board; the page scrolls                         | A button: "{n} barang · Lihat pesanan" (`text-xs`) over the total (`text-2xl`) | "Bayar"                               |
| `pesanan`    | Step header "Pesanan" with "Kembali"; the slip (two-row lines), summary, the two reduction buttons | "TOTAL" over the total                                                         | "Bayar"                               |
| `diskon`     | Step header "Diskon" with "Kembali"; one column                                                    | "TOTAL" over the previewed total                                               | "Terapkan"                            |
| `promo`      | Step header "Promo" with "Kembali"; the promo rows                                                 | "TOTAL" over the previewed total                                               | "Terapkan"                            |
| `pembayaran` | Step header "Pembayaran" with "Kembali"; `<details>` "{n} barang · Lihat rincian"; the panel       | "TOTAL" over the total                                                         | "Selesaikan" / "Tandai lunas"         |
| `selesai`    | "Penjualan No. {nomor} tersimpan."; "Cetak struk"; the receipt; the demo hint                      | "KEMBALIAN" over the change, or "LUNAS · QRIS (SIMULASI)" over the total       | "Transaksi baru"                      |

From `pesanan` onward the brown band is replaced by the step header (`h-12`) to give the height to
the task; the demo strip stays. The payment step may scroll a little on a short phone; the bar
with the total and the step button never scrolls. This is the "usable, not equal" phone layout:
reviewing the order is one tap away instead of always visible.

#### 13.2.10 Keyboard operation

| Key                     | Where                                | Effect                                                                       |
| ----------------------- | ------------------------------------ | ---------------------------------------------------------------------------- |
| `F2`                    | Kasir, modes `pesanan` and `selesai` | Focus the search field                                                       |
| `Enter`                 | Search field                         | Add the first match, clear the query, stay in the field                      |
| Arrow keys              | The board                            | Move between tiles (the board is one tab stop with roving focus)             |
| `Enter` / `Space`       | A tile                               | Add one                                                                      |
| `ArrowUp` / `ArrowDown` | A quantity field                     | ±1                                                                           |
| `F4`                    | `pesanan`                            | Open the discount panel                                                      |
| `F6`                    | `pesanan`                            | Open the promo panel (ignored when no promo is active for this branch today) |
| `F9`                    | Any mode                             | Activate the step button, with the same availability rules                   |
| `Enter`                 | An amount or discount field          | Activate the step button if available                                        |
| Digits, `Backspace`     | An amount or discount field          | Type into the field; the on-screen keypad mirrors it                         |
| Arrow keys              | A radio group (method, type, promo)  | Change the selection — native radio behaviour                                |
| `Esc`                   | `diskon`, `promo`, `pembayaran`      | Back to `pesanan`; in the search field, clear it                             |
| `Enter` or `F9`         | `selesai`                            | "Transaksi baru", focus to the search field                                  |
| `Ctrl/Cmd + P`          | `selesai`, any sale detail           | Browser print; the output is the receipt only                                |

Only function keys and keys scoped to a focused field, so there is no single-character global
shortcut (WCAG 2.1.4). Hints (`F2`, `F4`, `F6`, `F9`) are shown as `text-xs` key labels only under
`(hover: hover) and (pointer: fine)` **and** from 768 px.

#### 13.2.11 States beyond §12.1

| State                                          | Shown                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Catalogue loading                              | The board skeleton of §11.3. The slip and block render normally with any restored order; the step button unavailable                                                                                                                                                                                                                                                                                                                                                                 |
| Catalogue failed                               | In the left pane: "Gagal memuat daftar produk cabang ini. Periksa koneksi, lalu coba lagi." plus "Muat ulang". A restored order stays visible                                                                                                                                                                                                                                                                                                                                        |
| No active products at this branch              | "Belum ada produk aktif." Staff: "Pemilik dapat menambahkannya di Master Produk." Owner: link "Buka Master Produk"                                                                                                                                                                                                                                                                                                                                                                   |
| Search without result                          | "Tidak ada produk yang cocok dengan “{kata}”." plus "Hapus pencarian"                                                                                                                                                                                                                                                                                                                                                                                                                |
| Empty order                                    | The empty-slip text; block `Rp 0`; "Bayar" unavailable                                                                                                                                                                                                                                                                                                                                                                                                                               |
| One line / 50 lines                            | Lines scroll inside the slip between the header and the summary; the summary and block stay. At 50: "Satu pesanan paling banyak 50 jenis produk."                                                                                                                                                                                                                                                                                                                                    |
| Order restored (FR-37)                         | A line at the top of the slip until the next change: "Pesanan sebelumnya dipulihkan."                                                                                                                                                                                                                                                                                                                                                                                                |
| Stock limit while editing (flow 1 2b/3a)       | Quantity stays at the maximum; under the line "Stok tersedia hanya {n}."                                                                                                                                                                                                                                                                                                                                                                                                             |
| Out of stock at this branch (2a)               | The "Habis" tile                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Cash short (6a)                                | "Kurang Rp …"; the step button unavailable with that reason                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Insufficient branch stock at confirmation (7a) | Back to `pesanan`. `role="alert"` at the top of the slip: "Penjualan belum tersimpan. Stok di cabang ini tidak cukup untuk {n} produk." Each affected line gets a 4 px `danger` left rule and, under it, "Stok tersedia {n}." with a button "Jadikan {n}", or "Stok habis." with "Hapus dari pesanan". Board stock updates. "Bayar" stays unavailable until no line is flagged                                                                                                       |
| Double submit (7b)                             | Nothing extra: the receipt of the one stored sale                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Order out of date (7c)                         | Back to `pesanan`. `role="alert"`: "Penjualan belum tersimpan. Pesanan diperbarui karena data produk berubah. Periksa lagi, lalu tekan Bayar." followed by one item per change: "Harga {nama} berubah dari {Rp} menjadi {Rp}." / "{nama} sudah tidak dijual dan dihapus dari pesanan." / "Pengaturan pajak cabang ini berubah." **All changes are listed in one list, built once** — revision 1's defect D-1 was two handlers each writing the list and the second erasing the first |
| Promo refused (4b)                             | The reason in words, the promo removed, the order unchanged (§13.2.6)                                                                                                                                                                                                                                                                                                                                                                                                                |
| Session expired (7d)                           | Redirect to `/masuk?alasan=sesi-berakhir`; the order stays on the device and is restored after signing in as the same account at the same branch                                                                                                                                                                                                                                                                                                                                     |
| Account moved or deactivated (7e)              | Redirect with "Akun ini sudah tidak berlaku untuk cabang tersebut."; the order is discarded and the message says so                                                                                                                                                                                                                                                                                                                                                                  |
| Connection lost or 5xx (7f)                    | Stays in `pembayaran`. `role="alert"`: "Penjualan belum terkonfirmasi. Periksa koneksi, lalu tekan Coba lagi. Pesanan tidak hilang dan tidak akan tercatat dua kali." The step button reads "Coba lagi" and reuses the same sale id                                                                                                                                                                                                                                                  |
| Rate limited / sales cap (7g)                  | "Terlalu banyak penjualan dalam waktu singkat. Coba lagi dalam {n} detik." / "Batas penjualan demo untuk jam ini sudah tercapai. Data direset pukul {HH.mm} WIB." Order kept                                                                                                                                                                                                                                                                                                         |
| Branch deactivated mid-order                   | `role="alert"`: "Cabang ini sudah dinonaktifkan, jadi penjualan baru tidak bisa disimpan." Order kept, step button unavailable                                                                                                                                                                                                                                                                                                                                                       |
| Device offline                                 | A line under the chrome: "Tidak ada koneksi internet. Pesanan tetap bisa disusun; pembayaran perlu koneksi."                                                                                                                                                                                                                                                                                                                                                                         |
| Permission                                     | Does not occur: both roles may use Kasir (§8.5). The owner without a branch gets mode `cabang`                                                                                                                                                                                                                                                                                                                                                                                       |
| Awkward data                                   | A 60-character name: 2–3-line clamp on the tile, full on the slip and the receipt. A product with no photograph: the §10.4 tile. One product in a category: a single tile, the rest of the row unruled. Tax on for this branch only: the "Pajak" row appears in the summary, the payment panel and the receipt. A total above Rp 10.000.000: the block amount steps down                                                                                                             |

#### 13.2.12 Responsive

| Width    | Layout                                                                                                                                                                                                                          |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **360**  | The phone flow. One column; board 2 columns of `h-28` tiles; the page scrolls under the sticky search and categories; the fixed navy bar replaces the tab bar; modes are full-screen steps                                      |
| **768**  | Two panes at viewport height, no page scroll (also 768 × 1024 portrait). Left pane `flex-1` (448 px): board 3 columns of `h-40` tiles. Slip `w-80` (320 px): two-row order lines. Discount, promo and payment panels one column |
| **1024** | Left pane 640 px: board 4 columns. Slip `w-96` (384 px): one-row order lines. Payment panel two columns. Key hints on fine pointers                                                                                             |
| **1440** | Left pane 992 px: board 6 columns. Slip `w-112` (448 px). The panels keep `max-w-2xl`, left-aligned in the pane. Full-bleed; no centred container                                                                               |

`100dvh` throughout, so a mobile browser's bars cannot push the block off screen. Fit check at
1024 × 768, calculated not rendered: chrome 32 (strip) + 48 (band row 1) + 48 (band row 2) + 56
(heading row) = 184 px, leaving 584; the slip holds header 48 + summary 88 + block 156 = 292,
leaving about 290 px for four one-row lines before the lines scroll. Revision 1 had 610 px here;
the brown band's second row and the visible `h1` cost 96 px, which is the price of 16 menus'
worth of navigation and the LCP anchor. **Measure it.**

### 13.3 Riwayat Transaksi — `/riwayat`, `/riwayat/[id]` · A2 · staff, own branch · FR-27, FR-19

**Purpose:** answer a customer's question about an earlier sale at this branch. **Dominant
element:** the list. **Primary action:** open a sale.

`h1` "Riwayat Transaksi — Cabang {Nama}". Figure band: "Penjualan hari ini" (count) and "Nilai
hari ini" (`Rp`) — **no cost, profit or margin anywhere** (FR-41). Filters: range presets and
dates, status select ("Semua", "Selesai", "Dibatalkan"), and "Cari nomor penjualan" (exact match).
**No branch filter and no branch column**: there is only one branch in this session. Table: "No."
(mono), "Waktu", "Total" (right), "Metode", "Status" ("Selesai" in `ink-muted`; "Dibatalkan" in
`danger` 700 with the row's total struck through and the accessible text "dibatalkan"). The row is
a link to the detail, which is the receipt component — **with no void control** (§8.5).

States beyond §12.1: a sale number that exists at another branch → the "Tidak ditemukan" page with
"Penjualan nomor {nomor} tidak ditemukan." and nothing that reveals another branch holds it
(FR-41). A direct `POST` to void from this session → refused; no control is rendered.

### 13.4 Stok Harian — `/stok-harian` · A1 · staff, own branch · FR-47

**Purpose:** report what is on the shelf today. **Dominant element:** the count sheet. **Primary
action:** "Kirim hitungan hari ini".

`h1` "Stok Harian — Cabang {Nama}". Under it: "Hitungan Anda tidak mengubah stok tercatat. Selisih
dikirim ke pemilik untuk dikonfirmasi." — which is FR-47's rule stated before the work, not after
it fails.

**Form:** a **form table** of one row per tracked item, because every row has the same two
numbers and they are compared down the column. Columns: "Produk" (name, SKU in mono beneath),
"Stok tercatat" (right, `pos-num`), "Hitungan Anda" (a `w-24 h-12` numeric input,
`inputmode="numeric"`, labelled "Hitungan {nama}"), "Selisih" (computed live, signed, `aria-live="polite"`,
blank until a count is entered). Items at or below threshold are listed first, which puts the ones
most likely to be wrong at the top. No photographs: this is a counting sheet.

| State beyond §12.1             | Shown                                                                                                                                                                   |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing tracked at this branch | "Belum ada produk yang stoknya dilacak di cabang ini."                                                                                                                  |
| Field invalid (flow 2 2a)      | "Hitungan harus bilangan bulat dari 0 sampai 9.999." under that field; the other counts are kept                                                                        |
| A count missing                | "Isi hitungan untuk {n} produk lagi." at the submit button, which stays `aria-disabled` with that reason                                                                |
| Submitted                      | The sheet becomes read-only with `role="status"`: "Hitungan {tanggal} terkirim. {n} selisih menunggu konfirmasi pemilik." and the variance rows listed with their signs |
| Already submitted today (2b)   | The submitted sheet, read-only, with "Hitungan untuk {tanggal} sudah dikirim pukul {HH.mm} WIB. Hitungan baru bisa dikirim setelah pemilik menindaklanjutinya."         |
| A variance was rejected        | At the top: "Pemilik menolak {n} selisih pada {tanggal}. Stok tidak berubah." — the branch sees the decision (FR-47)                                                    |

**Responsive:** 360 — one item per block, `min-h-24`: name and SKU on line 1, "Stok tercatat {n}"
left and the input right on line 2, the difference under it. 768 and up — the four-column table,
`max-w-3xl`, the submit button left-aligned under it; the header row sticky.

### 13.5 Pengeluaran — `/pengeluaran` · A1 + A2 · staff, own branch · FR-48, FR-49

**Purpose:** record money spent at this branch. **Dominant element:** the form. **Primary
action:** "Simpan pengeluaran".

`h1` "Pengeluaran — Cabang {Nama}". Figure band: "Kas kecil cabang ini" (balance, `text-2xl`) and
"Pengeluaran hari ini" (sum). Form: "Tanggal" (read-only, today in WIB, with "Tanggal diambil dari
jam server."), "Kategori" (select, the seven fixed values), "Jumlah" (`AmountField`, helper "Rp 1
sampai Rp 50.000.000."), "Sumber" (two-segment radio: "Dari kasir" / "Dari kas kecil"), "Catatan"
(text, 0–200, helper with the FR-23 character rule). Below: today's expenses at this branch as a
table — "Waktu", "Kategori", "Sumber", "Jumlah" (right), "Catatan" — **read-only for staff**, with
one line stating it: "Pengeluaran yang sudah dicatat hanya bisa diubah oleh pemilik."

States beyond §12.1: petty cash would go below zero (flow 2 3a) → at the "Jumlah" field, "Kas
kecil cabang ini hanya Rp {n}. Kurangi jumlah atau pilih sumber “Dari kasir”."; amount or
category invalid (3b) → field messages; saved → `role="status"` "Pengeluaran Rp {n} tersimpan." and
the figure band and table update.

### 13.6 Setor Kas — `/setor-kas` · A1 · staff, own branch · FR-50, FR-51

**Purpose:** hand the day's cash over and know it was received. **Dominant element:** the navy
block with expected cash. **Primary action:** "Kirim setoran".

`h1` "Setor Kas — Cabang {Nama}". The screen is the arithmetic of FR-50, shown before the field,
as a **definition list** (attributes of one figure):

- "Penjualan tunai {tanggal}" `Rp 1.250.000` — a link to `/riwayat?metode=tunai&tanggal=…`
- "Pengeluaran dari kasir" `− Rp 85.000` — a link to `/pengeluaran`
- then the navy slab: `pos-label` "KAS YANG SEHARUSNYA DISETOR", amount `text-4xl`.

Then the form: "Jumlah yang disetor" (`AmountField`, 0 – Rp 100.000.000), a live variance line
(`aria-live="polite"`) "Selisih + Rp 0" / "− Rp 5.000" with the word "Lebih"/"Kurang" before the
sign so the meaning does not depend on reading the symbol, "Catatan" (optional), and the
primary button "Kirim setoran" under the slab.

States beyond §12.1: already submitted today (flow 2 4a) → the submitted figures read-only with
its status ("Menunggu konfirmasi" / "Dikonfirmasi {waktu}" / "Ditolak — {alasan}") and "Setoran
untuk {tanggal} sudah dikirim."; a surplus above cash sales + Rp 1.000.000 (4b) → a required
"Alasan kelebihan" textarea appears with "Kelebihan sebesar ini biasanya keliru. Tuliskan
alasannya sebelum mengirim.", and the button stays unavailable until it is filled; no cash sales
today → expected `Rp 0` with "Belum ada penjualan tunai hari ini di cabang ini." and the button
available (FR-51 allows an amount of 0); the branch and date are never editable — "Cabang dan
tanggal diambil dari sesi dan jam server." (4c).

### 13.7 Klaim Promo — `/klaim-promo` · A1 · staff, own branch · FR-56, FR-57

**Purpose:** read the terms of the promos running today so a customer gets what the post
promised. **Dominant element:** the promo rows. **Primary action:** "Pakai di Kasir".

`h1` "Klaim Promo — Cabang {Nama}". **List rows with the terms as prose** — the same rows as
Kasir's promo panel (§13.2.6) and the same component — plus, per row, "Klaim di cabang ini: {n}"
and a link "Pakai di Kasir" → `/kasir?promo={id}`, which opens Kasir with that promo already
selected in the reduction slot. Under the list, `text-sm`: "Promo dibuat oleh pemilik. Klaim
dicatat saat penjualan diselesaikan di Kasir." and the simulation line of §16: "Promo ini
diumumkan sendiri oleh pemilik di Instagram. Aplikasi ini tidak memposting apa pun."

States beyond §12.1: none active today → "Tidak ada promo yang berlaku untuk cabang ini hari ini."
plus a link to Kasir; a promo at its limit → the row stays, in `ink-muted`, with "Batas {n} klaim
sudah tercapai" (700) and no link.

### 13.8 Absensi — `/absensi` · A1 · staff, own · FR-53, FR-54, NFR-15, NFR-18

**Purpose:** show that I was at the branch when my shift started. **Dominant element:** the
clock-in button. **Primary action:** "Buka kamera", then "Rekam (simulasi) dan catat masuk".

`h1` "Absensi — Cabang {Nama}". Under it the date in WIB and today's state.

1. **Today's record** — a definition list: "Masuk" {HH.mm} WIB or "Belum", "Keluar" {HH.mm} WIB or
   "Belum", "Foto" "Foto simulasi" or "Tanpa foto".
2. **The statement, before the permission prompt is ever triggered** — a `notice notice-sim`:
   "Simulasi. Kamera hanya menampilkan pratinjau di perangkat Anda. Tidak ada gambar yang diambil,
   dikirim, atau disimpan — tidak ada kolom gambar di sistem ini. Yang dicatat hanyalah penanda
   “foto simulasi”." Then the button "Buka kamera" (`h-12`).
3. **Preview** — a `<video>` at `aspect-square`, `max-w-sm`, `--pos-photo-frame` frame with a
   `--pos-radius-card` corner, with the
   skeleton of §11.3 until the stream starts. Under it: "Rekam (simulasi) dan catat masuk"
   (primary, `h-12`) and "Tutup kamera" (outline). Pressing the first stops every track and posts
   `photoMarker: 'foto_simulasi'`.
4. **Without the camera** — "Catat masuk tanpa foto" (outline), always present, not only after a
   failure, so nobody has to provoke a permission prompt to clock in.
5. **This week** — a small table: "Tanggal", "Masuk", "Keluar", "Foto". A missing date shows "—"
   and the word "Tidak ada".

| State beyond §12.1                    | Shown                                                                                                                                                          |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Camera permission denied or no camera | "Kamera tidak bisa dibuka — izin ditolak atau perangkat tidak punya kamera. Anda tetap bisa mencatat kehadiran tanpa foto." Item 4 is focused                  |
| Already clocked in this shift (3a)    | "Anda sudah mencatat masuk hari ini pukul {HH.mm} WIB." The clock-in controls are replaced by "Catat keluar"                                                   |
| Already clocked out                   | "Masuk {HH.mm} dan keluar {HH.mm} WIB sudah tercatat untuk hari ini." No controls                                                                              |
| Recorded                              | `role="status"`: "Kehadiran tercatat pukul {HH.mm} WIB dengan penanda {foto simulasi \| tanpa foto}." The record cannot be edited or deleted — stated under it |
| Another person or branch (3b)         | Cannot be expressed: both come from the session, stated in item 2's note                                                                                       |
| Attendance cap reached                | The §12.1 cap message                                                                                                                                          |

`Permissions-Policy: camera=(self)` is set on this page only (architecture §13) — noted so the
engineer does not set it globally.

**Responsive:** 360 — one column, the preview full width, the two actions stacked full width in
the lower half. 768 and up — `max-w-2xl`; from 1024 px the preview on the left and the record plus
the week's table on the right, two columns, `gap-6`.

### 13.9 Dasbor — `/dasbor` · A4 · owner · FR-31, FR-58

**Purpose:** know in ten seconds whether anything needs the owner, across four branches.
**Dominant element:** today's all-branch net sales in the navy block. **Primary action:** none —
this is a reading screen; every figure links to where it is explained.

1. `h1` "Dasbor" with the date beside it (`Kam, 26 Nov 2026`) and, in `text-sm` `ink-subtle`,
   "Diperbarui {HH.mm} WIB".
2. **Figure band, all branches together:** navy block `pos-label` "PENJUALAN BERSIH HARI INI,
   SEMUA CABANG" with the amount; then "Jumlah transaksi", "Rata-rata per transaksi", "Laba
   kotor", "Margin" (`46,7%`, or `—` when net sales is 0), each `text-2xl` with a `pos-label`.
3. **The voided line, directly under the band** — `text-sm`, `ink-muted`, shown only when the
   count is above 0: "Tidak termasuk {n} penjualan yang dibatalkan hari ini · Rp {x}." This is QA
   finding 5 / open item 4, and it is required: without it the dashboard's figures cannot be
   reconciled by hand against the transaction list (BR-2). It appears **again per branch**, as a
   column, in item 5.
4. **Perlu tindakan** — a numbered list, because it is a worklist read in order of urgency, each
   item a link with its count: 1. "Setoran menunggu konfirmasi ({n})" → `/setoran-kas`; 2. "Selisih stok menunggu konfirmasi ({n})" → `/monitor-stok`; 3. "Catatan karyawan belum
   dibaca ({n})" → `/catatan-karyawan`; 4. "Stok di bawah batas ({n})" → `/monitor-stok`. A zero
   item stays in the list, in `ink-muted`, with "(0)" and no link — so the list's length never
   changes and the owner learns its shape.
5. **Per cabang hari ini** — a **table**, because four branches are compared on six identical
   figures: "Cabang" (name, code in mono), "Penjualan bersih" (right), "Transaksi", "Rata-rata",
   "Laba kotor", "Margin", "Dibatalkan" ({n} · Rp), and a last cell with two links, "Laporan" and
   "Buka kasir". A deactivated branch appears with its figures and the word "Nonaktif" in
   `ink-muted`. A branch with nothing today appears with zeros, never omitted (FR-59).
6. **Penjualan bersih 7 hari terakhir, semua cabang** — a table with an in-cell bar: "Tanggal"
   (`Kam, 26 Nov`, today also labelled "hari ini"), the bar (track `--pos-bar-track`, fill
   `--pos-bar`, today `--pos-bar-today`, width proportional to the largest of the seven),
   "Penjualan bersih" (right). Link beneath: "Buka laporan".

| State beyond §12.1     | Shown                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| No sales yet today     | Every figure zero, margin `—`, and under the band "Belum ada penjualan hari ini di cabang mana pun." The per-branch table shows zeros |
| One block failed       | The §12.1 per-block error; the rest renders                                                                                           |
| Only one active branch | The per-branch table has one row and the band's label drops ", SEMUA CABANG"                                                          |
| Permission (staff)     | "Tidak diizinkan" (§13.29); no owner figure in the response (NFR-12, NFR-13)                                                          |

**Responsive:** 360 — one column: heading, block full width, the four figures two per row divided
by hairlines, the voided line, Perlu tindakan, then the per-branch table as stacked rows (branch
name and net sales on line 1; transactions · average on line 2; gross profit · margin on line 3;
the two links on line 4), then the 7-day table with the bar on its own line. 768 — band in one
line (block 6 of 12, figures 3 + 3 over two rows); per-branch table with "Rata-rata" and
"Dibatalkan" dropped into the branch cell. 1024 — the full seven-column per-branch table; Perlu
tindakan and the 7-day table side by side (columns 1–7 and 8–12). 1440 — the same grid inside
`max-w-screen-xl`.

### 13.10 Laporan — `/laporan` · A4 · owner · FR-30, FR-58, FR-59, FR-60

**Purpose:** read what the business earned in a period and where. **Dominant element:** net sales
for the range in the navy block. **Primary action:** choose the range and the branches.

1. `h1` "Laporan". Then "Di halaman ini" — a numbered list of anchor links to items 4–11, because
   the sections are read in order and the page is long.
2. **Range** — presets as toggle buttons ("Hari ini", "Kemarin", "7 hari terakhir" default, "30
   hari terakhir", "Bulan ini") plus "Dari" / "Sampai" date inputs. The chosen range restated in
   words: "20 Nov – 26 Nov 2026 (7 hari)".
3. **Branches** — a checkbox group, "Semua cabang" plus one per branch, inside the same
   `<form method="get">` as the range, with one "Tampilkan" button. Both in the URL. With nothing
   ticked the report treats it as all branches and says so: "Tidak ada cabang dipilih, jadi
   laporan ini mencakup semua cabang." (flow 6 2b).
4. **Figures** — navy block "PENJUALAN BERSIH" with the amount; beside it a **definition list** in
   two or three columns (attributes of one period): "Penjualan kotor", "Diskon" (`− Rp`), "Diskon
   promo" (`− Rp`), "Pajak", "Jumlah transaksi", "Rata-rata per transaksi", "Dibatalkan" ({n}
   penjualan · Rp), "HPP", "Laba kotor", "Margin", "Pengeluaran", "Hasil bersih". Under it, the
   arithmetic in words: "Penjualan bersih = kotor − diskon − diskon promo + pajak. Laba kotor =
   penjualan bersih − HPP. Hasil bersih = laba kotor − pengeluaran. Penjualan yang dibatalkan
   tidak dihitung." — BR-2's reproducibility made visible rather than claimed.
5. **Penjualan bersih per hari** — only for ranges longer than one day: a column chart (one
   series) followed by the same data as a table ("Tanggal", "Jumlah transaksi", "Penjualan
   bersih") inside `<details>` "Lihat angka per hari", open by default up to 14 days. The chart is
   `role="img"` named with the range and the highest and lowest day.
6. **Per cabang** — a table: "Cabang", "Penjualan bersih", "Transaksi", "Rata-rata", "HPP", "Laba
   kotor", "Margin", "Pengeluaran", "Hasil bersih". A branch with no activity appears with zeros
   (FR-59).
7. **Laba kotor dan HPP per cabang** — the two-part bar of §8.1 with its figures in item 6's
   table, under the heading's stated question.
8. **Per produk** — a table: "Produk", **"Kategori"**, "Jumlah terjual", "Penjualan kotor",
   sorted by quantity descending, ties by name. The "Kategori" column is QA finding 5 / open item
   4 and is required: without it the per-product and per-category tables cannot be reconciled
   against each other by eye.
9. **Per kategori** — a table: "Kategori", "Jumlah terjual", "Penjualan kotor".
10. **Per metode pembayaran** — a table: "Metode", "Jumlah transaksi", "Penjualan bersih", with a
    total row that equals the block.
11. **Pengeluaran per kategori · Kas kecil · Promo** — three short tables: expenses by the seven
    categories; petty-cash movement per branch (top-ups, spending, closing balance); promo claims
    and the rupiah given away per promo and per branch (FR-57).
12. Note above items 8 and 9, `text-sm`, `ink-muted`: "Angka per produk dan per kategori dihitung
    sebelum diskon transaksi dan pajak, jadi jumlahnya sama dengan penjualan kotor." And a link:
    "Ekspor CSV ada di Kelola Data." (the export form lives there, FR-60.)

| State beyond §12.1                          | Shown                                                                                                                                                              |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| No sales in range                           | Every figure zero, margin `—`, and in place of items 5–11: "Tidak ada penjualan pada rentang ini." Not an error (FR-30 AC)                                         |
| End before start (flow 6 2a)                | Under the date fields: "Tanggal akhir tidak boleh sebelum tanggal awal."                                                                                           |
| Range longer than 60 dates                  | "Rentang paling panjang 60 hari."                                                                                                                                  |
| Outside the available history               | "Data tersedia dari {tanggal} sampai {tanggal}."                                                                                                                   |
| Single day                                  | No item 5                                                                                                                                                          |
| A selected branch was deactivated mid-range | It appears with its figures and "Nonaktif"                                                                                                                         |
| Error                                       | "Gagal memuat laporan. Coba lagi." The previous report is never left on screen under a different range label                                                       |
| Awkward data                                | 60 days: the chart's columns narrow to fit and the per-day table is collapsed by default; products never sold in the range are not listed; long product names wrap |

**Responsive:** 360 — presets in a sideways-scrolling row; branch checkboxes one per line; block
full width; the definition list one column; the chart scrolls sideways inside its container when a
column would be narrower than `2`; the per-produk table drops "Kategori" under the product name
and the per-cabang table becomes stacked rows. 768 — block 6 of 12 and the definition list 6 of 12
in two columns; chart full width; per-kategori and per-metode side by side. 1024 — definition list
in three columns; chart `h-64`; all columns of every table. 1440 — the same inside
`max-w-screen-xl`.

### 13.11 Transaksi — `/transaksi`, `/transaksi/[id]` · A2 · owner, any branch · FR-27, FR-28, FR-29

**Purpose:** review any branch's transactions and correct a mistaken one without erasing history.
**Dominant element:** the list. **Primary action:** open a transaction.

Branch scope rail. Figure band for the current scope and range: "Transaksi", "Penjualan bersih",
"Dibatalkan" ({n} · Rp). Filters: range presets and dates; "Status" ("Semua", "Selesai",
"Dibatalkan"); "Cari nomor penjualan" (exact match — the number carries the branch code, so a
search finds it whatever the rail says). Table: "No." (mono), "Cabang" (code in mono, name on a
second line below 1024 px), "Waktu", "Total" (right), "Metode", "Dilayani", "Status". Newest
first, 50 per page. The row links to the detail: the receipt component plus the void section.

**Void, inline, never a dialog** (FR-28): an outline button with `danger` text, "Batalkan
penjualan". It expands in place: `h3` "Batalkan penjualan ini?"; "Pembatalan tidak bisa
diurungkan. Stok barang yang dilacak kembali ke Cabang {Nama}, dan penjualan ini tidak lagi
dihitung dalam laporan, laba, margin, maupun kas yang seharusnya disetor untuk {tanggal}."; a
radio group "Alasan" with the four fixed values ("Salah barang", "Salah jumlah", "Pelanggan
batal", "Transaksi percobaan"); then "Ya, batalkan penjualan" (filled `danger`, unavailable until
a reason is chosen) and "Tidak jadi". Focus moves to the heading on open and back to the trigger
on cancel.

| State beyond §12.1                                       | Shown                                                                                                                                                                                                                                                                              |
| -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Void saved                                               | The section closes; the receipt gains its DIBATALKAN line; the row's status updates; `role="status"`: "Penjualan No. {nomor} dibatalkan. Stok sudah dikembalikan ke Cabang {Nama}."                                                                                                |
| Already void, including from another session (flow 4 2a) | "Penjualan ini sudah dibatalkan sebelumnya. Tidak ada yang berubah." The receipt reloads with its void line                                                                                                                                                                        |
| No reason chosen (2b)                                    | The confirm button `aria-disabled` and, when activated, "Pilih alasan pembatalan lebih dulu."                                                                                                                                                                                      |
| The date's deposit is already confirmed (2c)             | Inside the confirmation, before the buttons, in `warning`: "Setoran {tanggal} untuk cabang ini sudah dikonfirmasi sebesar Rp {n}. Setelah pembatalan, kas yang seharusnya disetor untuk tanggal itu tidak lagi cocok." plus a link to the deposit. The correction is still allowed |
| A void returns stock above a threshold                   | Nothing special: the stock figures simply change                                                                                                                                                                                                                                   |

### 13.12 Master Produk — `/produk`, `/produk/baru`, `/produk/[id]` · A3 · owner · FR-21, FR-22, FR-42

**Purpose:** keep the menu, the selling prices and the HPP right for every branch. **Dominant
element:** the product table. **Primary action:** "Tambah produk".

Two sub-views as links under the `h1` "Master Produk": "Produk" and "Bahan & kemasan" (§13.14),
plus "Kategori" as a third. "Berlaku untuk semua cabang." under the heading — price and HPP are
the same at every branch (PRD defaults).

Toolbar: search "Cari nama atau SKU"; "Kategori" select; "Status" select ("Semua", "Aktif",
"Nonaktif"); "Lacak stok" select ("Semua", "Dilacak", "Tidak dilacak").

**Table**, rows `h-14` because they carry a thumbnail: "" (the 40 px photograph or placeholder,
`alt=""`), "Nama" (name, SKU in mono `text-sm` beneath), "Kategori", "Harga" (right), "HPP"
(right), "Margin satuan" (right, `46,7%`, computed from price and HPP and marked as such in the
column's header title), "Stok" (the sum across branches, with "Tidak dilacak" in `ink-subtle` for
untracked), "Status", and a last cell with "Ubah". Sorted by category order then name. No paging
(cap 200); the header row is sticky.

Under the table, the photography note of §10.5.

**Form** (create and edit, in the pane from 1024 px): "Nama produk" (2–60), "SKU" (3–20, mono,
unique), "Kategori" (select), "Harga" (`Rp 0`–`Rp 10.000.000`), **"HPP"** (same range, with
"Harga pokok penjualan. Hanya pemilik yang melihatnya; tidak pernah muncul di layar, cetakan, atau
ekspor staf."), "Sumber HPP" (two-segment radio "Diisi manual" / "Dihitung dari resep", the second
only when a recipe exists, with a link "Atur resep"), "Lacak stok" (radio, immutable after
creation, "Pilihan ini tidak bisa diubah setelah produk disimpan. Produk baru mulai dari stok 0 di
setiap cabang."), "Batas stok menipis" (0–9.999, tracked only), "Produk aktif" (checkbox
"Tampilkan di Kasir", with "Produk nonaktif tetap ada di riwayat dan laporan."). Beside the form,
the 220 px photograph or placeholder with the §10.4 caption. Buttons "Simpan" and "Batal"; under
them "Produk tidak bisa dihapus. Nonaktifkan bila tidak dijual lagi."

| State beyond §12.1     | Shown                                                                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HPP above the price    | Saved **with a warning**, as FR-21 requires: "HPP lebih tinggi dari harga jual, jadi margin produk ini negatif. Tetap disimpan." in `warning`, beside the saved confirmation |
| Duplicate SKU          | "SKU ini sudah dipakai produk lain."                                                                                                                                         |
| Character rule (FR-23) | "Nama hanya boleh berisi huruf, angka, spasi, dan tanda . , - ( ) / & ' %."                                                                                                  |
| Saved                  | `role="status"`: "Produk {nama} disimpan. Harga dan HPP baru berlaku untuk penjualan berikutnya; penjualan yang sudah tersimpan tidak berubah." (FR-42)                      |
| Deactivated            | "Produk {nama} dinonaktifkan. Produk hilang dari Kasir dan tetap ada di riwayat dan laporan."                                                                                |
| New tracked product    | "Stok {nama} mulai dari 0 di keempat cabang. Catat stok masuk di Monitor Stok."                                                                                              |
| No categories          | The select is replaced by "Belum ada kategori." with a link "Buat kategori"                                                                                                  |
| Product cap (200)      | The §12.1 cap message                                                                                                                                                        |
| Unsaved changes        | At the form's foot: "Perubahan belum disimpan." with "Simpan" and "Buang perubahan"                                                                                          |

**Kategori sub-view:** an add form in one row ("Nama kategori baru", 2–30) and **list rows**: name;
"{n} produk" or "Kosong"; "Ubah nama"; and "Hapus" only when empty, otherwise the text "Tidak bisa
dihapus selama berisi produk" in `ink-subtle`. "Hapus" becomes an `InlineConfirm` in the row.
The seeded empty category "Menu Musiman" is where that state is seen.

### 13.13 Resep — `/produk/[id]/resep` · A1 · owner · FR-43, FR-44

**Purpose:** derive a product's HPP from what goes into it. **Dominant element:** the computed
HPP. **Primary action:** "Simpan resep".

`h1` "Resep — {nama produk}". Under it, FR-44 stated before the work: "Resep hanya menghitung HPP.
Penjualan tidak mengurangi stok bahan atau kemasan; stok bahan hanya berubah melalui distribusi
dan hasil hitungan stok yang dikonfirmasi."

A **form table**, one row per component: "Bahan / kemasan" (select of active supply items),
"Jumlah per unit terjual" (`w-24 h-11` numeric, 1–9.999), "Satuan" (read-only, from the item),
"Biaya per satuan" (right, read-only), "Biaya baris" (right, computed). A "Tambah bahan" button
adds a row; each row has "Hapus baris". Under the table, right-aligned: "HPP dari resep" at
`text-2xl` `pos-num`, and the arithmetic in words: "HPP = jumlah dari (jumlah per unit × biaya per
satuan), dibulatkan ke rupiah terdekat." Then a two-segment radio, "Sumber HPP produk ini":
"Diisi manual (Rp {n})" / "Dihitung dari resep (Rp {m})", with the one in force stated in words —
FR-43 requires the screen to say which.

States beyond §12.1: no supply items → "Belum ada bahan atau kemasan. Buat dulu di Bahan &
kemasan." with the link; the same item twice → "Bahan ini sudah ada di resep."; saved while the
source is "resep" → `role="status"` "Resep disimpan. HPP {nama} sekarang Rp {n} dan berlaku untuk
penjualan berikutnya."; a component's cost changed elsewhere → on load, in `warning`: "Biaya
{bahan} berubah, jadi HPP produk ini sudah dihitung ulang menjadi Rp {n}."

### 13.14 Bahan & kemasan — `/bahan`, `/bahan/[id]` · A3 · owner · FR-45

**Purpose:** maintain the ingredient and packaging items the recipes and the central store use.
**Dominant element:** the table. **Primary action:** "Tambah bahan".

`h1` "Bahan & Kemasan" under the Master Produk group. Table: "Nama", "Satuan" ("gram",
"mililiter", "pcs", "pak"), "Biaya per satuan" (right), "Stok pusat" (right), "Batas" (right),
"Status". Detail: the form (name 2–60, unit from the fixed list, cost 0–10.000.000, threshold
0–9.999, active) plus the central balance, the per-branch balances as a small table, and a link to
the supply ledger (§13.16). One line under the heading: "Bahan dan kemasan tidak pernah dijual di
Kasir."

### 13.15 Monitor Stok — `/monitor-stok` · A3 · owner · FR-24, FR-25, FR-26, FR-47

**Purpose:** see every balance, lowest first, with its place named, and act on what is low.
**Dominant element:** the balance table. **Primary action:** "Catat stok masuk" (on a card) and
"Distribusi baru".

Branch scope rail (plus "Pusat" as a sixth option, since the central store is a `stock_location`
and not a branch — the rail's first two items are "Semua lokasi" and "Pusat"). Two sub-views as
links under the `h1`: "Produk" and "Bahan & kemasan". Figure band: "Saldo di bawah batas",
"Saldo nol", "Selisih menunggu konfirmasi".

**Table**, ordered lowest first as FR-26 requires: "Item" (name, SKU or unit beneath),
"Lokasi" ("Pusat" or the branch name with its code), "Stok" (right), "Batas" (right), "Keadaan"
("Habis" `--pos-stock-out` 700 / "Menipis" `--pos-stock-low` 700 / "Cukup" `ink-muted`). The row
links to the card. 1.600 balance rows exist at the load basis, so the table pages at 50 and the
rail and sub-view are the main way through it.

**Selisih menunggu konfirmasi** — a section above the table when any exists, because it is the one
thing on this screen that needs a decision: list rows of "{Cabang} · {tanggal} · {n} selisih" with
a link to the count. The decision screen shows per line: product, "Stok tercatat", "Hitungan staf",
"Selisih" (signed), who submitted it and when; then one `InlineConfirm` per line or for all —
"Konfirmasi selisih ini?" / "Menyetujui akan membuat satu penyesuaian stok dengan alasan “hitung
ulang stok”, mencatat hitungan staf dan konfirmasi Anda." with "Ya, konfirmasi" and "Tolak"
(which needs no reason but tells the branch, FR-47).

### 13.16 Kartu stok — `/monitor-stok/[branchId]/[productId]`, `/monitor-stok/pusat/[supplyItemId]` · A3 detail · owner · FR-24, FR-25, FR-26

**Purpose:** explain one balance and change it. **Dominant element:** the stock-on-hand figure.
**Primary action:** "Simpan stok masuk" / "Simpan penyesuaian".

`h1` "{Item} — {Cabang \| Pusat}". Then: the figure at `text-4xl` `pos-num` with its state word
and "Batas stok menipis: {n}". The entry form: a two-segment radio "Stok masuk" / "Penyesuaian";
for stock-in a quantity (1–9.999); for an adjustment a direction ("Tambah" / "Kurangi"), a
quantity and a reason from the four fixed values; a preview `aria-live="polite"` "Stok setelah
disimpan: {n}"; one button. No confirmation step: the preview states the result and a wrong entry
is corrected by another movement.

**Riwayat pergerakan** — a ledger table, newest first, with a running balance: "Waktu", "Jenis"
("Stok masuk", "Penyesuaian", "Distribusi masuk", "Distribusi keluar", "Penjualan",
"Pembatalan"), "Keterangan" (the reason, or "No. {nomor}" linking to the sale, or "Distribusi
{ref}" linking to it), "Jumlah" (signed, right), "Saldo" (right), "Oleh". 50 rows then "Tampilkan
50 berikutnya". Every link inside a row is `inline-flex min-h-11 px-3` — QA finding 4.

States beyond §12.1: would go below 0 → "Stok tidak boleh kurang dari 0. Stok saat ini {n}.";
an untracked product requested by URL → "Stok produk ini tidak dilacak." with a link back; a
movement list that is empty → "Belum ada pergerakan untuk saldo ini."

### 13.17 Distribusi — `/distribusi/baru`, `/distribusi/[id]` · A1 · owner · FR-46

**Purpose:** send ingredients and packaging from the central store to one branch. **Dominant
element:** the line table. **Primary action:** "Simpan distribusi".

`h1` "Distribusi Baru". "Cabang tujuan" (select of active branches only, with "Cabang nonaktif
tidak bisa menerima distribusi."). A **form table**: "Bahan / kemasan" (select), "Stok pusat"
(read-only, right), "Jumlah" (1–9.999), "Sisa di pusat setelah ini" (computed, right, `aria-live`).
"Tambah baris" / "Hapus baris". Under it: "Satu distribusi memindahkan barang dari pusat ke satu
cabang. Jika satu baris melebihi saldo pusat, seluruh distribusi ditolak dan tidak ada yang
berpindah. Distribusi tidak bisa diubah; kesalahan dikoreksi dengan distribusi balik."

States beyond §12.1: a line above the central balance (flow 5 2b) → "Stok pusat {bahan} hanya
{n}." at that field, and if it only becomes true at submission, a `role="alert"` naming every
failing item and its balance, with nothing moved; quantity 0 or not a whole number (2a) → field
message; destination inactive (2c) → "Cabang tujuan sudah dinonaktifkan."; saved → the detail
page, read-only, showing both halves of the movement with their shared reference and
`role="status"` "Distribusi tersimpan. {n} item berpindah dari pusat ke Cabang {Nama}."

### 13.18 Petty Cash — `/petty-cash` · A4 · owner (all), staff read own · FR-49

**Purpose:** trust the small cash at each branch. **Dominant element:** the navy block with the
balance of the branch in scope. **Primary action:** "Catat top-up".

Branch scope rail. With one branch in scope: the navy block "SALDO KAS KECIL — CABANG {NAMA}",
then the top-up form ("Jumlah", "Catatan") and the ledger table ("Waktu", "Jenis" — "Top-up",
"Pengeluaran", "Pembatalan pengeluaran" — "Keterangan", "Jumlah" signed right, "Saldo" right,
"Oleh"). With "Semua cabang" in scope: no block; a table of the four branches ("Cabang", "Saldo",
"Top-up bulan ini", "Pengeluaran bulan ini") with the lowest balance first, and one line "Saldo
kas kecil = jumlah dari buku besarnya."

States beyond §12.1: a balance that an expense would take below zero is refused at the expense,
not here — stated: "Pengeluaran dari kas kecil yang melebihi saldo ditolak di layar Pengeluaran,
dengan saldo saat ini disebutkan."

### 13.19 Setoran Kas — `/setoran-kas`, `/setoran-kas/[id]` · A3 · owner · FR-50, FR-51

**Purpose:** confirm what each branch hands in and reconcile it. **Dominant element:** the queue;
on the decision page, the variance in the navy block. **Primary action:** "Konfirmasi setoran".

Branch scope rail. Figure band: "Menunggu konfirmasi ({n})", "Nilai menunggu", "Selisih bulan
ini" (signed). Table, **oldest first** because it is a queue (flow 3): "Cabang", "Tanggal",
"Disetor" (right), "Kas seharusnya" (right), "Selisih" (right, signed, with the word "Lebih" /
"Kurang" / "Cocok" beside it so the sign is not the only cue), "Status". Filter: "Status" select.

**Decision page** (`/setoran-kas/[id]`) — the arithmetic first, as a definition list, each figure
linking to what is behind it: "Penjualan tunai {tanggal}" → the transaction list filtered;
"Pengeluaran dari kasir" → the expense list filtered; "Kas seharusnya disetor"; "Disetor oleh
{nama} pukul {HH.mm} WIB"; then the navy block "SELISIH" with the signed amount and the word.
Then the decision: a two-segment radio "Konfirmasi" / "Tolak"; a "Alasan penolakan" radio group
(the five fixed values) shown only for "Tolak"; then an `InlineConfirm`.

| State beyond §12.1                                    | Shown                                                                                                                                                                                                                                                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Expected cash moved since the page loaded (flow 3 3c) | `role="alert"`: "Kas yang seharusnya disetor berubah menjadi Rp {n} karena ada penjualan yang dibatalkan atau pengeluaran yang masuk setelah halaman ini dibuka. Selisih baru: {±Rp}. Periksa lalu konfirmasi lagi." The figures and the block are recomputed in place; the decision must be made again |
| Already decided elsewhere (3a)                        | "Setoran ini sudah {dikonfirmasi \| ditolak} di sesi lain pada {waktu}. Tidak ada yang berubah."                                                                                                                                                                                                        |
| No reason on a rejection (3b)                         | The confirm button `aria-disabled` with "Pilih alasan penolakan lebih dulu."                                                                                                                                                                                                                            |
| Queue empty                                           | "Tidak ada setoran yang menunggu konfirmasi." plus a link to the confirmed list                                                                                                                                                                                                                         |

### 13.20 Kelola Pengeluaran — `/kelola-pengeluaran` · A2 · owner · FR-48

**Purpose:** manage every branch's expenses. **Dominant element:** the table. **Primary action:**
"Catat pengeluaran".

Branch scope rail. Figure band: "Pengeluaran dalam rentang", "Dari kasir", "Dari kas kecil".
Filters: range, "Kategori" select, "Sumber" select. Table: "Tanggal", "Cabang", "Kategori",
"Sumber", "Jumlah" (right), "Catatan", "Dicatat oleh", "Status" ("Tercatat" / "Dibatalkan" in
`danger` with the amount struck through), and a cell with "Ubah" and "Batalkan". Voiding is an
`InlineConfirm` stating the consequence: "Pengeluaran yang dibatalkan tidak lagi dihitung dalam
kas yang seharusnya disetor untuk {tanggal} di Cabang {Nama}." Recording an expense for a branch
uses the same form as §13.5 with a "Cabang" select added.

### 13.21 Catatan Karyawan — `/catatan-karyawan` · A2 · owner · FR-52

**Purpose:** read what the branches tell the owner. **Dominant element:** the notes. **Primary
action:** "Tandai sudah dibaca".

Branch scope rail. Figure band: "Belum dibaca ({n})", "Catatan dalam rentang". Filters: range,
"Status" ("Semua", "Belum dibaca", "Sudah dibaca").

**List rows, not a table**, because the content of each note is prose of 10–500 characters and
prose does not belong in a cell: each row has the body at a readable measure (`max-w-prose`),
under it `text-sm` `ink-muted` "{Cabang} · {nama penulis} · {tanggal, jam} WIB", and at the right
either the word "Belum dibaca" (700) with the button "Tandai sudah dibaca" or "Dibaca {tanggal}".
Unread rows are additionally weight 700 on the first line, so the state does not depend on
colour. Newest first, 50 per page.

### 13.22 Absensi Karyawan — `/absensi-karyawan` · A2 · owner · FR-53, FR-54

**Purpose:** see who clocked in where and when. **Dominant element:** the table. **Primary
action:** none.

Branch scope rail. Figure band: "Masuk hari ini ({n} dari {m} staf aktif)", "Tanpa foto",
"Tidak ada catatan hari ini". Filters: range, "Staf" select. Table: "Tanggal", "Cabang", "Staf",
"Masuk", "Keluar", "Foto" ("Foto simulasi" / "Tanpa foto" — both in words, never an image and
never an icon). A date with no clock-in shows "—" with the word "Tidak ada" in `warning`.

Page-level `notice notice-sim`, once: "Simulasi. Tidak ada foto yang pernah disimpan sistem ini;
kolom “Foto” hanya menyimpan penanda. Tidak ada kolom gambar di basis data." Where a record is
opened, the seeded placeholder `/absensi-simulasi.svg` is shown at 120 px with its own artwork
saying "foto simulasi", so a screenshot cannot be mistaken for a photograph.

### 13.23 Kelola Staff — `/kelola-staff`, `/kelola-staff/baru`, `/kelola-staff/[id]` · A3 · owner · FR-40

**Purpose:** make sure only the right person has access to a branch. **Dominant element:** the
account table. **Primary action:** "Tambah staf".

Branch scope rail. Table: "Nama tampilan", "Nama masuk" (mono), "Cabang", "Peran", "Status",
"Dibuat", and a cell with "Ubah". Form: "Nama tampilan" (2–60), "Nama masuk" (unique, with "Nama
masuk tidak bisa diubah setelah akun dibuat." where that holds), "Kata sandi" (shown once at
creation with "Kata sandi demo ini tampil sekali dan tidak bisa dilihat lagi. Tidak ada reset
kata sandi di sistem ini."), "Cabang" (select of active branches, exactly one), "Akun aktif"
(checkbox).

| State beyond §12.1         | Shown                                                                                                                                                                                             |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Moving a staff member      | An `InlineConfirm`: "Pindahkan {nama} ke Cabang {Baru}? Mulai permintaan berikutnya, akun ini hanya melihat dan mencatat di cabang baru. Catatan yang sudah dibuat tetap di cabang lama." (FR-40) |
| Deactivating               | "Nonaktifkan {nama}? Akun ini tidak bisa masuk lagi, dan sesinya yang sedang berjalan ditolak pada permintaan berikutnya."                                                                        |
| A protected seeded account | The two switches are `aria-disabled` with "Akun contoh ini tidak bisa dinonaktifkan, supaya pengunjung lain tetap bisa mencoba demo ini."                                                         |
| Duplicate sign-in name     | "Nama masuk ini sudah dipakai akun lain."                                                                                                                                                         |
| Account cap (24)           | The §12.1 cap message                                                                                                                                                                             |
| No owner role offered      | The form has no role control: "Hanya ada satu akun pemilik di sistem ini." stated under the branch field                                                                                          |

### 13.24 Kelola Cabang — `/kelola-cabang`, `/kelola-cabang/baru`, `/kelola-cabang/[id]` · A3 · owner · FR-38, FR-36

**Purpose:** make sure every sale, expense and movement belongs somewhere. **Dominant element:**
the branch table. **Primary action:** "Tambah cabang".

Table: "Cabang" (name, code in mono beneath), "Kota", "Staf" ({n}), "Pajak" ("Mati" or "{n}%"),
"Status", "Dibuat", and "Ubah". Form: "Nama cabang" (2–60, unique), "Kode" (2–8 upper-case
letters or digits, unique, with "Kode ini masuk ke setiap nomor transaksi cabang, jadi tidak bisa
diubah setelah cabang punya penjualan."), "Kota" (2–60), "Pajak" (checkbox plus a rate 1–25, with
"Berlaku untuk penjualan berikutnya di cabang ini. Penjualan yang sudah tersimpan tidak
berubah."), "Batas stok menipis bawaan", "Cabang aktif".

States beyond §12.1: deactivating → `InlineConfirm` "Nonaktifkan Cabang {Nama}? Cabang ini tidak
menerima penjualan, pengeluaran, setoran, atau absensi baru, dan seluruh riwayat serta angka
laporannya tetap ada."; a branch with records → no delete control at all, and under the form:
"Cabang ini tidak bisa dihapus karena sudah punya {penjualan \| staf \| saldo stok \| catatan
kas}." naming which (FR-38); a protected seeded branch → the active switch `aria-disabled` with
the same demo reason as §13.23; creating one → "Cabang {Nama} dibuat. Stok setiap produk yang
dilacak mulai dari 0 dan kas kecilnya Rp 0."

### 13.25 Promo Instagram — `/promo`, `/promo/baru`, `/promo/[id]` · A3 · owner · FR-55, FR-56, FR-57

**Purpose:** run a promo and know what it cost. **Dominant element:** the promo table; on the
detail, the caption. **Primary action:** "Buat promo".

`h1` "Promo Instagram". Figure band: "Berjalan hari ini ({n})", "Klaim bulan ini", "Potongan
diberikan bulan ini". Table: "Promo", "Aturan" ("Potongan 15%" / "Potongan Rp 5.000"), "Periode",
"Cabang" ({n} cabang, named on the detail), "Klaim" ({dipakai} dari {maksimum}), "Status"
("Belum mulai", "Berjalan", "Selesai", "Batas tercapai", "Nonaktif" — all words).

**Detail** — in order: the terms as prose; the rule, period, branches and limit as a definition
list; then **the caption**, a read-only `<textarea rows="8">` at `max-w-prose` holding the text
`promoCaption()` derives, with a button "Salin teks" above it, and above that the honesty line of
§16: "Aplikasi ini tidak memposting apa pun ke Instagram atau media sosial lain. Salin teks ini
dan unggah sendiri." Then **the claim report**: a table "Cabang", "Klaim", "Potongan diberikan"
(right), with a total row.

The copy button uses the clipboard API; when it is unavailable or refused, the textarea is focused
and its content selected with the message "Teks dipilih — tekan Ctrl+C untuk menyalin." The
textarea is always selectable by hand, so the feature never depends on JavaScript.

Form: "Nama promo" (2–60, unique), "Syarat dan ketentuan" (textarea 10–500, with "Teks ini yang
dibaca staf di Klaim Promo dan yang masuk ke caption."), "Jenis potongan" (two-segment radio),
"Nilai" (1–100 or Rp 1–10.000.000 by type), "Mulai" / "Berakhir" (dates), "Cabang yang berlaku"
(checkbox group, at least one), "Maksimum klaim" (1–9.999).

States beyond §12.1: a promo with at least one claim → every field read-only with "Promo tidak
bisa diubah setelah klaim pertama. Anda masih bisa menonaktifkannya." (FR-55); end before start,
value above 100%, maximum below 1, no branch (flow 8 1a) → field messages; two promos overlapping
for one branch (1b) → allowed, with a `warning` on both details: "Promo ini tumpang tindih dengan
“{nama}” di Cabang {Nama}. Satu penjualan hanya bisa memakai satu promo."; limit reached → the
status word plus "Batas {n} klaim tercapai pada {tanggal}."

### 13.26 Kelola Data — `/kelola-data` · A1 · owner · FR-60, FR-62

**Purpose:** take the transaction report out as a file, and say plainly what else is not here.
**Dominant element:** the export form. **Primary action:** "Unduh CSV".

1. `h1` "Kelola Data". "Berlaku untuk semua cabang."
2. **Export form:** the same range presets and dates as Laporan, the same branch checkbox group,
   then "Unduh CSV". Under it, in words, exactly what the file contains (FR-60): "Satu baris per
   transaksi, dengan cabang, nomor, tanggal usaha, jam WIB, akun, status, subtotal, diskon,
   diskon promo, pajak, total, metode pembayaran, HPP, dan laba kotor. UTF-8, dengan baris
   kepala. Angka tanpa pemisah ribuan." And: "Isi file sama dengan yang tampil di Laporan untuk
   rentang dan cabang yang sama."
3. **Not available** — a definition list, not a feature grid, naming each thing and what to do
   instead (FR-62): "Kebijakan penyimpanan — belum ada. Data demo dihapus otomatis setiap jam.";
   "Arsip — belum ada."; "Koreksi massal — belum ada. Satu transaksi dikoreksi di Transaksi.";
   "Impor — belum ada, dan tidak ada unggahan file di sistem ini." Each ends in "belum ada", not
   in a promise.

States beyond §12.1: a range with no transactions → the button stays available and the file has
only its header row, stated: "Rentang ini tidak punya transaksi; file hanya berisi baris kepala.";
export failed → "Gagal menyiapkan file. Coba lagi."; the range rules are Laporan's.

### 13.27 Log Aktivitas — `/log-aktivitas` · A2 · owner · FR-61

**Purpose:** hold the operation accountable. **Dominant element:** the table. **Primary action:**
none; it is read-only for everyone.

Branch scope rail. Figure band: "Entri dalam rentang", "Akun yang bertindak", "Jenis tindakan".
Filters: range, "Akun" select, "Jenis tindakan" select. Table: "Waktu", "Akun" (name, role
beneath), "Cabang" ("Pusat" where the branch is null, "Seluruh usaha" where it is business-wide),
"Tindakan" (in words from the catalogue, never a raw enum), "Catatan terkait" (record kind plus a
link to the record where one exists). Newest first, 50 per page. One line under the heading: "Log
tidak bisa diubah atau dihapus oleh siapa pun, termasuk pemilik."

### 13.28 Pengaturan — `/pengaturan`, `/pengaturan/pesan` · A1 / A2 · owner · FR-63, FR-64, NFR-18

**Purpose:** hold the business settings and say honestly what each integration is. **Dominant
element:** the settings form. **Primary action:** "Simpan pengaturan".

`h1` "Pengaturan", with two sub-view links: "Umum" and "Pesan (simulasi)".

**Umum:**

1. "Usaha" — a read-only definition list: "Nama usaha" Kopi Sudut Pagi (Demo) · "Kota" Bandung ·
   "Zona waktu" WIB (UTC+7) · "Mata uang" IDR. With "Data usaha tidak bisa diubah di demo ini."
2. "Pajak per cabang" — a **table**, since four branches are compared on two settings: "Cabang",
   "Pajak" (checkbox), "Tarif" (numeric 1–25), and one "Simpan pengaturan pajak" for the table.
   Note: "Berlaku untuk penjualan berikutnya. Penjualan yang sudah tersimpan tidak berubah."
3. "Batas stok menipis bawaan" — one numeric field.
4. "Kategori pengeluaran yang dipakai" — a read-only list of the seven fixed values, with
   "Daftar ini tetap di demo ini."
5. **"Integrasi"** — a **table, read-only**, one row per integration: "Integrasi"
   ("Pembayaran QRIS", "WhatsApp (Fonnte)", "Instagram", "Foto absensi", "Sinkronisasi data"),
   "Keadaan" (the word "Simulasi" in `--pos-sim`, 700, for all five), "Yang dilakukan versi
   sungguhan", "Yang dilakukan demo ini". The last two columns are one sentence each, from
   `domain/integrations.ts`. There is **no switch**, and the table says why in one line: "Tidak
   ada sakelar di sini: di demo publik tidak ada integrasi yang bisa dinyalakan, jadi sakelar
   yang selalu mati hanya akan menyesatkan." This is the deliberate departure from FR-63's
   wording that architecture §10.4 records as its open issue 5, and it is listed in §20.

**Pesan (simulasi)** — an A2 ledger with a branch scope rail. Page-level `notice notice-sim`:
"Simulasi — tidak dikirim. Pesan di bawah ini disusun dan disimpan, tetapi tidak ada yang keluar
dari server ini. Kolom status hanya punya satu nilai: tidak dikirim." Table: "Waktu", "Kejadian"
(in words, one of the seven events), "Tujuan" (a role and a branch name — "Staf Cabang Dago" —
and never a number, with "Sistem ini tidak punya kolom untuk nomor telepon." under the table),
"Pesan" (the stored text, wrapping, at a readable measure), "Status" ("Tidak dikirim", `--pos-sim`,
700), "Catatan terkait" (a link where one exists). Newest first, 50 per page, filters range and
"Kejadian".

### 13.29 System pages — `/tidak-diizinkan`, `/tidak-ditemukan`, the error boundary · A1 · FR-2, FR-41

| Page            | When                                                      | Content                                                                                                                                                                                                                                                 |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tidak diizinkan | A staff session requests an owner page                    | `h1` "Halaman ini hanya untuk Pemilik". "Anda sedang masuk sebagai staf Cabang {Nama}. Untuk membukanya, ganti peran lalu masuk sebagai Pemilik." Buttons "Kembali ke Kasir" (primary) and "Ganti peran" (outline). **No owner data in the response**   |
| Tidak ditemukan | An unknown address, or a record of another branch (FR-41) | `h1` "Halaman tidak ditemukan". "Alamat ini tidak ada di Takar POS, atau datanya sudah terhapus karena data demo direset setiap jam." Link to the role's home. The wording is identical for "does not exist" and "belongs to another branch", by design |
| Gangguan        | An unhandled error (the error boundary)                   | `h1` "Terjadi gangguan". "Halaman tidak bisa ditampilkan. Coba muat ulang; pesanan di perangkat ini tidak hilang." Button "Muat ulang"                                                                                                                  |

All three keep the demo strip and the shell of the session's role, are left-aligned at
`max-w-xl`, and are identical at every width. The "not permitted" page answering HTTP 200 while
the API answers 403 is a recorded revision 1 deviation (QA open item 7); it should answer 403 —
noted for the engineer, not a design question.

### 13.30 Product page — `/` · public · anonymous and any session · brief of 2026-12-24

The address a visitor reaches first at `pos.rydeson.tech`. It says what Takar POS does and for
whom (retail and food businesses with several branches), shows the primary journey of §3 with
the real screens, and hands over to Masuk. The structure follows the RYDESON product pages
(header with anchors and "try" action, hero, a demo moment labelled as demo data, features,
roles, demo data, closing action, footer back to rydeson.tech); the style is Etalase, unchanged.
The copy is the `landing` group of the message catalogue (`apps/pos/src/messages/id.ts`, `en.ts`)
and is not repeated here.

| Part (in reading order)                 | What it holds                                                                                                              | Rules                                                                                                 |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Demo strip                              | The strip every page carries                                                                                               | Unchanged                                                                                             |
| Header                                  | The RYDESON mark and "Takar POS"; anchors to the four sections from 1024 px; the language switch; "Coba demo" from 640 px  | "Coba demo" is the one primary button in the header                                                   |
| Hero                                    | `h1`, a lede of three sentences, "Coba demo" (primary) and "Lihat cara mencobanya" (outline), the demo note                | Left-aligned, `max-w-6xl`; the title is 2.25, 3 and 3.75 rem at phone, tablet and desktop, weight 800 |
| Simulation, "Satu penjualan, dua layar" | A till (branch pills, four product tiles with round photographs, the order tray) beside the owner's dashboard in miniature | Described below                                                                                       |
| Cara mencoba demo                       | Three numbered steps, each with a screenshot of the real screen: Kasir, the receipt, Dasbor                                | Numbered because they are a sequence; screenshots lazy-load at their intrinsic size                   |
| Fitur                                   | The eight features of the catalogue entry, in its order, as a definition list on one sheet                                 | Hairlines between items, two columns from 768 px; no icons                                            |
| Peran                                   | A table: task × Staf cabang × Pemilik, nine rows                                                                           | Mirrors the permission matrix in architecture §8.5; states no figure                                  |
| Data demo                               | Five facts in the simulation notice style, the next reset time, and the closing sheet with a full-width "Coba demo"        | Each fact restates the README's demo-data statement or §16; the page invents none                     |
| Footer                                  | "Takar POS", "Dibuat oleh RYDESON" to `COMPANY_SITE_URL` or `https://rydeson.tech`, the screenshots note                   | —                                                                                                     |

**The simulation** is the page's one memorable moment and runs entirely in the browser. It
uses the four seed products and the active branches as constants; Buah Batu adds its 11% tax as
the real till does, and "Bayar" records an exact-cash sale numbered `CODE-YYMMDD-NNNN` per
branch. The sale then appears on the dashboard's navy slab (net sales, all branches) and in the
per-branch table, where the branch's row takes the tap colour and the accent bar of a current
row, a "baru" tag, and a 900 ms arrival; the figure on the slab rises in 320 ms. Both
animations drop to nothing under `prefers-reduced-motion`. A polite live region announces each
change in one sentence. The slab is the page's only navy block (§8). The purple notice beside
the heading says the page keeps nothing. **No cost, profit or margin figure** is shown, because
the page is public (NFR-13); it reads no database and no session (NFR-12). "Mulai ulang
simulasi" returns it to Rp 0.

**Pictures are imported, not served from `public/`.** The proxy denies unknown paths, so a
file under `public/` answers an anonymous visitor with a redirect to `/masuk`. The product
photographs and the six screenshots (three screens, two languages) are imported and served from
`/_next/static/media/`. The screenshots are captured from a production build with
`apps/pos/scripts/capture-landing-screens.mjs`.

A signed-in visitor sees the same page; "Coba demo" goes to `/masuk`, which sends them to
their own landing (§3).

## 14. Shared components

Components that exist in revision 1 are marked **kept**; the rest are new or changed. Nothing in
this list may be built twice.

| Component         | Responsibility                                                                                      | Variants and states                                                                                                                                                         |
| ----------------- | --------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DemoStrip`       | **kept.** Simulation marker and the next reset time                                                 | normal; last 5 minutes; time unknown; compact (< 768)                                                                                                                       |
| `ShopBand`        | **new.** The counter shell's brown band: identity, locale, account, and the 7 nav links from 768 px | one row (< 768) with "Menu" on Kasir; two rows (≥ 768); step header (replaces it in a Kasir step below 768)                                                                 |
| `OfficeBar`       | **changed** from `AppBar`. The office shell's white app bar                                         | with the "Menu" disclosure (< 1024); without it (≥ 1024)                                                                                                                    |
| `IndexRail`       | **new.** The owner's 16 menus in 6 groups                                                           | rail (≥ 1024); disclosure sheet (< 1024); current item; second-level link under a current parent; `aria-busy` while navigating                                              |
| `TabBar`          | **new.** The staff bottom bar, 4 destinations plus "Lainnya"                                        | current item; the "Lainnya" disclosure open; absent on Kasir below 768                                                                                                      |
| `BranchScopeRail` | **new.** One-of-many branch links reflecting `?cabang=`                                             | with "Pusat" (Monitor Stok); without; sideways scroll (< 768)                                                                                                               |
| `BranchName`      | **new.** A branch's name with its code, consistently formatted                                      | inline; with "Nonaktif"; in a table cell                                                                                                                                    |
| `NoticeRow`       | **kept.** One-line message under the chrome or at the top of a pane                                 | info, success, warning, error, simulation; dismissible or persistent; `status` or `alert`                                                                                   |
| `NavyBlock`       | **kept.** The one amount, plus an optional step button                                              | pane foot (Kasir ≥ 768); fixed bottom bar (Kasir < 768); figure only (Dasbor, Laporan, Petty Cash, Setoran detail); amount size steps                                       |
| `StepButton`      | **kept.** The cyan action inside the block                                                          | available; unavailable with a described reason; busy; with a key hint (≥ 768, fine pointer); 300 ms guard                                                                   |
| `Button`          | **kept.** Actions on white                                                                          | primary, outline, danger outline, danger fill, text; `h-11` (office) and `h-12` (counter); busy                                                                             |
| `ProductBoard`    | **changed.** The ruled contact sheet with roving focus                                              | 2-column rows (< 768); auto-fill grid (≥ 768); skeleton; empty; no result                                                                                                   |
| `ProductTile`     | **changed.** One product: photograph, name, price, stock, in-cart tag                               | the two anatomies of §13.2.4; untracked; stock normal / low / out; in cart; flashing; no photograph                                                                         |
| `ProductPhoto`    | **new.** The one place a product image is rendered                                                  | `sm` 56 / 72 / 40 px; `lg` 220 px; photograph; placeholder; with the "Tanpa foto" caption (detail only)                                                                     |
| `CategoryFilter`  | **kept.** One-of-many filter as toggle buttons                                                      | wrapping row (≥ 768); sideways scroll (< 768)                                                                                                                               |
| `SearchField`     | **kept.** Search input with a clear button and helper text                                          | Kasir (`h-12`, key hint); office toolbars (`h-11`); exact-match number search                                                                                               |
| `Slip`            | **kept.** The right pane: header, lines, summary, block                                             | editable; read-only; empty; cleared with undo; with an alert; receipt                                                                                                       |
| `OrderLine`       | **kept.**                                                                                           | one-row (≥ 1024); two-row (< 1024); read-only; flagged with a fix action; with a limit message                                                                              |
| `QtyStepper`      | **kept.**                                                                                           | decrease-as-remove at 1; increase unavailable at the limit                                                                                                                  |
| `ReductionSlot`   | **new.** The one discount-or-promo slot of FR-7                                                     | empty with two buttons; discount applied; promo applied; promo unavailable with the reason                                                                                  |
| `PromoRows`       | **new.** The promos active today for a branch, terms as prose                                       | selectable (Kasir); read-only with a link (Klaim Promo); at its limit; none active                                                                                          |
| `AmountField`     | **kept.** Large numeric input with an `Rp` or `%` adornment                                         | cash; discount percent; discount rupiah; deposit; expense; top-up                                                                                                           |
| `Keypad`          | **kept.** `1 2 3 / 4 5 6 / 7 8 9 / 000 0 ⌫`                                                         | with "000"; "000" unavailable (percent)                                                                                                                                     |
| `QuickAmounts`    | **kept.**                                                                                           | cash ("Uang pas" plus up to 3); percent (5, 10, 15, 20)                                                                                                                     |
| `Segmented`       | **kept.** A native radio group drawn as adjoining segments                                          | 2 options (method, discount type, stock entry, deposit decision, HPP source); 3 where needed                                                                                |
| `QrisPlaceholder` | **kept.** States that the code is simulated and contains no code-like pattern                       | —                                                                                                                                                                           |
| `CameraPanel`     | **new.** The attendance preview that never reads a frame                                            | before permission; preview; denied; unavailable; recorded; skeleton                                                                                                         |
| `SimNote`         | **new.** The honesty block of §16: what the real thing does, what this build does                   | page-level; row-level; inside a control's panel. Used in exactly five places                                                                                                |
| `Receipt`         | **changed.** FR-19 content including the branch; the print target                                   | screen; print (`--pos-print-ink`); void                                                                                                                                     |
| `DataTable`       | **kept.** A real table with a quiet header row, hairline rows, right-aligned numeric columns        | row link; selected row; stacked rows (< 768); sticky header; skeleton; total row; priority columns                                                                          |
| `LedgerTable`     | **new.** A movement list with a running balance and signed quantities                               | product stock; supply stock; petty cash; with "Tampilkan 50 berikutnya"                                                                                                     |
| `DetailPane`      | **kept.** The right-hand pane from 1024 px, its own page below                                      | receipt; product form; stock card; staff form; branch form; promo detail; deposit decision; nothing selected                                                                |
| `FigureBand`      | **changed** from `FigureRow`. Labelled figures separated by hairlines, never boxed                  | with `NavyBlock` first; plain; 2, 3, 4 or 5 figures; with the voided line beneath                                                                                           |
| `ActionList`      | **new.** The dashboard's "Perlu tindakan" worklist                                                  | with a count and a link; a zero item with no link                                                                                                                           |
| `DayBars`         | **kept.** Net sales per date                                                                        | in-table horizontal bars (Dasbor); column chart plus table (Laporan)                                                                                                        |
| `SplitBar`        | **new.** The two-part cost-and-profit bar                                                           | with both parts named in the accessible name                                                                                                                                |
| `RangePicker`     | **kept.** Presets plus two dates, the range restated, validation                                    | with a status filter; with branch checkboxes (Laporan, Kelola Data); plain                                                                                                  |
| `FormField`       | **kept.** Label, control, helper, error wiring                                                      | text; numeric with an adornment; select; radio group; checkbox; textarea; read-only                                                                                         |
| `CountSheet`      | **new.** One row per tracked item with a count field and a live difference                          | editable; read-only after submission; with a rejected variance notice                                                                                                       |
| `InlineConfirm`   | **kept.** States a consequence and asks once, in place                                              | void; deposit decision; variance decision; distribute; deactivate; move branch; delete category; unsaved changes                                                            |
| `StatusText`      | **kept.** A state as a word, tone only reinforcing                                                  | Selesai, Dibatalkan, Aktif, Nonaktif, Cukup, Menipis, Habis, Menunggu konfirmasi, Dikonfirmasi, Ditolak, Berjalan, Belum mulai, Batas tercapai, Tidak dikirim, Belum dibaca |
| `EmptyState`      | **kept.** What belongs here, and the action that puts it there                                      | per screen                                                                                                                                                                  |
| `Skeleton`        | **changed.** Only the two surfaces of §11.3, widths from the scale                                  | tile; camera                                                                                                                                                                |
| `CopyField`       | **new.** A read-only textarea with a copy button and a selection fallback                           | caption (Promo)                                                                                                                                                             |
| `LiveRegion`      | **kept.** One polite and one assertive region per page                                              | —                                                                                                                                                                           |

## 15. Accessibility

Target: WCAG 2.2 AA (NFR-5), checked at plan time.

**Focus order, Kasir mode `pesanan`** (DOM order equals visual order): skip link "Lewati ke
pesanan" → band (wordmark, nav links or "Menu", locale, "Akun") → `h1` is not focusable → search →
category buttons → the board (one tab stop, arrows inside) → "Kosongkan" → each order line
(decrease, quantity, increase) → "Tambah diskon" → "Pakai promo" → step button. The demo strip
holds nothing focusable.

**Focus order, an office page:** skip link "Lewati ke isi" → app bar → index rail (16 items) →
branch scope rail → page primary action → filters → table rows → paging → detail pane. From 1024
px the rail precedes the content, as it does visually; below 1024 px the "Menu" disclosure is one
stop and the rail is inside it.

**Focus movement on a change of mode or state:**

| Change                          | Focus goes to                                        |
| ------------------------------- | ---------------------------------------------------- |
| → `pembayaran`                  | "Uang diterima" (Tunai) or the method group (QRIS)   |
| → `diskon`                      | "Nilai diskon"                                       |
| → `promo`                       | The first promo row                                  |
| Back to `pesanan`               | The control that opened the panel                    |
| → `pesanan` after 7a or 7c      | The alert at the top of the slip (`tabindex="-1"`)   |
| → `selesai`                     | "Penjualan No. {nomor} tersimpan." (`tabindex="-1"`) |
| "Transaksi baru"                | The search field                                     |
| A line removed                  | The next line's first control, else the search field |
| An `InlineConfirm` opens        | Its heading (`tabindex="-1"`)                        |
| An `InlineConfirm` is cancelled | Its trigger                                          |
| A disclosure closes with `Esc`  | Its toggle                                           |
| A form saves with the pane open | The saved confirmation (`tabindex="-1"`)             |
| A validation error              | The first invalid field                              |
| The camera panel fails          | "Catat masuk tanpa foto"                             |

**Announcements** — one polite and one assertive region per page; each new message replaces the
last:

| Event                                                       | Region    | Text                                                                                                                                    |
| ----------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Product added, quantity changed                             | polite    | "{nama}, jumlah {n}. Total {Rp}."                                                                                                       |
| Line removed; order cleared or restored                     | polite    | "{nama} dihapus. Total {Rp}." / "Pesanan dikosongkan." / "Pesanan dikembalikan. Total {Rp}."                                            |
| Discount or promo applied or removed                        | polite    | "Diskon {n}% diterapkan, potongan {Rp}. Total {Rp}." / "Promo {nama} diterapkan, potongan {Rp}. Total {Rp}." / "… dihapus. Total {Rp}." |
| Amount received changes                                     | polite    | "Kembalian {Rp}." / "Kurang {Rp}." (debounced 500 ms while typing)                                                                      |
| Sale completed                                              | polite    | "Penjualan tersimpan. Total {Rp}. Kembalian {Rp}." / "… Lunas dengan QRIS simulasi."                                                    |
| Limit hit                                                   | polite    | "Stok tersedia hanya {n}." / "Stok {nama} habis."                                                                                       |
| Search result count                                         | polite    | "{n} produk ditemukan." / "Tidak ada produk yang cocok."                                                                                |
| A count difference changes (Stok Harian)                    | polite    | "Selisih {nama}: {±n}."                                                                                                                 |
| A deposit variance changes                                  | polite    | "Selisih {lebih \| kurang} {Rp}."                                                                                                       |
| Any record saved or decided                                 | polite    | The screen's saved sentence from §13                                                                                                    |
| 7a, 7c, 7e, 7g, a changed expected cash, a validation error | assertive | The alert text                                                                                                                          |

**Target sizes.** Counter room: every control at least 48 × 48 px — the band's wordmark, locale
buttons, "Akun", "Menu", the tab bar's items (72 × 56), search, category buttons, stepper parts,
keypad keys (48–56), the step button (56), and every link inside a row (`min-h-12 px-3`). Tiles
are 112–160 px tall and at least 144 px wide. Office room: at least 44 × 44 px, including rail
items, table-row links, and text buttons inside rows (`min-h-11 px-3`). The two sizes together
close QA findings 3 and 4.

**Colour independence** — every meaning carried by a word, a shape or a state attribute, with
colour only reinforcing:

| Meaning                                            | Carried by                                                                                  | Colour reinforces      |
| -------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------- |
| Stock normal / low / out                           | "Stok {n}" / "Sisa {n}" / "Habis"; the out tile also `aria-disabled`                        | muted, warning, danger |
| In the order                                       | The `×{n}` tag                                                                              | blue fill              |
| Selected category, nav item, segment, branch scope | `aria-pressed` / `aria-current` / the checked radio, plus weight 700 and a rule             | blue or white rule     |
| Selected promo row                                 | The checked radio, weight 700 and a 4 px left rule — **never a warm fill**, which is 1,08:1 | brown rule             |
| Sale voided                                        | The word "Dibatalkan", the struck-through total, the receipt's DIBATALKAN line              | danger                 |
| Product or account or branch inactive              | The word "Nonaktif"                                                                         | muted text             |
| Deposit status                                     | "Menunggu konfirmasi" / "Dikonfirmasi" / "Ditolak — {alasan}"                               | none                   |
| A variance or a deposit difference                 | The word "Lebih" / "Kurang" / "Cocok" **before** the signed amount                          | none                   |
| Ledger direction                                   | `+` / `−` signs                                                                             | none                   |
| Note unread                                        | The words "Belum dibaca" plus weight 700                                                    | none                   |
| Attendance photo marker                            | The words "Foto simulasi" / "Tanpa foto"                                                    | none                   |
| A message not sent                                 | The words "Tidak dikirim"                                                                   | purple                 |
| Simulated                                          | The words "Demo", "simulasi"                                                                | purple                 |
| Today's bar                                        | The text "hari ini"                                                                         | navy fill              |
| Cost versus profit in a split bar                  | Both parts named in the bar's accessible name and given as figures in the row's table       | two hues               |
| A product with no photograph                       | Nothing — it carries no meaning the user needs; the name and price are text beside it       | n/a                    |

**Other decisions.**

- Focus indicator: a **3 px** `accent` outline, offset 2 px, as the design boards draw it;
  inset (−3 px) inside the stepper, the segment groups and a row link so an adjoining control
  cannot clip it; `--pos-block-focus` (cyan, 9,16:1) on the navy slab, the only dark surface.
- Unavailable actions use `aria-disabled="true"` and stay focusable with the reason given in
  words nearby, so a keyboard or screen-reader user can find out why. Native `disabled` is used
  only while a request is in flight.
- The on-screen keypad is a convenience for touch; the field is a real input
  (`inputmode="none"`), so hardware keys, paste and assistive input work without it.
- No timed message anywhere: notices stay until dismissed or until the state changes (WCAG
  2.2.1). No drag gesture anywhere (2.5.7); sideways-scrolling rows also respond to keyboard
  focus.
- Sticky and fixed bars: a control that receives focus under the sticky search or above a fixed
  bottom bar is scrolled clear of it with `scroll-padding` (2.4.11).
- Text survives 200 % zoom: at 640 × 360 (1280 at 200 %) Kasir switches to the phone flow and the
  office shell drops the rail into the "Menu" disclosure, so nothing scrolls sideways.
- Every `<img>` has `alt`: `alt=""` for a product photograph and for the placeholder (the name is
  beside it), a describing `alt` for the RYDESON mark, and `alt=""` plus the words "Foto
  simulasi" for the attendance placeholder.
- `lang` matches the chosen language on `<html>`; the locale switch is two buttons, each with its
  language's own name. Page `<title>`: "{Layar} — Takar POS". One `h1` per page; levels never
  skip; panes use `h2`.
- All pages carry `noindex` (NFR-8).
- Tables are real tables with `<th scope>`; the stacked-row form below 768 px is a list whose
  items name each value in words, so nothing depends on column position.

## 16. The simulated integrations, told honestly and only once each

The rule: **the word "simulasi" appears in the same view as the simulated control (NFR-18), and
nowhere else.** A page with no simulated control carries only the demo strip. That is what keeps
Laporan, Produk, Transaksi, Monitor Stok and the rest free of disclaimers while meeting NFR-18
exactly.

One component, `SimNote`, in exactly five places, each saying what the real thing would do and
what this build does:

| Where                                 | What it says (shortened)                                                                                                                                    | Why there                                                      |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Kasir, payment panel, QRIS            | "Pembayaran non-tunai di demo ini hanya dicatat. Tidak ada uang yang berpindah." plus the pattern-free placeholder and the button "Tandai lunas (simulasi)" | The control is there                                           |
| `/absensi`, before the camera opens   | "Kamera hanya menampilkan pratinjau di perangkat Anda. Tidak ada gambar yang diambil, dikirim, atau disimpan — tidak ada kolom gambar di sistem ini."       | Before any permission prompt, so nobody is surprised           |
| `/absensi-karyawan`, page level       | "Kolom “Foto” hanya menyimpan penanda. Tidak ada kolom gambar di basis data."                                                                               | The owner reads records that look like they should have photos |
| `/promo/[id]`, above the caption      | "Aplikasi ini tidak memposting apa pun ke Instagram atau media sosial lain. Salin teks ini dan unggah sendiri."                                             | Beside the copy button, which is the whole mechanism           |
| `/pengaturan/pesan`, page and per row | "Simulasi — tidak dikirim. … Kolom status hanya punya satu nilai: tidak dikirim."                                                                           | An outbox that nothing reads from needs to say so              |

Plus one explanation, in one place, for all five: the read-only integration table on
`/pengaturan` (§13.28), whose columns are "Yang dilakukan versi sungguhan" and "Yang dilakukan
demo ini". Synchronisation appears **only** there: there is no sync indicator anywhere in the
product, because a light that always says "synced" would be an ornament shaped like a lie
(architecture §10.4).

The counter side gets one extra line, on Klaim Promo, because the promo's terms were announced on
Instagram in the fiction and a staff member reading them should know the app did not post them.

## 17. The open design findings from QA, closed

| QA item                                                                                                      | Closed by                                                                                                                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open item 1 / NFR-1: Kasir's LCP is the tightest figure, and photographs make it worse                       | §10.3: every product image lazy with explicit dimensions; the counter-room `h1` set large, naming the branch, as the intended LCP element by stated arithmetic; a transfer budget QA must measure, and the requirement that QA reports the element Lighthouse names                                                     |
| Finding 3 / open item 3: app-bar controls 44 px where NFR-5 asks 48 on checkout; logo link 25 px wide at 360 | §7 density table and §15 target sizes: **every** control in the counter shell is `min-h-12` (48 px) on all eight staff screens, not only Kasir; the wordmark is a `min-h-12 px-3` hit area holding the mark **and** the words, so it is about 96 × 48 px. The office shell keeps 44 px, which NFR-5 allows off checkout |
| Finding 4 / open item 3: ledger sale-number links 16 px tall                                                 | §7: every link inside a table cell or ledger row is `inline-flex min-h-11 px-3` in the office room and `min-h-12` in the counter room                                                                                                                                                                                   |
| Finding 5 / open item 4: the dashboard does not state how many voided sales are excluded                     | §13.9 item 3 — required, with the reason (BR-2 reproducibility), both for all branches and as a per-branch column                                                                                                                                                                                                       |
| Open item 4: the report's per-product table has no "Kategori" column                                         | §13.10 item 8 — the column is required, with the reason                                                                                                                                                                                                                                                                 |
| Finding 6 / open item 6: the receipt prints in brand navy, not black                                         | §6.3 `--pos-print-ink: #000000` and §13.2.8: text, rules and both bordered lines print in it. Contrast 21:1. Scope decision and the promotion question in §6.1 and §20                                                                                                                                                  |
| Open item 7: no loading skeletons (the nonce-only CSP was blamed)                                            | §11.3: the real reason is per-request rendering, so there is no page loading state; navigation feedback, form busy states, and skeletons on the only two surfaces that load after the first paint, built from scale-step widths so the CSP is not a factor                                                              |
| Open item 7: "Stok {n}" shipped where the plan asked for "Sisa {n}"                                          | §13.2.4: the three words are required, because they are what carries the stock state without colour                                                                                                                                                                                                                     |
| Defect D-2 (fixed): the `F9` hint overlapped the label below 768 px                                          | §13.2.5 and §13.2.10: key hints only on fine pointers **and** from 768 px                                                                                                                                                                                                                                               |
| Defect D-1 (fixed): the reset handler erased the stale-order change list                                     | §13.2.11: all changes are listed in one list, built once                                                                                                                                                                                                                                                                |
| Open item 7: the "not permitted" page answers 200                                                            | Noted in §13.29 for the engineer; not a design decision                                                                                                                                                                                                                                                                 |

## 18. Requirement coverage

Every FR with a user-facing part has a screen. The three with none are marked.

| Requirements                                                                                      | Screen                                                                                                                                    |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| FR-1, FR-3, FR-32, FR-37                                                                          | §13.1 Masuk; §12.1 session states; §11.1 "Akun"                                                                                           |
| FR-2, FR-41                                                                                       | §11 both shells; §13.29 system pages; §12.1 permission row                                                                                |
| FR-4 to FR-20                                                                                     | §13.2 Kasir, all subsections; §13.2.8 receipt and print (FR-19, NFR-11)                                                                   |
| FR-21, FR-22, FR-23, FR-42                                                                        | §13.12 Master Produk and its Kategori sub-view                                                                                            |
| FR-24, FR-25, FR-26                                                                               | §13.15 Monitor Stok; §13.16 kartu stok                                                                                                    |
| FR-27                                                                                             | §13.3 Riwayat (staff); §13.11 Transaksi (owner)                                                                                           |
| FR-28, FR-29                                                                                      | §13.11 void; §13.9 item 3 and §13.10 item 4 for the voided figures                                                                        |
| FR-30, FR-58, FR-59                                                                               | §13.10 Laporan                                                                                                                            |
| FR-31                                                                                             | §13.9 Dasbor                                                                                                                              |
| FR-33                                                                                             | §12.1 reset rows; §11.1 demo strip                                                                                                        |
| FR-34                                                                                             | §12.1 cap and rate-limit rows, on every screen that writes                                                                                |
| FR-35                                                                                             | No upload control exists on any screen; §10.1 states why products still have pictures                                                     |
| FR-36                                                                                             | §13.24 Kelola Cabang; §13.28 the per-branch tax table; the tax row in §13.2.5 and the receipt                                             |
| FR-38                                                                                             | §13.24 Kelola Cabang                                                                                                                      |
| FR-39                                                                                             | §11.1 the branch in every staff `h1`; §11.2 the branch scope rail; §13.2.7 the owner's branch chooser                                     |
| FR-40                                                                                             | §13.23 Kelola Staff                                                                                                                       |
| FR-43, FR-44                                                                                      | §13.13 Resep                                                                                                                              |
| FR-45                                                                                             | §13.14 Bahan & kemasan                                                                                                                    |
| FR-46                                                                                             | §13.17 Distribusi                                                                                                                         |
| FR-47                                                                                             | §13.4 Stok Harian (submit); §13.15 the variance decision (confirm or reject)                                                              |
| FR-48                                                                                             | §13.5 Pengeluaran (staff); §13.20 Kelola Pengeluaran (owner)                                                                              |
| FR-49                                                                                             | §13.18 Petty Cash; the source field in §13.5                                                                                              |
| FR-50, FR-51                                                                                      | §13.6 Setor Kas; §13.19 Setoran Kas                                                                                                       |
| FR-52                                                                                             | §13.21 Catatan Karyawan; the staff note form sits in §13.5's screen footer as "Kirim catatan ke pemilik" (see §20 assumption 4)           |
| FR-53, FR-54                                                                                      | §13.8 Absensi; §13.22 Absensi Karyawan                                                                                                    |
| FR-55, FR-56, FR-57                                                                               | §13.25 Promo Instagram; §13.7 Klaim Promo; §13.2.6 the promo panel                                                                        |
| FR-60, FR-62                                                                                      | §13.26 Kelola Data                                                                                                                        |
| FR-61                                                                                             | §13.27 Log Aktivitas                                                                                                                      |
| FR-63                                                                                             | §13.28 Pengaturan, with the recorded departure over the integration switches                                                              |
| FR-64                                                                                             | §13.28 Pesan (simulasi)                                                                                                                   |
| FR-65                                                                                             | §13.28 the integration table — one row, no indicator anywhere (§16)                                                                       |
| NFR-5                                                                                             | §15 in full                                                                                                                               |
| NFR-9                                                                                             | §9 formatting; §11.1 and §11.2 the locale switch                                                                                          |
| NFR-10                                                                                            | Every screen's responsive row; §13.2.12 the Kasir fit calculation                                                                         |
| NFR-11                                                                                            | §13.2.8 print                                                                                                                             |
| NFR-18                                                                                            | §16                                                                                                                                       |
| FR-16, FR-17, FR-10, FR-11 to FR-15, NFR-2, NFR-4, NFR-12, NFR-13, NFR-14, NFR-15, NFR-16, NFR-17 | No user interface of their own; they surface as the states of §13.2.11 and §12.1, and as the absence of any cost figure on a staff screen |

## 19. Self-review

### 19.1 Against the "What to avoid" table in `principles.md`, row by row

| Avoid                                                                  | Result                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| The standard landing page (hero, feature cards, stats strip, CTA band) | **Not present.** `/masuk` is five account rows, three sentences and a disclosure. A product photograph as a hero image was considered for exactly the reason the owner gave and rejected in §13.1, with the reason recorded                                                                                                                                                                                                                      |
| A card grid for every list                                             | **One grid in 29 screens**, the Kasir board, justified in §13.2.1 by choice-by-recognition over 34 items with pictures, and drawn as butted ruled cells with no shadow, radius or gap. Everything else is a table (19 screens), list rows (5), a definition list (6), a numbered list (2) or prose. No screen uses cards                                                                                                                         |
| Gradients on backgrounds, buttons, text                                | **Not present.** The brand gradient is not used in this app at all                                                                                                                                                                                                                                                                                                                                                                               |
| Glass panels, glows, blurred blobs, floating shapes                    | **Not present.** No shadow, blur, overlay or floating element anywhere; regions are divided by hairlines and by the warm-ground / white-sheet contrast                                                                                                                                                                                                                                                                                           |
| Large radii and pill buttons                                           | **Not present.** No radius on tiles, band, tab bar or rail; `rounded-md` (4 px) on buttons and inputs; `rounded-sm` (2 px) on the `×{n}` tag. Status is plain text, so there are not even status pills                                                                                                                                                                                                                                           |
| Huge headlines with no hierarchy beneath                               | **Changed during planning.** The counter-room `h1` was going to be `text-xl` like the office room's; it is now `text-2xl`/`text-3xl` for two stated reasons (legibility at a counter, and the LCP anchor of §10.3) and it names the branch, so it carries information rather than size. The largest type remains a figure, not a headline. Every screen in §13 names one dominant element                                                        |
| Animation on scroll, hover lifts, parallax                             | **Not present.** One 120 ms inset ring confirming a tap. Hover changes a background on fine pointers only. **No photograph zooms, lifts, fades in or reveals on scroll** — named in §5 and §13.2.4 because it is the obvious temptation once pictures arrive                                                                                                                                                                                     |
| Icons as decoration; stock illustrations                               | **Not present, and no icon set at all.** The owner's 16 menus and the staff's 5 tabs are words; §1 names the cost of the alternative. Remaining glyphs: `−`, `+`, `×`, `⌫`, each the label of its own action with an accessible name. No illustration anywhere. The one drawn mark is the 45° hairline in the no-photograph tile, which carries meaning (§10.4). The product photographs are photographs of the goods being sold, not decoration |
| Arbitrary spacing and one-off colours                                  | **Not present.** Every size is a scale step (`h-6`, `h-10`, `h-11`, `h-12`, `h-14`, `h-16`, `h-20`, `h-28`, `h-40`, `w-24`, `w-56`, `w-80`, `w-96`, `w-112`, `size-14`, `size-55`); the one grid track, `minmax(9rem, 1fr)`, equals `36` on the scale. Five new colour values exist, each in §6.3 with a named job, a contrast check and the alternative that was tried first                                                                    |
| Placeholder copy, invented numbers, fake testimonials                  | **Not present.** All copy is final catalogue text. Figures in the wireframes are the seeded catalogue's own prices (`seed/catalog.ts`) or are marked as illustrative. No testimonial, metric, client or URL is invented; the only external URL is the company website, read from configuration                                                                                                                                                   |
| Everything centred                                                     | **Not present.** Text is left-aligned on a grid at every width. The only centred things are the quantity inside the stepper, the text inside the QRIS placeholder, and the 45° mark inside the no-photograph tile                                                                                                                                                                                                                                |

### 19.2 Against the blueprint's "what makes this type look generic"

Sidebar admin template: the owner's rail is a ruled table of contents on the same white as the
page — no icons, no fills, no rounded active pill — and the staff side has no sidebar at any
width. Tiles with shadows and icons: butted ruled cells with photographs. Coloured stat cards: a
figure band on hairlines, never boxed. A payment modal over a confirmation modal: payment is a
pane and **no dialog exists anywhere in the product**, including for voiding a sale, confirming a
deposit and deactivating a branch.

### 19.3 Checks

- **Primary journey budget:** 6 taps against FR-4's 8, one screen, no dialog; the next sale costs
  0 taps from 768 px and 1 on a phone. Photographs add no tap. **Met on paper.**
- **Second journey:** 2 page loads, no typing. **Met on paper.**
- **One dominant element per screen:** named in all 29 specifications.
- **At most one card grid:** one grid, and it is not cards. **Met.**
- **Every data-driven view has loading, empty, error, success and permission:** through §12.1 plus
  each screen's own table. **Met.**
- **Four widths for every screen:** through each archetype plus the per-screen deviations. **Met.**
- **Only tokens are named; no hex outside §6.3.** **Met.**
- **Every FR with a user-facing part maps to a screen:** §18. **Met.**
- **Contrast:** 19 new pairs computed in §6.4, 21 carried pairs restated, and 6 failing pairs
  named as forbidden. The lowest pair in use is `ink-subtle` on `surface-muted` at 4,60 (carried
  from revision 1 and measured by QA). **Met on paper; recompute with a script before the build,
  since these were done by hand.**
- **Kasir fit at 1024 × 768:** calculated in §13.2.12 — about 290 px for order lines after 184 px
  of chrome, against revision 1's 610 px of pane. This is the one number this plan makes worse,
  and it is the stated price of 16 menus and the LCP anchor. **Measure it.**
- **Tile density:** about 8 products visible at 360 px (revision 1: about 9,5) and about 15 at
  1024 px (revision 1: about 26). The search field and the category row, not scrolling, are how a
  product is found. **Judge it on screen.**

## 20. Assumptions, and open issues for the user

### Assumptions — each with what changes if it is wrong

| #   | Assumption                                                                                                                                                                                                                                              | If wrong                                                                                                     |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| 1   | ~~The warm ground, the roast-brown band and the photographs are what the owner meant by "polos banget"~~ — **settled**: the owner chose Etalase on 2026-12-03, and revision 2.1 replaces the warm ground and the band with the cool ground and the lift | —                                                                                                            |
| 2   | `apps/pos` keeps the per-request server rendering of architecture §7.3, so there is no page-level loading state                                                                                                                                         | §11.3 needs skeletons for every archetype, built the same way (scale-step widths)                            |
| 3   | Absensi belongs in the staff navigation as a seventh destination, behind "Lainnya" at 360 px, although the owner's list of six omits it (FR-53)                                                                                                         | If the owner wants it out of the menu, it becomes reachable only from the "Akun" sheet; nothing else changes |
| 4   | A staff member writes a note from the Pengeluaran screen's footer ("Kirim catatan ke pemilik"), because FR-52 gives staff the action but the owner's list of six staff menus has no "Catatan" entry and architecture §7.3 has no staff note route       | A ninth staff route and a ninth tab-bar entry are needed; the form itself is unchanged                       |
| 5   | Nunito Sans Variable supports tabular figures (`tnum`). Carried from revision 1 and still not verified                                                                                                                                                  | Amount columns will not align; fall back to fixed-width figure boxes or raise it as a design-system question |
| 6   | `F2`, `F4`, `F6`, `F9` are free in the supported browsers. `F6` is new in this revision and was not checked on any platform                                                                                                                             | Choose other keys; §13.2.10 and the hints change, nothing else                                               |
| 7   | The seeded branch names used in the copy ("Sudut Dago", "Dipatiukur", "Buahbatu", "Antapani") are illustrative; the seed defines the real ones                                                                                                          | The copy's `{Nama}` placeholders already carry it; only the wireframes change                                |
| 8   | The 144 px thumbnail set can be produced by the same step that produced the 440 px files                                                                                                                                                                | Serve the 440 px files everywhere and measure §10.3's budget before calling the build done                   |
| 9   | The server returns the rate-limit wait and the next reset time                                                                                                                                                                                          | Messages fall back to "sebentar lagi" and the strip shows only the marker                                    |
| 10  | The catalogue is reloaded after each completed sale, after 7a/7c, after a reset notice and when the window regains focus                                                                                                                                | Tile stock figures go stale more often; state 7a still keeps the data correct                                |
| 11  | A visitor-created product can never have a photograph, so the placeholder is permanent and common                                                                                                                                                       | If photographs are ever uploadable, FR-35 and PRD §9 change first, and §10.4 becomes an edge case            |

### Open issues — decisions for the user or the main session

| #   | Issue                                                                                                                                                                                                                                                                                        | Who decides                  |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 1   | **Eight token additions** (§6.3), five of them new raw values in the app's own stylesheet under `--pos-`. This plan proposes; it has edited nothing. Approve, trim, or re-tune the two brown values and the warm ground                                                                      | Main session, with the owner |
| 2   | **The six missing photographs.** NON-004, TEH-002, RTI-004, RTI-007, KMS-002, KMS-003. Source six more CC0 files so all 36 seeded products have one, or accept the designed placeholder? The placeholder must exist either way, for visitor-created products                                 | PRD owner                    |
| 3   | **The 144 px thumbnail set** (§10.2): a one-off generation step and 30 extra committed files, with a `devDependency` or an external tool as the named cost. Approve, or accept the 440 px fallback and the measurement risk                                                                  | Main session                 |
| 4   | **Promote `--pos-print-ink` to `--rds-print-ink`?** It is generic, but Takar POS is the only app that prints, and the rule is "not before two consumers" (§6.1)                                                                                                                              | Main session                 |
| 5   | **Is "Bahan & kemasan" a sub-view of Master Produk or a seventeenth menu?** This plan makes it a sub-view, with "Distribusi" likewise under Monitor Stok, to keep the owner's list at exactly 16                                                                                             | PRD owner                    |
| 6   | **FR-63 versus architecture §10.4.** FR-63 asks for one switch per integration, defaulting to off and fixed off in the demo; the architecture stores no switch and this plan shows a read-only table instead, with the reason on the page. Confirm the departure (architecture open issue 5) | PRD owner                    |
| 7   | **Kasir's vertical budget** (§13.2.12). The brown band's second row and the visible `h1` cost 96 px of the tablet pane against revision 1. Accept, or drop the band's nav row at 768–1023 px and move the seven links behind a "Menu" disclosure there?                                      | PRD owner, after seeing it   |
| 8   | **Tile density against pictures** (§19.3): about 8 products visible on a phone instead of 9,5, and 15 instead of 26 at 1024 px. Accept, or add a text-only density for the board as a setting? This plan recommends accepting it: a setting is state nobody asked for                        | PRD owner, after seeing it   |
| 9   | **Branch names in copy.** The wireframes and sample strings use illustrative Bandung district names; the seed owns the real four                                                                                                                                                             | PRD owner                    |
| 10  | **LCP is unmeasured**, as is every other rendered property of this plan. §10.3 lists exactly what QA must report rather than assume                                                                                                                                                          | qa-engineer                  |

---

## 21. What the build found — slice 1, measured (2026-11-26)

Added by the frontend engineer after building slice 1 (`/masuk`, the counter shell with Kasir
and Riwayat Transaksi, the office shell with Dasbor, Laporan, Transaksi, Master Produk, Monitor
Stok, Kelola Cabang, Kelola Staff and Pengaturan, and the three system pages). Everything below
was observed in Chrome against the production build, not calculated. The figures are written by
`apps/pos/e2e/measurements.spec.ts` into `apps/pos/test-results/measurements.json`.

### 21.1 The three figures the plan said it was not entitled to assume

| Figure                                            | Planned                                                      | Measured                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kasir's order-line space at 1024 × 768 (§13.2.12) | "about 290 px … four one-row lines"                          | **261 px**, and a one-row line is **67 px**, so **three lines** are fully visible before the slip scrolls. The navy block and its button stay in view and the page itself never scrolls                                                                                                                              |
| Kasir's LCP element and value (§10.3)             | "the page heading, by arithmetic", at every width            | 360 px: the `h1` "Kasir — Cabang Dago", **0,36–0,47 s** over three runs — as intended. **At 1024 px it is a tile photograph** (`products/sm/kop-002.webp`, 12.720 px² against the heading's 7.840 px²), **0,54–1,14 s**. §10.3 item 2 overestimated the heading's box at that width; NFR-1's 2,5 s is met either way |
| Transfer of the Kasir board (§10.3 item 3)        | under 350 KB in total, of which at most 60 KB product images | **368 KB** at 1024 px, of which **92 KB** is 32 photographs; **365 KB** at 360 px, of which 91 KB is 31 photographs. About 5% over the stated budget, and the overrun is the application's own JavaScript, not the pictures                                                                                          |

### 21.2 Departures from the plan, and the reason for each

| §           | Plan                                                                                 | Built                                                                                                                     | Why                                                                                                                                                      |
| ----------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 11.1        | The band's wordmark is a `min-h-12 px-3` hit area holding the mark **and** the words | Below 768 px the words are `sr-only`; the mark plus its padding is the 48 × 48 target                                     | Measured: at 360 px the full wordmark with the locale switch, "Menu" and "Akun" overflowed the viewport by 14 px. The accessible name is unchanged       |
| 11.2        | The same, at 44 px, in the office bar                                                | The same treatment below 768 px                                                                                           | The same overflow, 21 px, on `/dasbor` at 360 px                                                                                                         |
| 11.1        | The band's second row carries all seven destinations                                 | It carries the two that exist and one non-interactive line naming the five that do not, "… — belum tersedia di slice ini" | A link to a route that does not exist is worse than a plain statement. The same five sit behind "Lainnya" in the tab bar                                 |
| 11.2        | The rail is sixteen menus                                                            | It is sixteen, with the eleven of slices 2–6 `aria-disabled` and one sentence above the list                              | The same reason. The sentence is above the list because the rail is taller than a 768 px viewport, so a note under it is never read                      |
| 12.1        | Tables drop priority columns below 1024 px                                           | Laporan's four breakdown tables and Pengaturan's two also scroll inside a focusable, named container                      | Measured: `/laporan` pushed the page to 640 px wide at 360 px. §12.1 already allows a contained scroll for long numbers; this applies it to whole tables |
| 13.2.7      | The branch chooser row reads "{n} produk dilacak di cabang ini"                      | It reads the branch code and the city                                                                                     | No slice-1 query carries a tracked-product count per branch, and a page may not add a second read for one sentence                                       |
| 13.3, 13.11 | Both ledgers open with a figure band of two to four figures                          | Neither has one; the result line carries the count                                                                        | `sales.listSales` returns `totalItems` and nothing else for the filtered set (see 21.3)                                                                  |
| 13.9        | Dasbor states the voided count under the band and again per branch                   | It does not                                                                                                               | `reports.getDashboard` carries no voided figures (see 21.3). QA finding 5 stays open until that lands                                                    |
| 13.9        | Dasbor's figure band is five figures                                                 | Four, plus the navy block                                                                                                 | The fifth was the voided line, above                                                                                                                     |
| 13.11       | The transaction table has a "Dilayani" column                                        | It does not                                                                                                               | `SaleSummary` carries no actor (see 21.3)                                                                                                                |
| 13.10       | Laporan shows "Pengeluaran" and "Hasil bersih"                                       | It shows gross, discount, promo discount, tax, count, average, voided, HPP, gross profit and margin                       | Expenses arrive in slice 3; a net result computed without them would be a false figure                                                                   |
| 13.12       | The product form links to that product's stock card                                  | It links to Monitor Stok                                                                                                  | A stock card is a (branch, product) pair and the form knows no branch                                                                                    |
| 13.15       | The stock card sits in a pane with the list beside it                                | The pane is given width only once a card is open                                                                          | Measured: an empty 480 px pane left the balance table 248 px at 1024 px. The "pick a row" sentence moved under the figure band                           |
| 13.28       | Pengaturan has an "Umum" and a "Pesan (simulasi)" sub-view                           | Only "Umum", with no sub-view links                                                                                       | The outbox reader is slice 6                                                                                                                             |
| 13.3        | Riwayat Transaksi is the staff ledger                                                | An owner session on `/riwayat` is redirected to `/transaksi`                                                              | The owner has no branch, so the counter ledger has nothing to scope to; `/transaksi` is the same data with the branch rail                               |

### 21.3 What slice 1's contract would need for the plan to be met in full

Four shape changes, no new endpoint. Each closes a clause this build could not honour:

1. `SalesList` needs totals for the filtered set — `{ saleCount, netSalesAmount, voidedCount, voidedAmount }` — for the figure bands of §13.3 and §13.11.
2. `SaleSummary` needs `completedBy` for §13.11's "Dilayani" column, and `branchCode` so a branch is written the one way §9 requires.
3. `Dashboard.today` and `Dashboard.byBranch[]` need `voidedCount` and `voidedAmount` for §13.9 item 3 — QA finding 5.
4. `Report.byProduct[]` needs `categoryName`; the build reads the catalogue a second time to fill §13.10 item 8's column.

## 22. What the Etalase restyle measured (2026-12-11)

Added by the frontend engineer after restyling every built screen into the direction of §5.
Observed in Chrome against the production build; `apps/pos/e2e/measurements.spec.ts` writes the
figures into `apps/pos/test-results/measurements.json` on every run.

### 22.1 The three figures, re-measured

| Figure                                 | Revision 2 (2026-11-26)                                             | Revision 2.1, Etalase                                                                                                                                                                                      |
| -------------------------------------- | ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Kasir's order-line space at 1024 × 768 | 261 px of pane, a 67 px one-row line, **three** lines fully visible | 235 px of pane; a one-row line is **63 px** and a line whose name wraps is 73 px; **three** lines fully visible. Unchanged — the fourth line is still out of reach                                         |
| Kasir's LCP element and value          | the `h1` at 360 px; **a tile photograph** at 1024 px                | **the `h1` at both widths** — 312 ms at 360 px and 700 ms at 1024 px on 4× throttled CPU over simulated 4G, and 0,28–0,76 s / 0,31–1,17 s over four runs. The round 72 px photographs are too small to win |
| Transfer of the Kasir board            | 368 KB at 1024 px, of which 92 KB was 32 photographs                | 407 KB at 1024 px, of which 96 KB is 32 photographs; 362 KB at 360 px, of which 59 KB is 21. The photographs are unchanged; the stylesheet grew                                                            |

**The three-line slip is unchanged, and so is the reason.** The tray gained room from the
shorter line (63 px against 67) and lost it again to the dashed rule, the 40 px total and the
16 px-taller Pay button. A fourth line needs about 37 px more pane, and the only places left
to take it from are the Pay button's height and the total's size, which are the two things the
design board is most explicit about. It stays an owner decision, as recorded in STATUS.md.

### 22.2 Departures from the design boards, and the reason for each

| Board         | The board draws                                                | What was built                                                                                 | Why                                                                                                                                                |
| ------------- | -------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Kasir-B`     | A round photograph on every order line                         | No photograph on an order line                                                                 | At 1024 px the tray is 384 px wide; a 48 px circle and its gap leave the name 80 px, which truncated "Americano". The figures win the width        |
| `Kasir-B`     | A "Paling sering dipesan" row of three large favourites        | Not built                                                                                      | There is no favourites concept in the product and no query that would carry one. Inventing one would be a feature, not a restyle                   |
| `Kasir-B`     | Two destinations in the segmented control ("Kasir", "Riwayat") | Seven, on the same white pill, scrolling sideways when they do not fit                         | The counter shell has seven destinations (§11.1). Dropping five to match the drawing would remove navigation                                       |
| `Kasir-B`     | A dashed "Tambah diskon" in `#b9c0ce`                          | The same control with a `--pos-control-border` edge                                            | The dashed edge is the control's only boundary, and `line-strong` is 1,83:1 on white — below WCAG 1.4.11's 3:1                                     |
| `Kasir-B`     | The `F9` hint on 18% white over blue                           | The hint on a `blue-700` chip                                                                  | White on that pale chip measures 3,78:1. White on `blue-700` is 7,87:1                                                                             |
| `Dasbor-B`    | A seven-column bar chart of the week                           | The seven-day **table** with a bar inside each row, as revision 2 built it                     | §8.1 requires every bar series to carry its table, and the table is the thing the owner reads. Restyling is not the moment to replace a built view |
| `Dasbor-B`    | Four per-branch cards with progress bars                       | The per-branch **table** inside a card                                                         | Same reason: seven comparable figures per branch are a table (§12.3), and the data is already there                                                |
| Both          | White figure tiles on the paper ground                         | White where they lie on the ground, ground-filled where they lie inside a sheet                | White on white is no object at all. The board sets its own quiet rows in the ground colour for exactly that reason                                 |
| Neither board | —                                                              | Every screen the boards do not draw: one white sheet per page, cards inside it, the same pills | The extension is written down in §11 and §12 so it can be judged against something                                                                 |
