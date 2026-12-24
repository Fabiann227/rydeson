# Point of Sale — status

Product name: Takar POS
Shape: full application
Blueprint: templates/blueprints/pos.md
Updated: 2026-12-25

## Revision 2 — multi-branch (in progress)

On 2026-11-26 the owner expanded the product from a single shop with a cashier and an owner to
a multi-branch system with an owner and branch staff, 22 menus and four external integrations.
The owner also decided that Takar POS **stays a public demo**, so those four integrations are
simulated and labelled. The answers are at the top of `02-prd.md`.

**Version 0.3.0 — slices 1 to 6 and the Etalase restyle — is deployed** at
https://pos.76-13-22-7.sslip.io since 2026-12-11, and the catalog entry points at it with
screenshots recaptured from that demo the same day. The demo's new address is
https://pos.rydeson.tech (2026-12-24); the move off the preview server is under way, and the
catalog entry switches to the new address once it has been opened and checked there. It replaced 0.2.0, which was slice 1 only.
Slice 7, the quality and documentation pass, has not run: this release went out on the owner's
explicit instruction before that pass, so its accessibility, print and Web Vitals checks are
still outstanding on the live demo. Verification of the release is in
`apps/pos/docs/deployment.md`.

**Version 0.5.0 (2026-12-25, live since 2026-12-25)** restyles every screen, the public page and the
receipt to the RYDESON dark foundation in `packages/design-tokens`, replacing Etalase
(04-ui-plan.md revision 2.3, §5.0). No route, wording, query or behaviour changed. It runs on
https://pos.rydeson.tech since 2026-12-25 (see `apps/pos/docs/deployment.md`).

| #   | Phase                        | State                                          | Output                               | Notes                                                                                                                                                                                           |
| --- | ---------------------------- | ---------------------------------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Discovery                    | done                                           | docs/products/pos/01-discovery.md    | Still describes revision 1's problem; the problem itself is unchanged                                                                                                                           |
| 2   | Product planning             | done                                           | docs/products/pos/02-prd.md          | Revision 2, 2026-11-26: 65 FR, 18 NFR, 22 feature areas                                                                                                                                         |
| 3   | Technical architecture       | done                                           | docs/products/pos/03-architecture.md | Revision 2; ADR 0008-0011 Accepted; seven build slices                                                                                                                                          |
| 4   | UI/UX planning               | done                                           | docs/products/pos/04-ui-plan.md      | Revision 2.3 (2026-12-25): the dark foundation replaces Etalase (2.1); two shells, 29 screens                                                                                                   |
| 5   | Implementation               | in progress                                    | apps/pos/                            | Slices 1-6 done and verified; restyled to Etalase (0.3.0), then to the dark foundation (0.5.0, local); slice 7 not started                                                                      |
| 6   | Quality assurance            | done, slice 1                                  | docs/products/pos/06-qa-report.md    | Rewritten for revision 2 on 2026-11-29: 70 rows, 5 defects fixed, 11 open items                                                                                                                 |
| 7   | Documentation and deployment | deployed; the slice 7 quality pass not started | apps/pos/docs/                       | 0.3.0 live since 2026-12-11, replacing 0.2.0 at the same URL. Accessibility with a screen reader, A4 and 80 mm print, Web Vitals on the live URL and the dependency audit are still outstanding |
| 8   | Catalog registration         | done                                           | point-of-sale.yaml                   | Three screenshots recaptured on 2026-12-25 from a local 0.5.0 production build (dark foundation); they match the live demo once 0.5.0 is deployed. `demoVerifiedOn` stays 2026-12-24 (0.4.0)    |

## Assets ready for revision 2

In `apps/pos/public/products/`, all static files that ship with the application — there is no
image column and no upload endpoint (PRD exclusion, amended 2026-11-26).

| Asset            | What                                                                                                                                                                                                                                                                                                         |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `<sku>.webp`     | 32 photographs, 440 x 440, CC0 or public domain, found through Openverse on 2026-11-26. 612 KB in total                                                                                                                                                                                                      |
| `sm/<sku>.webp`  | The same 32 at 144 x 144 for the Kasir board and the product list. **Measured: 85,5 KB in total, mean 2,7 KB, largest 6,2 KB** — under the 5 KB mean the UI plan set as the threshold for its primary approach (§10.3)                                                                                       |
| `tanpa-foto.svg` | The no-photograph tile of UI plan §10.4: a `--pos-photo-frame` square with one 45° `--rds-blue-700` hairline. The two colours are written as literal hex because an `img` cannot read a custom property; the file says so and names the tokens. Also copied into `sm/` so the markup is identical either way |
| `ATTRIBUTION.md` | Source, creator and licence of every photograph                                                                                                                                                                                                                                                              |

Four products have no photograph — Susu Jahe, Teh Tarik, Teh Melati Botol, Kopi Susu Botol — and
use the tile. Freely licensed collections do not cover those Indonesian items; searches under
CC0, public domain and CC-BY returned the wrong subject, a visible trademark, or alcohol.

## Checkpoints

