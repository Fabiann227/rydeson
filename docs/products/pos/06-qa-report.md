# QA report — Takar POS

**Revision 2, slice 1.** This file replaces the 2026-11-26 report, which tested revision 1
(0.1.0, two roles, one shop). The revision 1 findings that were carried forward "to be closed by
the rebuild rather than patched" are each followed up in
[Carried from revision 1](#carried-from-revision-1).

Date: 2026-11-29 (08.30–09.45 WIB) · Tester: qa-engineer agent · Requirements:
[02-prd.md](02-prd.md) revision 2 (65 FR, 18 NFR), the slice 1 scope of
[03-architecture.md](03-architecture.md) section 15, and [04-ui-plan.md](04-ui-plan.md)
revision 2 including its section 21.

Build: local production build of `apps/pos` (`npm run build`, standalone output). The repository
has no commits, so there is no commit to name; the build tested last is the one produced after
the fixes in this report, with `npm run check`, `npm run test`, `npm run build` and
`E2E_PORT=4421 npx playwright test` all run against it.

Environment: Windows 11, Node 22.23.2, server started from `scripts/start.mjs` on
`http://localhost:4421` with `TRUSTED_PROXY_HOPS=1`, `RESET_SCHEDULE_ENABLED=false` and a SQLite
file in a temp folder, seeded from scratch at boot (46.322 rows). Browser: Google Chrome driven
by Playwright 1.65.1, headless. Nothing was tested on the preview server, in a container, on a
real phone, or in Safari, Firefox or Edge.

## Summary

Result: **ready with accepted issues** for a slice 1 deployment, provided the open items below
are accepted or routed. Open issues: 11 (0 critical, 0 major, 6 minor, 5 decisions or notes).

| Group                                           | Rows | Pass | Fail | Not verified |
| ----------------------------------------------- | ---- | ---- | ---- | ------------ |
| Functional requirements in slice 1              | 44   | 44   | 0    | 0            |
| Non-functional in slice 1                       | 11   | 11   | 0    | 0            |
| Non-functional due in slice 7, measured early   | 5    | 5    | 0    | 0            |
| Business requirements                           | 6    | 5    | 0    | 1            |
| User flows in slice 1 (1, 4, 6) and their paths | 4    | 4    | 0    | 0            |
| **Total**                                       | 70   | 69   | 0    | 1            |

Five rows pass with a clause that could not be reached here, each named in its row and repeated
under [Not verified](#open-issues-and-decisions): FR-33's "resetting, try again shortly" message,
FR-34's larger caps, FR-35's egress at the socket, NFR-10 outside Chrome and NFR-11
on paper.

Nothing in slice 1 is wrong in a way that produces a false figure, loses money or leaks another
branch's data. The branch isolation, cost confidentiality, idempotency and transaction-number
claims were each exercised against the running build and held. Five defects were found and fixed, four of them with a
regression test written first; the open items are gaps between the UI plan and the build that need
a shape change or a decision, not arithmetic faults.

## Test plan

| Risk area                                                   | Why it matters                             | Level                                                     | Reason for level                                                    |
| ----------------------------------------------------------- | ------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------- |
| Branch isolation (every record, every route)                | BR-5, the one claim the product makes      | Vitest whole-application suite + HTTP against the build   | A server rule; re-driven over HTTP because the build is what ships  |
| Cost confidentiality (HPP, profit, margin)                  | BR-5; a staff screen must never carry cost | Vitest `cost-tokens` over every route × both languages    | Property-shape property, cheapest to assert over the whole registry |
| Totals, discount, tax, rounding, change                     | Wrong money on a receipt                   | Unit (existing) + HTTP with the PRD's worked example      | A pure rule, re-checked through the HTTP boundary that ships        |
| Stock decrement, void return, ledger balance                | Stock stops explaining itself              | Integration (existing) + HTTP with read-back on the page  | Depends on a transaction and a constraint                           |
| Simultaneous sales for the last unit                        | Overselling                                | 20 parallel HTTP requests on one branch balance           | Needs real concurrency on one database                              |
| Idempotency of sales and stock entries                      | A replay creates a second record           | HTTP replay of the same key                               | The guarantee is in the handler and the unique index                |
| Transaction numbers per branch, across resets               | Two sales share a number                   | HTTP + the existing reset suite                           | The counter is raised by the reset, which only a reset run can show |
| Report and dashboard figures                                | Decisions taken on wrong numbers           | Page text reconciled by hand against the transaction list | Formatting is part of the figure                                    |
| Rate limits and caps                                        | One visitor spoils the demo for the rest   | HTTP burst against the running limiter                    | Needs the running limiter                                           |
| Layout at 360/768/1024/1440, keyboard, contrast, print, WIB | Unusable or inaccessible screens           | Browser measurements and screenshots                      | Only observable in a rendered page                                  |
| Reset budget and memory                                     | The demo stalls on the hour                | Boot log of the real reset + the existing budget test     | Needs the real seed at full size                                    |

End-to-end journeys (durable, `apps/pos/e2e/`, 32 tests after this report):

1. Staff completes a cash sale → the owner finds it on the dashboard and in history → void →
   the stock returns, both movements in the ledger (`primary-journey.spec.ts`).
2. Sign-in and the role guard: redirects, wrong credentials, landing page per role, staff on
   owner pages and on an owner endpoint, sign-out, **and an account deactivated mid-order**
   (`access.spec.ts`).
3. Language switch on the sign-in page and on the sale screen, with the order kept
   (`language.spec.ts`).
4. Every screen at 360/768/1024/1440 in both languages, with console, CSP, HTTP status,
   sideways scroll, the `h1` count, the Kasir focus order **and the placeholder contrast**
   (`review.spec.ts`).
5. The three figures the UI plan refused to assume, and the slip scrolling a new line into
   view (`measurements.spec.ts`); the stale-order path (`stale-order.spec.ts`); narrow layout
   and **the two app-bar target sizes** (`narrow-layout.spec.ts`).

Not tested, and why: the framework, Next.js and the libraries; source-level rules
(code-reviewer); deep security testing (security-reviewer); Safari, Firefox, Edge and real
devices (not installed); a screen reader (none available); printing on paper; the Linux
container, Caddy and the preview server (phase 7); slices 2–7, which are not built and whose
menus are shown disabled on purpose.

## Automated results

| Command                                  | Result                                         | Notes                                           |
| ---------------------------------------- | ---------------------------------------------- | ----------------------------------------------- |
| `npm run check --workspace @rydeson/pos` | clean                                          | `next typegen`, `tsc --noEmit`, `eslint .`      |
| `npm run test --workspace @rydeson/pos`  | **870 passed, 0 failed, 0 skipped** (25 files) | 869 before this report; 1 added here            |
| `npm run build --workspace @rydeson/pos` | success                                        | 23 page routes, 19 endpoints, standalone output |
| `E2E_PORT=4421 npx playwright test`      | **32 passed, 0 failed** (7 files)              | 28 before this report; 4 added here             |

Build note: two builds failed with `EPERM … better-sqlite3/prebuilds/win32-x64.node` because
another agent's server was running from the same `.next/standalone` output. It is not a defect
in the application; on Windows every server must be stopped before a build.

## Traceability

Methods: **HTTP** = scripted requests against the running production build; **Browser** =
scripted Chrome with the screenshots looked at; **E2E** = the Playwright suite; **Vitest** = the
existing or added unit and integration tests. Rows marked "existing" rely on a suite that was
already there and was re-run, not on a claim in the code.

### Business requirements and flows

| ID                   | Requirement                                              | Verification                                                                                                                                                                                                                                             | Level              | Result       | Evidence                                                                                                          |
| -------------------- | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| BR-1                 | Sign-in to receipt without outside instructions          | Walked as staff at 1024 px with the keyboard alone, from the sign-in page to the receipt; the sign-in page lists every account with its credentials and one button each. The 360 px layout was read from the screenshots and is covered by the E2E sweep | Browser            | Pass         | Receipt `DAG-261129-0039` reached with F2 → Tab → Enter → F9 → Tab → Enter → F9                                   |
| BR-2                 | Every figure reproducible by hand                        | Dashboard and report figures added up by hand from the per-branch rows and from the PRD's worked examples (FR-11 to FR-14, FR-30, FR-31, FR-58)                                                                                                          | HTTP, Browser      | Pass         | 680.800 + 596.126 + 565.250 + 0 = 1.842.176; 1.842.176 ÷ 38 = 48.478; margin 62,6%                                |
| BR-3                 | No harm to another visitor, nothing persists             | Caps and buckets (FR-34), reset to seed (FR-33), protected seeded rows (FR-38, FR-40). Effect on other projects on the shared server not measured                                                                                                        | HTTP, Vitest       | Not verified | Container and preview server are phase 7                                                                          |
| BR-4                 | Every page and receipt says the data is simulated        | Swept every page as both roles in both languages and searched the HTML for the marker: 32 of 32 carry it, including the two system pages; the receipt carries the simulation line                                                                        | Browser            | Pass         | "Demo — data simulasi · Reset berikutnya 10.00 WIB"; receipt "Data simulasi — bukan bukti pembayaran yang sah"    |
| BR-5                 | No staff session reaches cost, margin or another branch  | The two whole-application suites (NFR-12, NFR-13) plus live HTTP: another branch's catalogue, sale and body-named branch all answer 404; owner pages rewrite to not-permitted                                                                            | Vitest, HTTP       | Pass         | `GET /api/v1/catalog?branchId=<BBT>` as Dago staff → 404 `not_found`; `/dasbor` as staff → the not-permitted page |
| BR-6                 | No real person's photograph, phone number or name stored | No upload endpoint, no image column, no personal field in any slice 1 shape; attendance is slice 4                                                                                                                                                       | HTTP, source       | Pass         | Only `displayName` of fictional demo accounts exists                                                              |
| Flow 1               | Staff completes a sale, steps 1–8                        | Walked in the browser with the keyboard only and over HTTP; the E2E journey covers it durably                                                                                                                                                            | Browser, E2E       | Pass         | Search → tile → payment panel → quick amount → receipt → new sale                                                 |
| Flow 1 failure paths | 2a, 2b, 4a, 6a, 7a, 7b, 7c, 7e, 7g                       | Out-of-stock tile, quantity above branch stock, discount above subtotal, cash below total, insufficient stock at confirmation, replay, cart outdated, account moved, limits                                                                              | HTTP, Browser, E2E | Pass         | Each refusal names its reason; 20 simultaneous sales for one unit → 1 × 201, 19 × 409, stock 0                    |
| Flow 4               | Owner corrects a transaction                             | Void with each refusal: staff 403, no reason 422, free text 422, second attempt 409; the ledger shows the return movement with the sale number                                                                                                           | HTTP, E2E          | Pass         | `+2 → 16` against `−2 → 14` on the RTI-001 card at Cabang Buah Batu                                               |
| Flow 6               | Owner reads the business                                 | Dashboard, report presets, ranges, branch selection, and every refusal of 2a and 2b                                                                                                                                                                      | Browser            | Pass         | "Rentang paling panjang 60 hari."; "Data tersedia dari 30 Sep 2026 sampai 29 Nov 2026."                           |

Flows 2, 3, 5, 7 and 8 are slices 2–5 and are not built; their menus are shown disabled.

### Functional requirements in slice 1

| ID     | Requirement (short)                                              | Verification                                                                                                                                                                                                   | Level           | Result         | Evidence                                                                                          |
| ------ | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | -------------- | ------------------------------------------------------------------------------------------------- |
| FR-1   | One owner, one staff per branch, credentials shown               | Signed in as the four usable accounts and attempted the fifth; the deactivated one is refused with the same body as a wrong password and an unknown name; the sign-in page lists all five with their passwords | HTTP, Browser   | Pass           | Three identical `401 invalid_credentials` bodies                                                  |
| FR-2   | Role and branch enforced on the server everywhere                | `isolation.test.ts` drives every registered route twice (staff vs branch B record, staff vs owner-only route); re-driven live for the nine owner pages and four owner-only endpoints                           | Vitest, HTTP    | Pass           | Owner pages as staff: middleware rewrite to `/tidak-diizinkan`, no figure in the body             |
| FR-3   | Session ends at 4 h idle, 24 h absolute, or sign-out             | `session-inactivity.test.ts` (existing); sign-out live; a deactivated account's session refused at its next request                                                                                            | Vitest, HTTP    | Pass           | `401 session_invalid` on the next API call, redirect on the next page                             |
| FR-4   | Kasir lists active products, filter and search                   | Catalogue compared with the database; a deactivated product leaves the board and stays in the report; search "nasi" narrows to one tile                                                                        | HTTP, Browser   | Pass           | KOP-007 deactivated → 0 occurrences on `/kasir`, still in `/laporan`                              |
| FR-5   | 1–50 lines, quantity 1–99, no round trip                         | Quantity 0 → `too_small`, 100 → `too_big`, 51 lines → `items: too_big`, no items → `too_small`, the same product twice → `duplicate`; no request while the order changes                                       | HTTP, Browser   | Pass           | Field keys `items.0.quantity`, `items`                                                            |
| FR-6   | No quantity above the branch stock; sold out not addable         | 4 of 3 → `409 insufficient_stock` naming the remainder; exactly 3 of 3 succeeds; a 0-stock tracked product cannot be sold                                                                                      | HTTP            | Pass           | "Stok tidak cukup: Kopi Bubuk Robusta 200 g (tersisa 3)."                                         |
| FR-7   | One discount, 1–100% or 1…subtotal, never with a promo           | 101% → `too_big`; subtotal + 1 → `discount_amount_out_of_range`; a `promoId` property → `unknown_field`                                                                                                        | HTTP            | Pass           | Promos are slice 5, so a claim can only be refused                                                |
| FR-8   | Exactly one payment, cash or QRIS (simulasi)                     | A QRIS sale completes with no payment field and no scannable code on the panel; the panel carries the word "simulasi"                                                                                          | HTTP, Browser   | Pass           | `"payment":{"method":"qris_sim"}` → 201                                                           |
| FR-9   | Cash range and change; QRIS pays the total                       | Below total → `cash_below_total`; Rp 100.000.001 → `too_big`; exactly Rp 100.000.000 accepted; the PRD example gives change Rp 49.994                                                                          | HTTP            | Pass           | Received 100.000 − total 50.006 = 49.994; change 99.983.000 at the ceiling                        |
| FR-10  | Completion is atomic                                             | A sale whose line exceeds stock stores nothing: no sale, no line, no movement; proven again by the 20-way concurrency run                                                                                      | HTTP, Vitest    | Pass           | 19 refusals left the balance at exactly 0                                                         |
| FR-11  | Line total and subtotal                                          | The PRD's worked example and every seeded sale in the existing suite                                                                                                                                           | HTTP, Vitest    | Pass           | 2 × 18.000 + 1 × 17.000 = 53.000                                                                  |
| FR-12  | Discount amount and rounding                                     | 15% of 53.000 = 7.950 on the stored sale                                                                                                                                                                       | HTTP            | Pass           | `"discount":{"type":"percent","value":15,"amount":7950}`                                          |
| FR-13  | Tax on top, per branch, rate in force                            | Cabang Buah Batu at 11%: 11% of 45.050 = 4.955,5 → 4.956. Tax switched on for Cabang Dago live and the next sale carried it                                                                                    | HTTP            | Pass           | `"taxAmount":4956`; Dago 17.000 → tax 1.870, total 18.870                                         |
| FR-14  | Total, with no further rounding                                  | The PRD's worked example end to end                                                                                                                                                                            | HTTP            | Pass           | `"totalAmount":50006`                                                                             |
| FR-15  | The server recomputes and refuses a stale order                  | A wrong unit price and a wrong expected total each answer `409 cart_outdated` naming what changed                                                                                                              | HTTP, E2E       | Pass           | "harga Kopi Susu Panas sekarang Rp 17.000"                                                        |
| FR-16  | Stock reduced at the branch at completion, never below 0         | The ledger of RTI-001 at Buah Batu: `−2 → 14` at completion only; 20 simultaneous sales for the last unit → exactly one succeeds                                                                               | HTTP, Browser   | Pass           | Balance 0 after; 19 × `insufficient_stock`                                                        |
| FR-17  | Idempotency key returns the stored sale                          | The same `id` posted twice returns the same sale with `200` and creates nothing                                                                                                                                | HTTP            | Pass           | Both bodies identical, `BBT-261129-0013`                                                          |
| FR-18  | Number, instant, business date, branch, account, snapshots       | The number is `CODE-YYMMDD-NNNN` per branch; the reset raises the counter (existing suite); no endpoint edits or deletes a completed sale                                                                      | HTTP, Vitest    | Pass           | `BBT-261129-0013`, `DAG-261129-0015`; "raises the transaction-number counter and never lowers it" |
| FR-19  | Receipt contents and printing                                    | Every listed field read off a voided, discounted, taxed receipt; print media shows the receipt alone, 80 mm wide, in `rgb(0, 0, 0)`                                                                            | Browser         | Pass           | "DIBATALKAN — Salah barang, 29 Nov 2026, 08.43 WIB, oleh Pemilik"                                 |
| FR-20  | WIB business date and times                                      | The browser ran in `America/New_York` throughout; every date and time shown is WIB                                                                                                                             | Browser, E2E    | Pass           | Receipt "29 Nov 2026, 09.03 WIB" for a sale completed at 02.03 UTC                                |
| FR-21  | Product fields and their ranges                                  | Duplicate SKU, price 10.000.001, 61-character name, `<script>` in a name, tracked without a threshold → 422 each; HPP above price accepted and stored                                                          | HTTP            | Pass           | Field keys `sku: sku_taken`, `priceAmount: too_big`, `name: invalid_characters`                   |
| FR-22  | Categories: create, rename, delete only when empty               | Duplicate name → `name_taken`; one character → `too_small`; deleting a category with products → `409 category_not_empty`                                                                                       | HTTP            | Pass           |                                                                                                   |
| FR-23  | Allowed characters in free text                                  | An emoji and `<script>` are refused on products and categories; stored text is rendered as plain text                                                                                                          | HTTP            | Pass           | `name: invalid_characters`                                                                        |
| FR-24ᵖ | Product stock is a ledger per branch and item                    | The stock card shows every movement with type, reference, signed quantity and running balance; movements cannot be edited (existing constraint suite)                                                          | Browser, Vitest | Pass           | "Penjualan No. BBT-261129-0013 −2 → 14", "Pembatalan +2 → 16"                                     |
| FR-25ᵖ | Stock-in and adjustment, with their limits                       | Quantity 10.000 → `too_big`; an untracked product → `not_tracked`; an adjustment with no reason → `invalid_value`; below 0 → `409` stating the balance                                                         | HTTP            | Pass           | "Stok … saat ini 0. Penyesuaian ini akan membuat stok kurang dari 0."                             |
| FR-26ᵖ | Balances lowest first, branch named; staff see only their own    | The monitor lists 0-stock first, then ascending, each row naming its branch; staff have no stock page (403 → the not-permitted page)                                                                           | Browser, HTTP   | Pass           | DAG: 0, 0, 8, 11, 13 … with "Habis"/"Menipis"/"Cukup"                                             |
| FR-27  | History: list, filters, number search, paging                    | Branch scope (`?cabang=`), status and exact number all filter; staff see only their own branch; 50 per page                                                                                                    | HTTP, Browser   | Pass           | `?cabang=<DAG>` → only DAG numbers; `?status=void` changes the set                                |
| FR-28  | Only the owner voids, with a reason from the list                | Staff 403; no reason and free text 422; the void records account, instant and reason and returns the stock                                                                                                     | HTTP, E2E       | Pass           | `403 forbidden` for staff, `200` for the owner                                                    |
| FR-29  | A void stays visible, leaves every figure, is counted separately | Net sales fell by exactly the voided total and the count by one; the report states "Dibatalkan 1 penjualan · Rp 50.006"; **the dashboard did not, and now does** (D-1)                                         | Browser         | Pass after fix | 1.842.176 → 1.792.170; 38 → 37                                                                    |
| FR-30  | Report contents for 1–60 dates and any branches                  | Every listed figure present and reconciled; 61 dates refused; a branch with no sales appears with zeros                                                                                                        | Browser         | Pass           | gross 1.765.000 − 26.950 + 54.120 = net 1.792.170; CHP row all zeros with "Nonaktif"              |
| FR-31  | Dashboard, all branches and per branch                           | Every figure checked by hand; the waiting list shows four items with their counts, zero items kept in place                                                                                                    | Browser         | Pass           | "Stok di bawah batas (8)" links to `/monitor-stok`; the other three are slices 2–4 and read `(0)` |
| FR-32  | Demo marker and next reset time on every page                    | Present on all 96 page views of the sweep and on the sign-in page, in both languages                                                                                                                           | Browser         | Pass           | "Demo — data simulasi · Reset berikutnya 10.00 WIB"                                               |
| FR-33  | Hourly reset to the seed                                         | The boot reset ran twice during this pass and the existing reset suite covers the hourly one; the "resetting" message still cannot be observed (architecture open issue 2)                                     | Vitest, HTTP    | Pass           | `reset_succeeded … rowsWritten 46322, durationMs 999`                                             |
| FR-34  | Rate limits and caps                                             | The 21st sale in a minute and the 11th sign-in both answer `429` with `Retry-After`; the categories cap was filled through the running build, the other five by the API suite                                  | HTTP, Vitest    | Pass           | "Coba lagi dalam 53 detik"; 7 seeded + 23 created, the 24th → `categories_cap_reached`            |
| FR-35  | No message, no external call, no upload                          | Lint forbids `fetch`, `node:http`, `undici` and friends in server code; the CSP allows `connect-src 'self'` only; no multipart endpoint exists                                                                 | Source, Browser | Pass           | Egress was not monitored at the socket (slice 6)                                                  |
| FR-36  | Tax on or off and its rate, per branch                           | `PATCH /api/v1/branches/{id}` switched Cabang Dago to 11% and the next sale carried it; stored sales did not move                                                                                              | HTTP            | Pass           | Rate 26 → `too_big`                                                                               |
| FR-37  | The order is kept on the device                                  | Added a line, reloaded, dropped the session, signed in again — the slip still held the line; sign-out cleared it; **now discarded when the account is no longer valid** (D-2)                                  | Browser, E2E    | Pass after fix | `takar-pos.cart.v1` present after the reload and the new sign-in, absent after sign-out           |
| FR-38  | Branch create, rename, deactivate, delete rules                  | Duplicate code and name, `CENTRAL`, tax rate 26 all refused; a seeded branch cannot be deactivated or deleted; an empty new branch deletes; the code cannot be changed                                         | HTTP            | Pass           | `409 branch_protected`, `204` for the empty branch                                                |
| FR-39  | Every record carries exactly one immutable branch                | A staff sale naming another branch answers 404 and is stored against the session's branch; a moved account's earlier records keep their branch                                                                 | HTTP            | Pass           | `DAG-261129-0037` stayed at Cabang Dago after the account moved to Buah Batu                      |
| FR-40  | Staff accounts: create, move, deactivate                         | All three walked live, including the refusals: duplicate sign-in name, a `role` property, staff creating an account, deactivating a seeded account                                                             | HTTP            | Pass           | After the move the next catalogue request answered `"code":"BBT"`                                 |
| FR-41  | No cost and no other branch in a staff response                  | `cost-tokens.test.ts` walks every staff-reachable route in both languages; live checks of the catalogue, history and sale detail                                                                               | Vitest, HTTP    | Pass           | Another branch's record answers `not_found`, never `forbidden`                                    |
| FR-42  | HPP snapshotted; a change never moves a stored figure            | HPP of KOP-007 changed from 7.000 to 1 and the day's report did not move                                                                                                                                       | HTTP, Browser   | Pass           | HPP Rp 485.000 and profit Rp 772.800 identical before and after                                   |
| FR-58  | Cost of goods, gross profit, margin                              | The PRD's example is covered by the existing unit test; the live report reconciles                                                                                                                             | Vitest, Browser | Pass           | 1.792.170 − 667.600 = 1.124.570; 62,7%                                                            |
| FR-63  | Pengaturan holds the business values; tax is per branch          | The settings endpoint accepts `businessName` and `lowStockDefault` and refuses `taxEnabled` as an unknown field; the integration list is read-only and labelled                                                | HTTP, Browser   | Pass           | The "Pesan (simulasi)" sub-view is slice 6 (UI plan §21.2)                                        |

### Non-functional requirements in slice 1

| ID      | Requirement                                      | Verification                                                                                                                                             | Level         | Result | Evidence                                                                              |
| ------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------- | ------ | ------------------------------------------------------------------------------------- |
| NFR-2   | Sale < 500 ms p95; report and dashboard < 2 s    | 60 timed sales and 15 timed renders each, after a warm-up, on the production build with the full seed                                                    | HTTP          | Pass   | Sale p95 **24 ms**; dashboard p95 40 ms; report 30 days 84 ms, 60 days 160 ms         |
| NFR-3   | Under 1 GB; a reset under 60 s                   | Two real boot resets of the full seed, read from the server's own log line                                                                               | HTTP          | Pass   | 46.322 rows in **999 ms** (first boot on an empty file 3.812 ms), resident **121 MB** |
| NFR-4   | No sale stored twice or partially; balances hold | 20 simultaneous sales for one unit; replayed keys; the existing concurrency and invariant suites                                                         | HTTP, Vitest  | Pass   | 1 × 201, 19 × 409, balance 0, no orphan movement                                      |
| NFR-6   | Server-side authorisation, CSRF, headers         | Every response carries the headers; a nonce CSP with `strict-dynamic`; `frame-ancestors 'none'`; non-GET without `Origin` refused (existing suite)       | HTTP, Vitest  | Pass   | `content-security-policy: default-src 'self'; … frame-ancestors 'none'`               |
| NFR-7   | No personal data, no third-party script          | No analytics or third-party origin in any response; `connect-src 'self'`; client addresses appear only in the limiter                                    | HTTP, Browser | Pass   | 0 cross-origin requests in the screenshot sweep                                       |
| NFR-8   | Not indexed; nothing survives a reset            | `X-Robots-Tag: noindex, nofollow` on every response; the reset suite restores the seed                                                                   | HTTP, Vitest  | Pass   |                                                                                       |
| NFR-12  | Access isolation tested on every route           | `isolation.test.ts`: 60 cases over the registry, and the registry is itself checked against `src/app`                                                    | Vitest        | Pass   | A route missing from the registry fails `lib.test.ts`                                 |
| NFR-13  | Cost confidentiality tested on every route       | `cost-tokens.test.ts`: every staff-reachable page query and endpoint in both languages, for property names, labels and tell-tale HPP values              | Vitest        | Pass   | 29 cases                                                                              |
| NFR-14  | One activity entry per state-changing request    | `activity.test.ts` drives every write endpoint in the registry and asserts one row with the right actor, role, branch and record, and none for a refusal | Vitest        | Pass   | 21 cases; the table is append-only in the database                                    |
| NFR-16ᵖ | No outbound call (lint rule in slice 1)          | The ESLint rule set forbids the HTTP modules and `fetch` in `src/features`, `src/lib` and `src/db`                                                       | Source        | Pass   | Egress measurement is slice 6                                                         |
| NFR-18  | "simulasi" beside every simulated control        | The QRIS panel, the sign-in page and the settings integration list each carry the word in both languages                                                 | Browser       | Pass   | "QRIS (simulasi)", "Tandai lunas (simulasi)"                                          |

### Non-functional due in slice 7, measured early

| ID     | Requirement                                | Verification                                                                                                                                | Level           | Result           | Evidence                                                                                                                                                               |
| ------ | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1  | LCP < 2,5 s, CLS < 0,1, INP < 200 ms       | Median of 3 runs per page on a 412 px mobile profile, 4× CPU throttling and ~1,6 Mbps/150 ms network, on the production build               | Browser         | Pass (lab)       | `/masuk` 860 ms, `/kasir` 788 ms, `/dasbor` 804 ms; CLS 0,000 on all three. INP not re-measured in this pass                                                           |
| NFR-5  | WCAG 2.2 AA, keyboard, 48 px targets       | Keyboard-only sale; focus order; focus ring on every stop; contrast measured; targets measured at 360 px; reduced motion; 200% zoom         | Browser         | Pass after fixes | The wordmark was 41 px wide in both shells and the placeholder 3,98:1 (D-3, D-4), both fixed; no other control in either bar, on Kasir or on Dasbor is under its floor |
| NFR-9  | Two languages from one catalogue           | Both catalogues compared key by key (804 each, no gap); every screen swept in English; names and amounts stay Indonesian                    | Source, Browser | Pass             | "Cabang Buah Batu" and "Rp 18.000" unchanged in English                                                                                                                |
| NFR-10 | 360–1440 px, no page scroll of the total   | Every screen at 360/768/1024/1440 in both languages, with the sideways-scroll assertion; the Kasir pay block stays in view                  | E2E, Browser    | Pass             | 0 screens scroll sideways; Chrome only                                                                                                                                 |
| NFR-11 | The receipt prints legibly, black on white | Print media emulated on a receipt: only the receipt is visible, 80 mm wide, every text colour `rgb(0, 0, 0)`; PDFs produced at A4 and 80 mm | Browser         | Pass (no paper)  | Nothing was printed on paper                                                                                                                                           |

## Exploratory pass

| Area tried                                            | Role  | Finding                                                                                            |
| ----------------------------------------------------- | ----- | -------------------------------------------------------------------------------------------------- |
| Edge input on every create endpoint                   | Owner | No issue: every boundary answers `422` with a field key                                            |
| `<script>`, emoji, 61 characters in names             | Owner | No issue: refused with `invalid_characters` / `too_big`                                            |
| Branch id of another branch in a sale body            | Staff | No issue: `404`, and the sale is recorded against the session's branch                             |
| Replaying a sale and a stock entry                    | Staff | No issue: the stored record comes back with `200`                                                  |
| 20 parallel sales for the last unit                   | Staff | No issue: one succeeds                                                                             |
| 22 sales and 12 sign-ins in a minute                  | Staff | No issue: `429` with the seconds to wait                                                           |
| Deactivating an account with an order open            | Both  | **D-2**: the wrong notice and the order survived into the next session                             |
| `?page=9999` on the transaction ledger                | Owner | **Open 6**: "Menampilkan 499901–13438 dari 13438 · Halaman 9999 dari 269"                          |
| A product at exactly its low-stock threshold on Kasir | Staff | **Open 1**: the tile says "Stok 6" where the owner's monitor says "Menipis"                        |
| An invalid date in the report URL                     | Owner | No issue: "Tanggal tidak valid." in the page's error state, HTTP 200, no 500                       |
| A range of 61 dates, a future range, end before start | Owner | No issue: each states what is available or what is wrong                                           |
| Keyboard-only sale, reduced motion, 200% zoom         | Staff | No issue: completes; 640 × 360 has no sideways scroll; the reduced-motion rule is in `globals.css` |
| Two browsers signed in to the same account            | Staff | No issue: one signs out, the other keeps working (FR-3)                                            |
| Sideways-scrolling rows at 360 px                     | Owner | No issue: the filter and branch rows scroll by design; the two named table regions are focusable   |
| Filling the categories cap through the build          | Owner | No issue: the 24th create answers `429` naming the limit and the reset time                        |

## Frontend quality review — 2026-11-29

Method: the production build started from `scripts/start.mjs` on `http://localhost:4421`, driven
by headless Chrome (Playwright). Twelve screens opened at 360, 768, 1024 and 1440 px in both
languages — 96 views, each screenshotted, each asserted for console errors, CSP refusals, HTTP
status and sideways scroll, and twelve of them examined by eye so that every screen was seen at
least once at 360 or 1440 px, plus the receipt, the payment panel and the voided dashboard. Measurements taken in the page: bounding boxes of every control in both app
bars, computed contrast of every text and background pair in use on Kasir, Dasbor and Laporan,
`::placeholder` contrast through a canvas normalisation, 200% zoom as 640 × 360, reduced motion,
print media, the heading outline and the landmark list.

Coverage: `/masuk`, `/kasir` (empty, with an order, payment, receipt), `/riwayat`, `/dasbor`
(with and without a voided sale), `/laporan` (one day, 7 days, 60 days, invalid range, range
outside the history), `/transaksi` (list, filtered, number search, out-of-range page), `/produk`,
`/produk/baru`, `/monitor-stok`, `/monitor-stok/{branch}/{product}`, `/kelola-cabang`,
`/kelola-staff`, `/pengaturan`, `/tidak-diizinkan`, `/tidak-ditemukan`.
Not checked: the Kasir discount and QRIS panels at 360 px; `/produk/{id}`, `/kelola-cabang/{id}`
and `/kelola-staff/{id}` as rendered forms, whose validation was driven over HTTP instead; every
screen of slices 2 to 7, which do not exist.

### Visual direction, clause by clause

| Clause from UI plan §5                                                                                              | Held?          | Where                                                                        |
| ------------------------------------------------------------------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------- |
| Counter room on warm paper, the shop naming itself in a roast-brown band                                            | Held           | `/masuk`, `/kasir`, `/riwayat` at all four widths                            |
| The menu as a ruled contact sheet of photographs, no gap, no radius, no shadow                                      | Held           | The Kasir board; 32 photographs and 4 drawn placeholder tiles                |
| The navy block at the foot holding the one amount to say out loud                                                   | Held           | Kasir at 360 (fixed bar) and at 1024 (bottom right); one per screen          |
| Office room white, ruled and dense: the index of sixteen, a figure band, tables where things compare                | Held           | `/dasbor`, `/laporan`, `/produk`, `/pengaturan`                              |
| One colour per job: cyan only inside the navy, blue for what can be acted on, purple simulated, brown only the band | Held           | The step button is the only cyan; no brown button or link was found          |
| No shadow, card, gradient, icon set, hero image, or modal on the sale path                                          | Held           | Void and payment are inline; the only confirmation is `InlineConfirm`        |
| 48 px in the counter room, 44 px in the office room                                                                 | Held after D-3 | The wordmark was 41 px wide in both bars; every other control already met it |
| Photographs only where a product is identified                                                                      | Held           | Kasir tiles and the Master Produk thumbnails, nowhere else                   |

### Does it look generated

No lorem ipsum, no placeholder copy, no "TODO", no default framework text. No invented client,
metric, testimonial or contact detail; the only claims are about the fictional shop and each is
labelled. No decorative icon, no stats row, no banner. Spacing follows the 4 px scale. With the
logo and the copy removed the screens would still be recognisable as this product, because the
contact sheet, the navy block and the ruled index are unusual. One observation, not a defect: the
index rail reads as a plain table of contents, which is the plan's intent, but it makes the
unavailable menus hard to tell from the available ones (open item 3).

### Accessibility findings

| #   | Severity | Screen (width, state, language)        | Issue                                                                                                                                                | Evidence                                                   | Fix                                                                           | Status             |
| --- | -------- | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------ |
| 1   | Minor    | Kasir and every office page (360, any) | The wordmark link was 41 × 56 px, under the 48 px counter and 44 px office floor                                                                     | Bounding box of every control in both bars at 360 px       | `min-w-12` / `min-w-11` on the wordmark (D-3)                                 | Fixed, re-checked  |
| 2   | Minor    | Kasir (any width, empty search)        | The search placeholder, the field's only visible name, measured 3,98:1 on white                                                                      | `::placeholder` composited over the field through a canvas | `::placeholder` uses `ink-muted`, 7,35:1 (D-4)                                | Fixed, re-checked  |
| 3   | Note     | Office pages (1440, id and en)         | The rail's six group labels are `h2` elements before the page's `h1`, and they appear twice (rail and sheet), so the outline opens with twelve `h2`s | Heading outline read off `/dasbor`                         | None: the plan asks for labelled groups, which element is the designer's call | Open — open item 3 |
| 4   | Note     | Office pages                           | Two `nav` landmarks share the name "Navigasi utama" (the rail and the mobile sheet)                                                                  | Landmark list of `/dasbor`                                 | None yet                                                                      | Open — open item 3 |

Keyboard: the whole sale was completed with F2, Tab, Enter and F9 only; the skip link is the
first stop; the focus order follows the reading order; the board is a single tab stop with arrow
keys inside; every stop showed a 2 px `rgb(65, 100, 173)` outline; nothing is operable by hover
alone. Live regions announced the order change and the payment state. Contrast: every text pair
in use on Kasir, Dasbor and Laporan is above its floor (the step button 6,41:1, "Habis" 6,92:1,
the demo marker 7,48:1). Zoom: 1280 × 720 at 200% (640 × 360 CSS px) has no sideways scroll and
no overlap. Reduced motion: `globals.css` sets every duration to 0,01 ms under
`prefers-reduced-motion: reduce`. Console and network: no error, no CSP refusal, no failed
request and no missing asset across all 96 views.

Summary: Critical 0 · Major 0 · Minor 2 fixed, 0 open · Note 2 open, carried into open item 3.

## Performance

Build tested: the production build after the fixes in this report, on localhost.
Data volume: the full seed (46.322 rows, 4 branches, 36 products, about 13.600 sales over 61
business dates) plus roughly 150 sales made during this pass.
Tools: Playwright with CDP throttling (4× CPU, 1,6 Mbps, 150 ms round trip) on a 412 × 915 mobile
profile, median of 3 runs; request timing over 60 sales and 15 renders per page after a warm-up;
the server's own `reset_succeeded` log line.
Budget: NFR-1 (LCP < 2,5 s, CLS < 0,1, INP < 200 ms), NFR-2 (sale < 500 ms p95, report and
dashboard < 2 s, search < 100 ms), NFR-3 (reset < 60 s, under 1 GB).

| Page or endpoint              | Metric                | Budget   | Measured                                 | Met |
| ----------------------------- | --------------------- | -------- | ---------------------------------------- | --- |
| `POST /api/v1/sales`, 3 lines | median / p95 / max    | < 500 ms | 12 / **24** / 42 ms                      | Yes |
| `/dasbor`, all branches       | median / p95          | < 2 s    | 29 / 40 ms                               | Yes |
| `/laporan`, 30 days           | median / p95          | < 2 s    | 78 / 84 ms                               | Yes |
| `/laporan`, 60 days           | median / p95          | < 2 s    | 141 / 160 ms                             | Yes |
| `/transaksi`, page 1 of 73    | median / p95          | —        | 32 / 42 ms                               | —   |
| `GET /api/v1/catalog`         | median / p95          | < 100 ms | 16 / 23 ms                               | Yes |
| `/masuk`                      | LCP, median of 3      | < 2,5 s  | 860 ms, the intro paragraph              | Yes |
| `/kasir`                      | LCP, median of 3      | < 2,5 s  | 788 ms, the `h1`                         | Yes |
| `/dasbor`                     | LCP, median of 3      | < 2,5 s  | 804 ms                                   | Yes |
| All three                     | CLS                   | < 0,1    | 0,000                                    | Yes |
| `/kasir`                      | transfer, mobile      | —        | 370 KB                                   | —   |
| Boot reset of the full seed   | duration              | < 60 s   | 999 ms steady, 3.812 ms on an empty file | Yes |
| Server process                | resident at the reset | < 1 GB   | 121 MB                                   | Yes |

Changes made: none. Nothing was over budget, so nothing was optimised and nothing was reverted.

Remaining gaps: none measured here. Not measured: INP in the field (revision 1's lab figure was
176 ms worst case and the interaction paths have not changed), and anything on the preview
server, in the container, over a real mobile network or under 20 concurrent visitors.

## Security

Not re-done here: security-reviewer owns it and runs alongside. Observed in passing and worth
recording: every response carries `X-Content-Type-Options`, `Referrer-Policy`,
`X-Frame-Options: DENY`, `Permissions-Policy`, `X-Robots-Tag: noindex, nofollow`,
`Strict-Transport-Security`, `Cache-Control: no-store` and a nonce content security policy with
`strict-dynamic`, `object-src 'none'`, `base-uri 'self'`, `form-action 'self'` and
`frame-ancestors 'none'`. The policy was seen doing its job: an injected `<style>` element was
refused during a test. The two accepted risks of revision 1 (L-2 and L-4) are unchanged and
still open.

### security-reviewer's findings on revision 2, and what was done

Reviewed 2026-11-29 against a local production build: 19 endpoints, 23 pages, the `src/lib`
authorisation core, and the container and environment configuration. **No critical and no high
finding.** Branch isolation held under every probe, including cookies forged with the running
server's own sealing secret: a seal claiming `role: "owner"` was refused because `loadActor`
compares the stored role to the seal's, and an injected `branchId` was ignored. No cost property
name and no cost value reached a staff session in either language. Revision 1's M-1, M-2, M-3,
L-1, L-3 and L-5 were re-tested and all remain closed; L-6 was read, not exercised.

| ID  | Severity      | Finding                                                                                                                                                                    | Outcome                                                                                                                                                                                                                                                                                             |
| --- | ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| S-1 | Medium        | Any visitor could rename a seeded account or branch, and that text was shown on `/masuk` to visitors who had not signed in, until the next reset                           | **Fixed.** `features/auth/queries.ts` publishes the seeded constants, joined to the stored active flag only. Test: `features/auth/sign-in-page.test.ts`, confirmed failing before the fix                                                                                                           |
| S-2 | Low           | The shared message catalogue puts the owner-only cost **labels** in a script every staff page loads, contradicting NFR-13 as written                                       | **Wording corrected, not the code.** NFR-13 now states that it covers cost figures, fields and records, and names the catalogue exception. No figure or record is exposed; splitting the catalogue by role is recorded as the fix if the wording is ever judged sensitive                           |
| S-3 | Low           | Staff hold `sales.list`/`sales.view`, so `/transaksi` rendered for them in the owner's shell, with the sixteen-menu index and a "Batalkan" control the server would refuse | **Fixed.** Both transaction pages send staff to `/riwayat`, mirroring the redirect that page already made for the owner. The redirect runs before the sale is loaded, so it reveals nothing about a record at another branch. Test: `e2e/access.spec.ts`                                            |
| S-4 | Low           | Sign-out clears the cookie but cannot revoke the seal; a copied cookie keeps working until it expires                                                                      | **Documented, by design.** ADR 0005 makes sessions stateless. `apps/pos/docs/api.md`'s session row now says so. Revoking would require superseding that ADR, not patching it                                                                                                                        |
| S-5 | Low           | Page requests were never logged, so a session sweeping every owner address left no trace                                                                                   | **Fixed.** `requirePageSession` logs the permission, the decision and the role on every page request. The permission names the page group without carrying a record id                                                                                                                              |
| S-6 | Low           | The development session secret was a constant published in this repository, rejected only when `NODE_ENV` is `production`                                                  | **Fixed.** The development fallback is now generated per process. Sessions no longer survive a restart of the development server, which is correct. The production guard still refuses the previously published constant, in case it was copied into an environment file                            |
| S-7 | Informational | No CSP on `/api/v1/*`, static assets or RSC prefetch responses                                                                                                             | **Accepted.** Those responses are JSON, JS or `text/x-component` with `nosniff` and no HTML document for a policy to govern; the reviewer confirmed the prefetch payload carries route tree only and that `requirePageSession` still decides. The other baseline headers are present on all of them |
| S-8 | Informational | Pages answered "session ended" where the contract promises "session no longer valid"                                                                                       | **Already fixed** by defect D-2 in this same pass, found independently from the order-restoration side                                                                                                                                                                                              |

One finding was raised that is not a defect but affects release safety: `next build` into a dirty
or concurrently used `.next` can produce a standalone output that answers **500 on `/masuk`**, with
no build error — nobody can sign in. The release procedure must delete `.next` first.

## Defects found and fixed

| ID  | Severity | Description                                                                                                                                                                                                                                  | Reproduction                                                                                     | Regression test                                                                                             | Status                     |
| --- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- | -------------------------- |
| D-1 | Minor    | The dashboard never stated today's voided sales, for the business or per branch, so its figures could not be reconciled against the transaction list (UI plan §13.9 items 3 and 5, FR-29). The two catalogue strings existed and were unused | Void a sale of today, open `/dasbor`: no "Tidak termasuk …" line, no "Dibatalkan" column         | `reports.test.ts` → "counts today's voided sales for the whole business and for the branch they belong to"  | Fixed, re-checked          |
| D-2 | Minor    | An account deactivated or moved mid-order was sent to `/masuk?alasan=sesi-berakhir`, whose notice says the order is still saved. The order stayed in `localStorage` and could be restored at another branch (flow 1 7e, UI plan §12.1)       | Sign in as a created staff account, add a product, deactivate the account as the owner, navigate | `e2e/access.spec.ts` → "an account deactivated mid-order says so, and the order on the device is discarded" | Fixed, re-checked          |
| D-3 | Minor    | The wordmark link was 41 px wide at 360 px, below the 48 px counter and 44 px office floor (NFR-5). UI plan §21.2 states it was 48                                                                                                           | Measure the bounding box of every control in the band at 360 px                                  | `e2e/narrow-layout.spec.ts` → two tests, one per shell                                                      | Fixed, re-checked          |
| D-4 | Minor    | The Kasir search placeholder — the field's only visible name — measured 3,98:1 on white, below WCAG 1.4.3 (NFR-5). It came from the browser default of 50% alpha                                                                             | Compute the contrast of `::placeholder` against the field                                        | `e2e/review.spec.ts` → "the search placeholder meets WCAG 1.4.3 against its field"                          | Fixed (7,35:1), re-checked |
| D-5 | Minor    | `apps/pos/docs/api.md` still listed revision 1's page paths (`/penjualan`, `/stok`) and said the page set was "revision 1's ten paths"; the README listed a limitation that is no longer true                                                | Compare the page-query table with `src/lib/route-policy.ts`                                      | None (documentation)                                                                                        | Fixed                      |

Each fix is listed with its file in [What changed](#what-changed).

## Carried from revision 1

The revision 1 report left six items "to be closed by the rebuild rather than patched", and two
of its open issues were expected to disappear with the new design. Checked one by one:

| Carried item                                        | State after the rebuild                                                                                                                                                                      |
| --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Low-stock wording on the sale screen                | **Not closed.** The three words are built, but keyed to a constant of 5 instead of the product's threshold, because the catalogue carries none. Open item 1; honestly recorded in the README |
| The voided-sales line on the dashboard              | **Not closed by the rebuild; closed here** as D-1, with the per-branch "Dibatalkan" column                                                                                                   |
| The "Kategori" column in the per-product report     | **Closed.** `/laporan` shows "Produk · Kategori · Jumlah terjual · Penjualan kotor"                                                                                                          |
| Loading skeletons                                   | **Partly closed.** Forms show "Menyimpan…" and disable while saving. The navigation feedback and the Kasir board skeleton of UI plan §11.3 are not built. Open item 5                        |
| Touch-target sizes in the app bar                   | **Not closed by the rebuild; closed here** as D-3. The rest of both bars meets its floor                                                                                                     |
| Files over the 200-line convention                  | **Not closed.** Open item 4                                                                                                                                                                  |
| The receipt printing in navy (finding 6)            | **Closed.** `--pos-print-ink: #000000`; measured `rgb(0, 0, 0)` in print media                                                                                                               |
| Sale numbers recurring after a reset (open issue 2) | **Closed.** `CODE-YYMMDD-NNNN` per branch, and the reset raises the counter (ADR 0011)                                                                                                       |

## Open issues and decisions

| #   | Item                                                                                                                                                                                                                                                                                | Severity | Why it is open                                                                | Decision needed from                |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------- | ----------------------------------- |
| 1   | Kasir never shows "Sisa {n}". `GET /api/v1/catalog` carries no `lowStockThreshold`, so `product-tile.tsx` uses a constant of 5. Measured: Air Mineral 600 ml at Cabang Dago, stock 8, threshold 12 — the owner's monitor says "Menipis", the tile says "Stok 8" in the neutral tone | Minor    | The fix adds a field to the catalogue contract                                | backend-engineer, product-architect |
| 2   | Neither transaction ledger has the figure band of UI plan §13.3 and §13.11, and `/transaksi` has no "Dilayani" column (UI plan §21.3 items 1 and 2: `SalesList` needs totals for the filtered set, `SaleSummary` needs `completedBy` and `branchCode`)                              | Minor    | Shape change to a page query, already specified by the frontend engineer      | backend-engineer                    |
| 3   | The index rail's sentence "Menu berikut belum tersedia di slice ini." sits above the whole list, including the five menus that do work, and the only other difference between an available and an unavailable item is `ink-muted` against `ink-subtle` — 1,50:1 apart               | Minor    | The wording and the visual distinction are the designer's                     | ui-ux-designer                      |
| 4   | Six component files are over the 200-line convention — `product-form.tsx` 414, `checkout.tsx` 403, `slip.tsx` 342, `staff-form.tsx` 299, `stock-entry-form.tsx` 269, `branch-form.tsx` 267 — and `use-checkout.ts` is 830 lines                                                     | Minor    | Splitting them is a refactor, not a defect fix                                | frontend-engineer, code-reviewer    |
| 5   | UI plan §11.3's navigation feedback (the activated item reading "memuat…" with `aria-busy`) and the Kasir board skeleton are not built. As built the board never empties, so a skeleton would never show; the navigation gives no feedback at all                                   | Minor    | §11.3 may need rewriting rather than the code                                 | ui-ux-designer                      |
| 6   | `/transaksi?page=9999` (beyond the last page) renders "Menampilkan 499901–13438 dari 13438" and "Halaman 9999 dari 269" with an empty table and no explanation                                                                                                                      | Minor    | Whether to clamp the page or show the filter-empty state is a UI decision     | ui-ux-designer, frontend-engineer   |
| 7   | The stock card's "Oleh" column shows the role ("Staf Cabang", "Pemilik"), not the account that made the movement, although FR-24 stores the account and the API returns `displayName`. With two staff at one branch the ledger cannot say who                                       | Note     | The plan does not say which; it is a content decision                         | ui-ux-designer                      |
| 8   | The transaction-number help text names another branch's code in every session: "Ketik nomor lengkap, misalnya DAG-261126-0042." A Buah Batu staff member is shown a Dago example                                                                                                    | Note     | A catalogue string; using the session's own branch code would need the branch | ui-ux-designer, frontend-engineer   |
| 9   | A validation error for "at least one field" carries the field key `_` (`{"code":"unknown_field","_":"required"}`), which is not a dotted request path as `docs/api.md` promises                                                                                                     | Note     | Changing the key is an API contract decision                                  | backend-engineer                    |
| 10  | The first server started in this pass exited with code 1 after about six minutes, with nothing in the log after the last request and no diagnostic. It did not recur in a second run of over an hour under the same load                                                            | Note     | Not reproduced; worth watching on the preview server                          | devops-engineer                     |
| 11  | Carried from revision 1 and still open: one visitor can use up a shared cap or deactivate products for everyone until the next reset (L-2), and visitor-typed names are visible to other visitors until then (L-4)                                                                  | Note     | Accepted risk of a shared public demo, still unanswered                       | PRD owner                           |

Not verified, and why:

- **BR-3 in full** and anything about the preview server, the container, 20 concurrent visitors
  or other projects on the shared host: phase 7, and not possible here.
- **INP in the field**, Safari, Firefox, Edge, real phones, a screen reader, paper printing.
- **FR-34's larger caps** (2.000 sales, 2.000 stock entries, 200 products): the categories cap
  was filled through the running build; the rest are exercised by the API suite with lowered
  ceilings, because filling them would take thousands of requests.
- **NFR-16's egress measurement**: slice 6 by the architecture's own plan; only the lint rule
  and the CSP were checked.
- **Slices 2–7**: not built on purpose. Their menus are shown disabled, which is the behaviour
  that was checked.

## What changed

Fixes, under `apps/pos/`:

| File                                                | Change                                                                                            |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `src/features/reports/schema.ts`                    | `Dashboard.today` and `BranchTotals` carry `voidedCount` and `voidedAmount` (D-1)                 |
| `src/features/reports/repository.ts`                | `selectTotalsByBranch` counts and sums the voided sales per branch (D-1)                          |
| `src/features/reports/queries.ts`                   | Both figures mapped onto the dashboard (D-1)                                                      |
| `src/features/reports/ui/dashboard-view.tsx`        | The voided line under the figure band, shown only when the count is above 0 (D-1)                 |
| `src/features/reports/ui/branch-today-table.tsx`    | The "Dibatalkan" column, the stacked row below 768 px, and the table inside `TableScroll` (D-1)   |
| `src/lib/page-session.ts`                           | `readPageActor()` and `signInPathFor()` tell "no session" from "account no longer valid" (D-2)    |
| `src/app/(app)/layout.tsx`, `(counter)`, `(office)` | The three layouts redirect with the reason the result carries (D-2)                               |
| `src/app/(public)/masuk/page.tsx`                   | Passes `discardOrder` when the reason is `sesi-tidak-valid` (D-2)                                 |
| `src/features/auth/ui/sign-in-form.tsx`             | Clears the stored order when it is told to (D-2)                                                  |
| `src/components/shop-band.tsx`                      | The wordmark keeps a 48 px box below 768 px (D-3)                                                 |
| `src/components/office-bar.tsx`                     | The same, at the office room's 44 px (D-3)                                                        |
| `src/app/globals.css`                               | `::placeholder` uses `ink-muted` instead of the browser's 50% alpha (D-4)                         |
| `docs/api.md`                                       | The page-query table, the parameter list and two sentences brought to slice 1 (D-5)               |
| `README.md`                                         | The stale "no screen renders those figures yet" limitation replaced with what is actually missing |

Tests added:

| File                                   | Test                                                                                         |
| -------------------------------------- | -------------------------------------------------------------------------------------------- |
| `src/features/reports/reports.test.ts` | "counts today's voided sales for the whole business and for the branch they belong to" (D-1) |
| `e2e/access.spec.ts`                   | "an account deactivated mid-order says so, and the order on the device is discarded" (D-2)   |
| `e2e/narrow-layout.spec.ts`            | "every control of the counter band is a 48 px target" and the office equivalent (D-3)        |
| `e2e/review.spec.ts`                   | "the search placeholder meets WCAG 1.4.3 against its field" (D-4)                            |

No test was weakened, skipped or deleted.

## State for release

`npm run check`, `npm run test` (870 in 25 files), `npm run build` and
`E2E_PORT=4421 npx playwright test` (32 in 7 files) all pass on the working tree as it stands,
and the last run of each was on the final build. The application was exercised as all four usable
demo accounts and as a staff account created during the pass. Deployment, the container and the
preview server are phase 7 and were not touched.

Also changed outside `apps/pos/`: `docs/products/pos/STATUS.md` phase 6 row and its
"carried into revision 2" paragraph, so the status file does not still say this report is
revision 1's.