- A (PRD revision 1): confirmed 2026-11-25
- B (UI plan revision 1): confirmed 2026-11-25
- Revision 2 scope and the five open decisions: answered by the owner 2026-11-26
- Next checkpoint: the build sequence and the revision 2 UI plan, before any code is written

## Build sequence (architecture section 18)

Seven slices, each one deployable. Slice 1 is the multi-branch foundation plus every must-have
feature and **cannot be split**, because the old per-product stock balance cannot coexist with
per-branch stock and the authorisation model cannot be half branch-aware. It is roughly 55-70%
of the original build; the whole revision is about 155-170% of it. Slices 2-5 (central stock ·
cash · people · promo) are independent of each other; 6 is governance, 7 is the quality bar.

Migration is in place, not a rebuild: the HTTP wrapper, error shape, Origin check, limiter,
session module, CSP proxy, money and sale domain, the seed generator, the Dockerfile and every
QA and security fix all survive.

## Slice 1 progress

**Server side — done, verified in the main session on 2026-11-26.** `npm run check` clean,
**844 tests in 25 files passing**, `npm run build` succeeds.

- Authorisation foundation built first, as ADR 0010 requires: `lib/actor.ts` reads the account
  and its branch from the database on every request; one `BranchScope`; `lib/route-policy.ts`
  as the route registry. Three whole-application suites drive every registered route —
  isolation (60 tests), cost tokens (29) and activity (21) — so a route added later is covered
  without anyone remembering to cover it.
- `cashier` is now `staff` everywhere, including both message catalogues.
- Features: branches, staff accounts, products with HPP, per-branch tax, branch stock with the
  guarded decrement, stock monitor and stock card, sale at a branch with `CODE-YYMMDD-NNNN`,
  staff history, owner review and void, dashboard and report with cost of goods, profit and
  margin, the activity-log appender, six caps and four rate-limit buckets.
- 19 endpoints and 14 page queries; `apps/pos/docs/api.md` rewritten.

**Reset measured against NFR-3's 60-second budget:** seed is about 46.900 rows (4 branches,
5 accounts, 36 products, 13.599 sales over 61 dates, 25.259 lines with cost snapshots); the
database file is 18,1 MB. Boot on an empty file 2,26 s; steady state 0,85–0,94 s, of which
0,73–0,83 s holds the lock. Peak resident memory 141 MB against a 384 MB heap cap in a 640 MB
container. Worst case is **3,8% of the budget**. A test runs one full reset on every test run
and fails if the budget is ever exceeded. Measured on the development machine only — the
preview server must be read from its `reset_succeeded` log line after deployment.

**Two schema findings the backend engineer hit and fixed**, both worth a second opinion:
`sale_sequences.branch_id` is `ON DELETE RESTRICT` while the reset rewrites `branches`, so the
high-water marks are now read into memory, the table deleted, and the values written back
raised — same guarantee, different mechanism. And nothing ever inserted the single
`shop_settings` row, so the settings endpoint answered 500 until the seed began upserting it;
a test caught that, not a review.

**Deployed 2026-11-29 as `rydeson-pos:0.2.0`** to https://pos.76-13-22-7.sslip.io, replacing
0.1.0, and the website catalog entry republished as `rydeson-website:0.3.1`. Verification of
both is recorded in their deployment logs. Phases 6, 7 and 8 are done for slice 1.

**Screens — built and reviewed in the browser.** Twenty routes from UI plan revision 2: the
counter shell (Kasir, Riwayat) and the office shell with the sixteen-menu index rail, the five
menus of later slices shown in place and disabled so their position is learnable now. 869 unit
tests and 28 end-to-end tests pass against the production build; `review.spec.ts` opens every
screen at 360, 768, 1024 and 1440 in both languages and fails on a console error, a CSP refusal,
an HTTP 400 or any sideways scroll at 360.

Thirty-two product photographs are in place (CC0 or public domain, sourced and recorded in
`apps/pos/public/products/ATTRIBUTION.md`); four Indonesian items with no usable image fall back
to the drawn placeholder. Three were replaced on 2026-11-29 (Americano, Es Kopi Susu, Es Teh
Manis): the originals framed badly once the tile cut the square to a 2:1 band, showing a white
field, a milk carton and a beach sunset instead of the drink. The replacements are cropped on
the subject, and Es Teh Manis is cropped low on purpose so a lemon slice stays out of frame —
lemon iced tea is a different product in this catalogue.

### The three figures §13.2.12, §10.3 and §19.3 refused to assume

Measured in Chrome against the production build by `e2e/measurements.spec.ts`, which writes
`test-results/measurements.json` on every run.

| Figure                               | Plan                       | Measured                                                                                                                                       |
| ------------------------------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Order lines fitting at 1024 × 768    | about 290 px, four lines   | **261 px, three lines**; the pay block stays visible and the page itself never scrolls                                                         |
| Largest contentful paint on `/kasir` | the `h1`, by intent        | **360 px: the `h1` at 436 ms.** 1024 px: the first tile photograph at 0,5–1,0 s — both far inside NFR-1, on 4× throttled CPU over simulated 4G |
| Kasir board transfer                 | `sm/` at about 2,7 KB each | **377 KB in total**, of which 94 KB is 32 photographs                                                                                          |

The slip holds one line fewer than planned. A one-row line cannot be shorter than 67 px because
the quantity stepper is a 48 px touch target, so the lines are not where the space is. **A defect
followed from it and is fixed:** lines are appended, so the line a cashier had just added sat
below the fold and the tap looked as though nothing had happened. The slip now brings the line
just touched into view, and `e2e/measurements.spec.ts` fails without that behaviour — confirmed
by disabling it. Whether to buy the fourth line back by shortening the chrome above the board is
an owner decision, recorded under Open items.

## Slice 2 progress

**Supplies, recipes and the daily stock count - done.** Built by an agent, then verified
independently in the main session on 2026-11-29 on the final state of the code: `npm run check`
clean, **1046 unit tests in 29 files**, `npm run build` listing all seven new endpoints and ten
new pages, and **37 Playwright tests** passing against the production build.

- `supply_items` with its unit, cost per unit and threshold; creating one inserts its
  `supply_stock` row at the central store and at every branch, at 0, in the same transaction.
- **Invariant S** is live: `applySupplyMovement` is the only writer, moving the maintained
  balance and appending the ledger row together under one guarded conditional update. The
  invariant gained a third clause - the two halves of a distribution cancel - which runs inside
  the reset transaction and has a test that breaks it deliberately.
- Distribution in both directions as one transaction, whole-or-nothing: a line above the source
  balance refuses the whole request, moves nothing, and names every short item.
- Recipes rewrite HPP on a cost change: a new `costPerUnitAmount` recomputes `products.hpp_amount`
  for every recipe product holding that item, in the same transaction. **Stored sale lines never
  move**, so FR-42's history stays intact.
- Staff submit one count per branch per business date; the owner confirms or rejects each
  variance. A confirmation writes exactly one `adjustment` movement with reason `stock_count`; a
  rejection changes nothing and stays visible to the branch.
- Isolation went from 60 to 115 tests, because the ten new pages and seven new endpoints are
  registered in `route-policy.ts` and the whole-application suites therefore drive them without
  anyone remembering to.

**One finding that outranked the code:** `stock.count` is a **staff-only** permission, following
architecture section 8.5 rather than the PRD's FR-47 role column. `PERMISSION_MATRIX.owner` is no
longer "every permission", which is the first time the owner is refused anything, so the
not-permitted page gained its own owner wording.

Reset measured with the full 60-day history: **49.210 rows, 1,01 s total**, 0,81 s in the one
blocking transaction, 140 MB resident - **1,7% of NFR-3's budget**. Invariants P, S and C all run
inside that transaction.

**Not deployed.** The live demo still runs 0.2.0, which is slice 1 only.

## Slice 3 progress

**Expenses, petty cash and the cash deposit - done.** Built by an agent, then verified
independently in the main session on 2026-11-29 on the final state of the code: `npm run check`
clean, **1174 unit tests in 32 files** (was 1046 in 29), `npm run build` from an emptied `.next`
listing all six new pages and six new endpoint groups, and **39 Playwright tests** passing against
that production build (was 37).

- FR-48 expenses: staff record for their own branch on the server's business date; the owner alone
  edits or voids. A voided expense stops counting towards expected cash.
- FR-49 petty cash: `cash.applyPettyCashEntry` is the only writer of the account and its ledger,
  moving both under one conditional update. Invariant C gained three clauses tying the ledger to the
  expenses that caused it, and runs inside the reset transaction.
- FR-50 expected cash: the PRD's worked example (1.250.000 - 85.000 = 1.165.000, a deposit of
  1.160.000 giving -5.000) is both a unit test and a database test.
- FR-51 deposit and decision: one live deposit per branch per date, the surplus reason of flow 2
  step 4b, and the recompute guard - `409 expected_cash_changed` - applied on **both** submission
  and decision, not only the decision the architecture asked for, because the stored snapshot is
  CHECK-tied to the variance and must never hold a figure nobody saw.
- FR-59 report: expenses by source and category, petty-cash movement, net result per scope and per
  branch.
- Outbox: exactly two live events, `deposit_submitted` and `deposit_decided`, appended in the same
  transaction and rendered from the catalogue in the actor's language. Nothing is sent and the
  schema still cannot record a send.

**Five menus are now live links:** `/pengeluaran`, `/setor-kas`, `/petty-cash`, `/setoran-kas`,
`/kelola-pengeluaran`. Seven belonging to slices 4-6 remain unavailable.

**Two contradictions in what was already written down, both fixed.** `domain/integrations.ts` held
the wrong expense categories - slice 1 shipped `bahan, kemasan, gaji, sewa, utilitas, perawatan,
lainnya` and keyed both message catalogues to it, while the database CHECK and FR-48 say
`ingredients, packaging, transport, utilities, repairs, staff_meal, other`. `/pengaturan` was
therefore advertising categories the product cannot record. And staff-only routes are now three
rather than one: `cash.branchExpenses` and `cash.submitDeposit` join `stock.count`.

Reset measured with the full 60-day history: **49.856 rows, 0,71-0,76 s total**, 0,58-0,61 s in the
one blocking transaction, 127-131 MB resident. Concurrency re-checked with 20 worker threads
spending one petty-cash balance: exactly one expense, one ledger row, balance 0.

**Not deployed.** The live demo still runs 0.2.0, which is slice 1 only.

## Slice 4 progress

**Attendance, staff notes and the owner monitors - done.** Built by an agent, then verified
independently in the main session on 2026-11-30 on the final state of the code: `npm run check`
clean, **1321 unit tests in 36 files** (was 1174 in 32), `npm run build` from an emptied `.next`
listing `/absensi`, `/absensi-karyawan`, `/catatan-karyawan` and the three new endpoints, and
**45 Playwright tests** passing against that production build (was 39).

- FR-53/FR-54 attendance: one `clock_in` and one `clock_out` per account per shift, where a shift
  is the WIB business date `domain/time.businessDateOf` already defines - no second notion of a
  day was introduced. A repeat answers `409 attendance_already_recorded` naming the first one's
  time; a clock-out with no clock-in answers `409 clock_in_required`. No route, service or trigger
  allows an edit or a delete by any role.
- **NFR-15 is provable, not asserted.** The camera preview runs in `<video srcObject>` and no frame
  is ever read: there is no canvas, no `toDataURL`, no `ImageCapture` and no `FormData` anywhere in
  `features/people`. The request schema is a `strictObject` of four fields, so twelve plausible
  image keys, a data URL, a multipart body and an oversized body are each **refused** (422/400/413)
  rather than ignored. Camera denied gives the marker `tanpa_foto` and the record still exists.
  `Permissions-Policy: camera=(self)` is set on `/absensi` only, `camera=()` elsewhere.
- FR-52 staff notes: staff write for their own branch, 10-500 characters; the owner marks read as a
  guarded transition, so a second attempt answers `409 note_already_read` and changes nothing.
- **Invariant A** added to `src/db/integrity.ts` - every attendance instant must fall inside its
  recorded business date. It immediately caught a wrong fixture in `constraints.test.ts`, which is
  what an invariant is for.
- Outbox: **no runtime event was added.** Architecture section 10.4 gives `no_clock_in` to the seed
  only, because nothing in a request can notice a shift that never started. The seed writes exactly
  one such row, `status = 'not_sent'`.

**Three menus are now live links:** `/absensi`, `/catatan-karyawan`, `/absensi-karyawan`. Four
belonging to slices 5-6 remain unavailable.

**Slice-3 drift in the counter tab bar, found and fixed.** UI plan section 11.1 fixes four tabs plus
"Lainnya", but the code derived the tabs from "has an href", so slice 3 had quietly shipped six and
slice 4 would have shipped seven at 51 px each. The tabs are declared data now.

**The demo's empty hour, found and fixed.** Between 00.00 and 01.00 WIB the seed is generated for
the reset boundary, which at that hour is the start of today, so there is no sale, deposit,
attendance or pending count for the current date. That is correct behaviour but it broke three
end-to-end specs, which now make their own cash and their own pending count; the suite is
hour-independent. Recorded in the README and `database.md`.

**What was not verified, and why:** the camera-**allowed** path. Headless Chrome has no device, so
every run denies it; `getUserMedia`, the preview and "Rekam (simulasi)" are unit-covered at the
endpoint and reasoned about, not seen in a browser with a real camera. That the browser consequently
permits `getUserMedia` on `/absensi` is MDN's documented behaviour, not something observed here.
No screen-reader pass; Chrome only, as for slices 1-3.

**Not deployed.** The live demo still runs 0.2.0, which is slice 1 only.

## Slice 5 progress

**Promos — done.** This section was **missing**: slice 5 shipped without a status note, without
a README paragraph, without an end-to-end spec, and without adding its four screens to the
review sweep. Slice 6 wrote all four. What slice 5 built, recorded here after the fact:

- FR-55 the owner's promo: name, terms, a percentage or rupiah rule, a period, the branches it
  applies to and a maximum number of claims; frozen after its first claim, deactivation still
  open, and `409 promo_has_claims` on any edit attempt after that.
- FR-56 the claim: a claim exists **only inside a stored sale**, so it cannot dangle, and the
  guarded insert is what makes the maximum hold under concurrency. Four refusals by name:
  `inactive`, `outside_period`, `other_branch`, `limit_reached`.
- FR-57 "Promo Instagram": `promoCaption` is a pure function and its result is **not stored**,
  so it cannot drift from the promo it describes. Nothing is published anywhere.
- FR-7's promo clause enforced in three places: the request schema, the one `SaleReduction` the
  service builds, and `sales_promo_check` in the database.

**Verified in the main session on 2026-11-30:** `npm run check` clean, 1453 unit tests in 38
files, the build listing the four new pages and two new endpoints, 45 Playwright tests.

## Slice 6 progress

**Governance — the activity-log reader, the outbox reader, the CSV export and the integration
list — done.** Built by an agent, then verified independently in the main session on 2026-12-11
on the final state of the code: `npm run check` clean with **zero warnings**, **1543 unit tests
in 42 files** (was 1453 in 38), `npm run build` from an emptied `.next` listing `/kelola-data`,
`/log-aktivitas`, `/pengaturan/pesan` and `GET /api/v1/reports/transactions.csv`, and **51
Playwright tests** passing against that production build (was 45).

The figures above are the measured ones. The agent's own draft of this section claimed 1564
tests in 44 files and left the Playwright count unfilled; its run was cut off before it could
finish. Both numbers were corrected here against a clean run.

The PRD's numbering is not the one the task brief used: **FR-60 is the CSV export**, FR-61 the
activity log, FR-62 Kelola Data's "only export" statement, FR-63 the Pengaturan integration
list, FR-64 the message outbox and FR-65 the no-synchronisation statement. All six are
discharged; the paragraphs below use the PRD's numbers.

- **FR-61, the activity-log reader.** `/log-aktivitas`, owner only, newest first, 50 per page,
  filtered by date range, branch, account and kind of action. The order is
  `created_at DESC, id DESC`: rows appended inside one transaction share their instant, so
  without the autoincrement tie-break a page boundary between two of them could show one twice
  and the other never. **A page past the last one is served the last page**, with the page asked
  for reported beside the page shown, so the screen says the address was adjusted — this is
  deliberately not what `/transaksi?page=9999` does, which still prints
  "Menampilkan 499.901–1.234 dari 1.234". That remains slice 1's open defect; it was left alone
  because fixing it changes slice 1's screens.
- **One nullable column read as three places.** UI plan §13.27 asks for both "Pusat" and
  "Seluruh usaha" from `activity_log.branch_id`. A null whose action is in
  `BUSINESS_WIDE_ACTIONS` is business-wide; any other null is the central store, which is what a
  supply movement at `stock_location = 'central'` really is. No column was added.
- **FR-64, the outbox reader.** `/pengaturan/pesan`, owner only, under a standing
  "Simulasi — tidak dikirim" notice that states the schema fact: the status column admits one
  value. `OutboxMessageView` has **no** `status` property at all, so no reader can branch on one.
  The stored text is shown as stored rather than re-rendered in the reading language, because
  what the owner must be able to check is the message as it would have gone out; a row composed
  in the other language is labelled and the note under the table says why.
- **FR-60, the CSV export, and only export.** `GET /api/v1/reports/transactions.csv`, owner only
  under `reports.view` (architecture 8.5 puts the export in the report's own row). Fourteen
  columns in FR-60's order; amounts whole, no thousands separator. `/kelola-data` states that
  export is the only data operation and lists what does not exist, each entry ending in
  "belum ada".
- **The file is safe to open.** A text field beginning `=`, `+`, `-`, `@`, a tab or a carriage
  return is prefixed with an apostrophe — quoting alone does not help, because a spreadsheet
  strips the quotes before it decides. The guard is applied to **text cells only**: a negative
  gross profit has to stay a number a spreadsheet can sum. A UTF-8 byte-order mark is prepended
  by the writer, not by the caller. Both are tested on the bytes the endpoint really served.
  **`Response.text()` and a default `TextDecoder` each strip a leading U+FEFF**, so the first
  version of the test could not see the mark that was on the wire; `src/test/helpers.call` now
  returns the raw bytes and decodes with `ignoreBOM`.
- **FR-63 and FR-65, the integration list.** Already built in slice 1 and verified here: five
  rows from `domain/integrations.ts`, each with the state "Simulasi" and one sentence on what
  the real thing would do and what this build does. **No switch, no stored flag, no credential,
  no endpoint and no new environment variable** — `.env.example` is untouched, and config still
  takes exactly `APP_ORIGIN`, `SESSION_SECRET` and `DATABASE_PATH` plus the optional ones.
- **NFR-16 discharged two ways.** The ESLint rule of ADR 0009 point 5 is intact and a test now
  asserts it is still in `eslint.config.mjs`, so deleting the rule does not quietly pass; and a
  second test sweeps every file under `src` for `fetch`, `XMLHttpRequest`, the Node HTTP modules,
  `undici`, `axios`, `sendBeacon`, `WebSocket` and `EventSource` and finds none outside
  `lib/api-client.ts`, which runs in the browser. The egress observation is recorded below.
- **No migration and no index.** Both tables already carry their `branch_id` index and
  `activity_log` its `created_at` index. `message_outbox` is bounded by seven event kinds and the
  per-area caps, so a `created_at` index on it would be speculative.

**Both remaining menus are live, and the mechanism is gone.** `/kelola-data` and
`/log-aktivitas` are links; **no menu is disabled anywhere**, in either shell.
`Destination.href` is no longer nullable, `components/later-slice.tsx` is deleted, and
`counter.notInSlice` and `counter.notInSliceNote` are out of both catalogues — leaving them
would have been unreachable code. The counter tab bar is still the declared four plus
"Lainnya"; it did not grow.

**Three defects slice 5 had already shipped, found by doing this.**

1. The brown counter band printed a **stray "— belum tersedia di slice ini"** with nothing
   before it, on every counter page at 768 px and above: it rendered a list of the destinations
   with no `href`, and slice 5 emptied that list when Klaim Promo went live. Removed with the
   mechanism.
2. The owner's index rail carried **"Menu berikut belum tersedia di slice ini."** as a standing
   header, unconditionally. Removed.
3. The **seeded activity sample was wrong twice over**, and only a reader could show it. A
   prefix rule gave nine actions the record kind `shop_settings` — `supply_item_created`,
   `distribution_created`, `recipe_updated`, `expense_recorded`, `petty_cash_topped_up`,
   `deposit_submitted`, `attendance_recorded` and the two `staff_note_*` — and gave the two
   `stock_count_*` actions `product_stock_movement`. And it credited **the owner** with clocking
   in, submitting a deposit, submitting a count and writing a staff note, four things
   architecture 8.5 forbids the owner. Both are now explicit tables, and a staff-only action is
   attributed to the staff account of the branch it happened at.

**A fourth, in the test harness, which weakened a guarantee.** `src/test/helpers.call` set the
`cookie` header from its `cookie` option **after** applying the caller's own headers, so it
overwrote them. `cost-tokens.test.ts` sends the session cookie and `pos_locale` together to read
every route "in both languages" — and the locale was being discarded on every endpoint case, so
the English half of NFR-13's endpoint sweep had never run. The caller's header now wins. The
suite still passes, so no English cost label was leaking; the check is simply real now.

**`review.spec.ts` does not read the route registry** — contrary to what the task brief
assumed. Its screen list is hand-written, and **slice 5's four screens were never added**:
`/klaim-promo`, `/promo`, `/promo/baru` and `/promo/{id}` had never been opened at 360, 768,
1024 or 1440 px in either language. They are in it now, with slice 6's three, taking the sweep
from 41 screens to 48.

**And the sweep immediately earned its keep: a real layout defect, in slice 6's own screens.**
At 360 px both governance ledgers made the **page** scroll sideways — the activity log to 498 px
and the message outbox to 604 px against a 360 px viewport. Two separate causes:

1. The outbox table had **no scroll container at all**. The code comment said one was
   unnecessary "because the message column wraps"; that reasoning was simply wrong, and the
   measured 588 px of table said so. It is wrapped in `TableScroll` now, like every other
   office ledger.
2. `TableScroll` was **not enough for either of them**. `.data-table` is `width: 100%` with
   auto layout, so a table whose cells are sentences grows to its widest cell — 504 px for the
   activity log — and the root reported that width even though the scroll container was 328 px
   and `document.body.scrollWidth` was 360 px. Auto layout is right for the figure tables (a
   rupiah amount must not wrap mid-number) and wrong for these two, whose cells are phrases. A
   scoped `.data-table-fixed` now gives both `table-layout: fixed`, each with a `<colgroup>` on
   the twelfths scale so the prose column keeps its room, and the `whitespace-nowrap` on the
   instant cell is gone — inside a fixed cell it would overflow rather than wrap, which is the
   thing being avoided. Measured after the fix: every ledger at 360 px reports a document width
   of exactly 360.

**What I could not explain**, and am not going to pretend to: `/absensi-karyawan`'s table is
495 px wide under the same `TableScroll` and the root does **not** report it, while the activity
log's 504 px one did. The threshold between the two was not found. The fix does not depend on
knowing why, because it removes the condition — neither table is now wider than its container —
but the mechanism is unexplained and a future wide table may trip it again. The sweep is what
would catch that.

**A trap worth recording for whoever measures next.** `page.addStyleTag` and a `<style>` element
appended inside `page.evaluate` are both **refused by the application's own Content Security
Policy**, silently in the second case. Four diagnostic probes appeared to prove the table was
not the cause; they had simply never been applied. The answer only came from changing the real
stylesheet and rebuilding.

**Reset measured against NFR-3's 60-second budget:** **50.815 rows, 0,96–1,26 s total**,
0,72–1,04 s in the one blocking transaction, 15–17 MB of heap for the generation step —
**1,6–2,1% of the budget**, two runs on the development machine. From this slice the figure is
printed by the test on every run (`resetBudget:` in the Vitest output), so it stops being
something somebody has to remember to measure. Invariants P, S, C and A all run inside that
transaction.

**Not deployed.** The live demo still runs 0.2.0, which is slice 1 only.

## Slice 6.5 — Etalase restyle

**The whole application restyled into the direction the owner chose on 2026-12-03 — done.**
Verified on 2026-12-11 on the final state of the code: `npm run check` clean with **zero
warnings**, **1548 unit tests in 43 files** (was 1543 in 42 — the five new ones guard the
no-photograph tile, below), `npm run build` from an emptied `.next`, and **51 Playwright
tests** passing against that production build. No route, requirement, query, state
or user-facing string changed; this is how the screens look, not what they do.

The specification was the two artboards in `apps/pos/docs/design-reference/` (`Kasir-B` and
`Dasbor-B`). They draw two screens; the other forty-seven were extended from the same
vocabulary, and the extension is written down in `04-ui-plan.md` revision 2.1 §5 to §8 and §11.

**What changed, in one paragraph.** Both rooms now stand on one cool paper ground, and
everything you can touch is a white object lying on it under a two-part lift (a 1 px contact
shadow and a wide soft drop) with a generous corner — 14 px on a control, 22 px on a tile,
30 px on the order tray. The roast-brown band is gone; the counter band's controls are white
pills on the ground. The menu is tiles carrying **round** photographs instead of a ruled
contact sheet of squares. The order is one white card with the deepest shadow on the screen, a
dashed rule above a 40 px total and a blue **Bayar** button on a solid edge that travels down
when pressed. The office index floats on its own white card with a navy pill under the current
menu, and every page's work sits on one white sheet. Whatever is current anywhere — menu,
destination, segment, branch scope, category — is a navy pill with a soft navy shadow.

**The warm ground is gone, and with it four of the five raw colour values.** Revision 2 kept
`--pos-shop-surface` (`#F7F1E8`) and `--pos-shop-line` (`#E6DACA`) as raw values because
RYDESON's navy-tinted neutrals were judged to cast cool under a warm food photograph. Etalase's
ground is cool by design, so the reason was re-examined by looking: the 32 seeded photographs
were rendered as 72 px circles on a ground derived from the brand tokens
(`color-mix(in srgb, var(--rds-blue-100) 50%, var(--rds-white))` = `#F1F4FA`) at 360, 768, 1024
and 1440 px in both languages. On round tiles each photograph sits on **white**, not on the
ground, so there is no cast to judge — the ground only ever meets the tile's shadow. The warm
values are therefore deleted, together with `--pos-brew`, `--pos-brew-wash` and
`--pos-brew-ring`: the no-photograph tile is now `--rds-blue-100` with a `--rds-blue-700` mark,
and the tap confirmation is a navy ring. **`--pos-print-ink` (`#000000`) is the only raw value
left in the application**, and it is used only inside `@media print`.

**Cyan left the product except as a focus ring.** The design board gives the sale screen a blue
Pay button on a white tray, so the cyan "step button inside the navy block" has no place to be;
`--pos-step`, `--pos-step-hover`, `--pos-step-text`, `--pos-step-off-surface` and
`--pos-step-off-text` are deleted. Cyan survives as `--pos-block-focus`, the focus ring on the
navy slab, which is the only dark surface in the product and where blue would be 3,2:1.

**Seventeen tokens were added** — the ground, seven shadows, five radii, the pressed edge and
its colour, and the chip and the focus ring that belong to the navy slab — all of them either
an alias of an `--rds-*` primitive or derived from one with `color-mix()`. `--pos-brew-wash`
was renamed `--pos-photo-frame` and re-pointed at `--rds-blue-100`, which is the same job on a
cool ground. Every one is listed with its job in `04-ui-plan.md` §6.3.

### The three figures, re-measured

| Figure                               | Before the restyle                                   | After                                                                             |
| ------------------------------------ | ---------------------------------------------------- | --------------------------------------------------------------------------------- |
| Order lines fitting at 1024 × 768    | 261 px of pane, a 67 px line, **three** lines        | **235 px** of pane, a **63 px** line (73 px when the name wraps), **three** lines |
| Largest contentful paint on `/kasir` | 360 px: the `h1`. **1024 px: the first photograph**  | **The `h1` at both widths** — 312 ms at 360 px, 700 ms at 1024 px                 |
| Kasir board transfer                 | 368 KB at 1024 px, of which 92 KB was 32 photographs | **407 KB** at 1024 px, of which **96 KB** is 32 photographs                       |

The slip holds **three** lines, exactly as it did before the restyle: the line is 4 px
shorter and the tray's foot is taller by about the same. The fourth line is still out of
reach — it needs about 37 px more pane, and the only places left to take it from are the Pay
button's height and the total's size, which are the two things the design board is most
explicit about. The open item stands as it did.

The LCP is the one real improvement: `04-ui-plan.md` §10.3 intended the page heading to be the
largest paint at every width, and at 1024 px revision 2 measured a tile photograph instead.
Round 72 px photographs are too small to win, so the heading is now the LCP at both widths.
The figure varies a good deal with the throttled run — 0,28 s to 0,76 s at 360 px and 0,31 s
to 1,17 s at 1024 px over four runs on this machine — and every one of them is inside NFR-1's
2,5 s.

Transfer grew by about 39 KB at 1024 px. The photographs are the same 32 files; the growth is
the stylesheet, which now carries the shadows, the radii and the object classes.

**One defect this restyle made and then caught.** A comment rewritten to name the
`--pos-photo-frame` token put a **double hyphen inside an XML comment**, which is not
well-formed; both copies of `tanpa-foto.svg` stopped parsing and every product without a
photograph rendered as a blank circle. Nothing failed — the `img` is `alt=""`, the file still
answers 200, and no test looked at it. It was found by looking at a screenshot.
`src/domain/product-photo.test.ts` now asserts that neither file's comments contain `--`, that
each ends in `</svg>` and that both carry the two token values of UI plan §10.4.

### Two defects the main session found afterwards, and fixed

**The two fixed-layout ledgers crushed their own columns on a phone, and the scroll region
they sit in never really contained them.** The governance ledgers use `table-layout: fixed` so
their prose cells wrap rather than push the page sideways. Fixed layout divides whatever width
it is handed, with no floor, so at 360 px the five and six column proportions came out near
50 px: measured in the browser, **the activity log clipped 104 cells and the message outbox
215**. `WAKTU` ran into `AKUN`, `CABANG` into `TINDAKAN`, and `CATATAN TERKAIT` was cut off at
the sheet's edge. Nothing failed, because the page itself still did not scroll sideways and
that is all the screen sweep asserts; the defect was visible only in a screenshot.

Giving the tables a width floor fixed the clipping — 0 cells on both — and **broke the page**,
which is how the real defect came out. With a 640 px table in a 296 px region the screen sweep
failed at 360 px in both languages: `documentElement.scrollWidth` 651 px, and
`window.scrollTo(500, 0)` really moved the page 291 px sideways. The region itself was correct
(296 px wide, `overflow-x: auto`, scrolling, clipping) and **every ancestor measured 360 px or
less**, so the overflow was escaping to the root scroller past a region that looked right.
`overflow-x: clip` on the sheet, on `main` and on `body` each changed nothing; only paint
containment on the region held it. `TableScroll` now carries `contain: paint`, which is what
makes the UI plan's §12.1 rule — "the table scrolls inside its container" — actually true, and
it applies to every office ledger, not only these two.

This is the same escape slice 6 ran into and worked around by making the ledgers never exceed
their container; the workaround is what crushed the columns. With the region fixed, the floors
(40 rem, and 48 rem for the six-column outbox) do their job: **0 clipped cells, the region
scrolls, the page does not.** Guarded by two new tests in `narrow-layout.spec.ts` (6 tests to
8), which assert all three at once — the first attempt passed the clipping half and failed the
page half, so both halves are held.

**The contrast test was measuring colour strings it cannot parse.** `review.spec.ts`'s NFR-5
check read `fillStyle` back from a canvas on the stated assumption that the canvas normalises
any colour syntax to sRGB bytes. It does not: this browser returns `color(srgb 0.945 0.957
0.980)` and `oklab(...)` unchanged, with components in 0 to 1. The helper then read those
fractions as bytes, so any `color-mix()` — which is what `--pos-ground` is — would have been
measured as black. The pair it happens to test today is plain `rgb()` on both sides, so the
assertion was right by luck. It now paints the colour on a 1 px canvas and reads the pixel back.
The same method, applied to every run of text on seventeen screens at 360 and 1024 px in both
roles, found **no text below its WCAG 1.4.3 threshold** — which is what settles that the seven
remaining `text-ink-subtle` usages all land on white, where slate-500 is 4,89:1, and never on
the ground, where it is 4,44:1.

### What this restyle did not verify

- **One browser.** Chrome only, as the suite is configured. Nothing was opened in Firefox,
  Safari or on a real tablet or phone.
- **No screen reader.** Roles, names and the focus order were asserted in the browser
  (`review.spec.ts`), but no assistive technology was driven.
- **Browser zoom at 200%** was not exercised directly; the 640 px viewport that
  `narrow-layout.spec.ts` uses is its equivalent for the sale screen only.
- **The deployed demo still runs 0.2.0.** Nothing was deployed.

## Open items

Waiting for the owner:

- Approve the build sequence, and say whether slice 1 is deployed on its own or held until
  more slices are done.
- Two residual risks of a shared public demo, unchanged from revision 1 (security findings
  L-2 and L-4 in `06-qa-report.md`).
- **FR-52 contradicts architecture section 7.3 and the owner's own menu list.** FR-52 gives staff
  both a write and a read of their branch's notes; section 7.3 declares no staff note page, and the
  six staff menus the owner listed contain no "Catatan". Built per UI plan section 20 assumption 4 -
  the note form sits in the footer of `/pengeluaran`. If the owner wants a seventh staff
  destination it is a new page and a ninth tab-bar entry; the form and the queries are unchanged.
- **A shift is the business date.** Architecture section 1 records that the PRD excludes a shift
  entity, so attendance is keyed to the WIB business date. If a shift may ever span midnight, the
  unique index and `listAttendanceForShift` both change. An engineering reading, not an owner
  decision.
- Two defaults the UI plan names nowhere: `/absensi-karyawan` opens on the last seven business
  dates, `/catatan-karyawan` on the full 60.
- The Kasir slip holds three order lines at 1024 x 768, not the four the plan calculated.
  **Unchanged by the Etalase restyle** (slice 6.5): the line is 4 px shorter and the tray's
  foot is taller by about the same, so the count did not move. The room is in the chrome above
  the board and in the tray's foot, not in the lines: the demo strip, the band's two rows and
  the visible `h1` come to about 209 px, and the foot's dashed rule, 40 px total and 64 px Pay
  button come to about 150 px. Buying the fourth line back means giving one of those up, and
  the `h1` is both the branch name a cashier sells into and the measured LCP anchor at every
  width. Left as it is until the owner says otherwise.
- ~~The owner dashboard opens at Rp 0 for every figure.~~ **Withdrawn 2026-11-29.** The seed
  generates the complete past business dates _and today up to the current moment_
  (`seed/generate.ts:549,597`), so the dashboard carries real figures whenever anyone is
  likely to look. The screenshot that prompted this item was taken at 00:11 WIB, when today
  was eleven minutes old. Confirmed on the deployed demo at 12:39 WIB: Rp 3.979.380 across
  87 transactions.
