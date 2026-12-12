# Takar POS — architecture

> **Revision 2, 2026-11-26.** Replaces revision 1 (2026-11-25, same path, in git history), which
> specified a single-shop demo with two roles. Revision 2 follows PRD revision 2: one business with
> a central store and four branches, an owner and branch staff, cost of goods and margin, and four
> external integrations that are simulated in full and labelled. Everything in revision 1 that this
> document does not restate or contradict still holds; section 18 lists what changes against the
> deployed build.

|             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status      | Draft, 2026-11-26. Written against PRD revision 2 including its "Owner decisions — 2026-11-26"                                                                                                                                                                                                                                                                                                                                                                                                    |
| PRD         | [02-prd.md](02-prd.md) — revision 2                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ADRs        | [0005](../../architecture/adr/0005-pos-stack.md) and [0006](../../architecture/adr/0006-pos-embedded-database-and-reset.md) (still in force, with 0006's stock clause superseded), and new [0008](../../architecture/adr/0008-pos-branch-scoped-data-model.md), [0009](../../architecture/adr/0009-pos-simulated-integrations.md), [0010](../../architecture/adr/0010-pos-branch-and-cost-scope-per-request.md), [0011](../../architecture/adr/0011-pos-transaction-numbers-survive-the-reset.md) |
| App         | `apps/pos`, npm workspace `@rydeson/pos`. Revision 2 is version 0.2.0                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Built today | `apps/pos` 0.1.0 (revision 1), deployed at `https://pos.76-13-22-7.sslip.io`. It stays live until 0.2.0 replaces it                                                                                                                                                                                                                                                                                                                                                                               |
| Downstream  | `apps/pos/docs/api.md` (backend-engineer), `apps/pos/docs/database.md` (database-engineer), [04-ui-plan.md](04-ui-plan.md) (ui-ux-designer, still revision 1)                                                                                                                                                                                                                                                                                                                                     |

Nothing in this revision has been built. Package versions were re-read from the npm registry on
2026-11-26 and one browser behaviour was re-checked today (section 16). Items decided without a
check are listed in section 17.

## 0. Revision 2 in one page

The ten decisions a developer would otherwise have to make, and where each is settled:

| #   | Decision                                                                                                                                                                                                                                                          | Where           |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------- |
| 1   | **`apps/pos` is migrated in place, not rebuilt.** One branch, one new schema baseline, no parallel folder. The whole revision is about 155–170% of the original build; slice 1 alone about 55–70%                                                                 | §18             |
| 2   | **`products.stock_on_hand` is dropped.** Branch stock becomes `product_stock (branch_id, product_id)` with its own ledger; central ingredient and packaging stock is `supply_stock`, a separate pair of tables with its own ledger and a distribution record      | §6.2, §6.5      |
| 3   | **The central store is not a branch row.** It is the value `central` of a `stock_location` column, so no guard is needed to keep sales, staff, cash and attendance out of it                                                                                      | §6.2            |
| 4   | **The branch of a session is read from the database on every request**, never from the cookie, so a move or a deactivation takes effect at the next request                                                                                                       | §8.2            |
| 5   | **No staff-reachable response shape has a cost field.** The checkout catalogue carries no HPP for any role; cost, profit and margin exist only in owner-only queries, and one test asserts it over every route in both languages                                  | §8.4            |
| 6   | **Every sale line stores the HPP in force at completion**, including all 60 seeded days, with two seeded cost changes so the snapshot is visible                                                                                                                  | §6.4            |
| 7   | **Transaction numbers are `CODE-YYMMDD-NNNN` and the counter survives the reset** as a high-water mark per branch and date. This closes QA open item 2 and revision 1's open issue 3                                                                              | §6.4, ADR 0011  |
| 8   | **The four integrations are modelled as data, not as adapters:** a `message_outbox` whose status column has one value, `not_sent`; an attendance record with no image column anywhere; a promo caption derived at read time; and no synchronisation object at all | §10.4, ADR 0009 |
| 9   | **The seed roughly doubles (about 70.000 rows) and still fits NFR-3.** The activity log is seeded as a sample, not one row per seeded sale; if measurement disagrees, seeded sales per branch per day drops before the 60-day window does                         | §11             |
| 10  | **Deployment is unchanged** except one header: `Permissions-Policy` must allow `camera=(self)` on the attendance page only                                                                                                                                        | §13             |

## 1. Drivers

Only the requirements that shape structure. Every later decision points back to one of these or to
a default in `docs/engineering/technology.md`.

| #   | Driver                                                                                                                                                                                                    | Source                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| D1  | Public demo. Credentials published, one shared dataset, hourly reset, every visitor is effectively an owner, no personal data, no real secrets in data                                                    | Owner decision 1, FR-1, FR-32, NFR-6, NFR-7                     |
| D2  | **Two roles and a branch.** One owner over everything; staff bound to exactly one branch. Scope is enforced on the server for every page, endpoint and export                                             | FR-1, FR-2, FR-39, FR-41, BR-5                                  |
| D3  | **Cost confidentiality is the one claim the product makes.** No cost, HPP, profit, margin or other-branch figure may reach a staff session by screen, address, API, print or export                       | BR-5, FR-41, NFR-12, NFR-13                                     |
| D4  | **Stock is per branch and per item, plus a central store**, each a ledger balance; distribution moves quantity between the two. A sale must guard one branch's balance under concurrency                  | FR-16, FR-24, FR-46, NFR-4                                      |
| D5  | Arithmetic exact, whole rupiah, one rounding rule, reproducible by hand, including cost of goods, gross profit and margin to one decimal                                                                  | BR-2, FR-11 to FR-14, FR-58                                     |
| D6  | Checkout is a live surface: order, search and totals with no server round trip. Everything else is forms, tables and read-only pages                                                                      | FR-4, FR-5, NFR-2                                               |
| D7  | Time is WIB: business date, "today", display, the reset schedule, the attendance instant                                                                                                                  | FR-20, FR-33, FR-53                                             |
| D8  | All visitor-changeable data returns to a deterministic seed every hour and no request may see a half-reset state. The seed now carries 60 days of branch history, cash, people, promos and a log          | FR-33, PRD §10, NFR-4                                           |
| D9  | **No external call of any kind.** Firebase, Fonnte, Instagram and the attendance photograph are simulated in-app and labelled. No upload, no outbound request, no credential                              | Owner decisions 2–5, FR-35, FR-57, FR-64, FR-65, NFR-16, NFR-18 |
| D10 | Data is small and bounded: 4 branches (cap 8), 5 accounts (cap 24), about 36 products, about 11.000 seeded sales over 61 business dates, about 70.000 seeded rows, the FR-34 caps, 20 concurrent visitors | PRD §8 load basis, FR-34, NFR-17                                |
| D11 | Shared preview server, 2 vCPU, no swap. One container, hard limit 640 MB. Images are built on that server within about 2 GB                                                                               | NFR-3, BR-3, `docs/deployment/README.md`                        |
| D12 | One scheduled job (the reset). One application instance. No queue, no second service                                                                                                                      | FR-33, FR-65                                                    |
| D13 | Indonesian (default) and English from one catalogue per language; strict security headers; pages not indexed; staff screens phone-first, owner screens laptop-first                                       | NFR-9, NFR-8, NFR-10                                            |
| D14 | Twenty-two menus: 16 for the owner, 6 for staff. About 30 pages and about 30 write endpoints, against revision 1's 13 pages and 13 endpoints                                                              | PRD §4, §7                                                      |

Assumed where the PRD gives no figure: at most one deployment a day; one application instance; a
shift is a business date (the PRD excludes a shift entity).

## 2. Stack

No stack row changes. Revision 2 is the same application, so the versions below are the ones
installed in `apps/pos` today, re-checked against the npm registry on 2026-11-26 (section 16).

| Concern          | Choice                                                           | Version         | Change in revision 2                                                                                  |
| ---------------- | ---------------------------------------------------------------- | --------------- | ----------------------------------------------------------------------------------------------------- |
| Runtime          | Node.js 22 (`node:22-slim`)                                      | 22.x            | None                                                                                                  |
| Language         | TypeScript, strict                                               | 5.9.3           | None. `latest` is 7.0.2; typescript-eslint still caps at `<6.1.0` (ADR 0005)                          |
| Framework        | Next.js, App Router, per-request rendering, `proxy.ts`           | 16.4.6          | None                                                                                                  |
| UI library       | React, React DOM                                                 | 19.3.1          | None                                                                                                  |
| Styling          | Tailwind CSS v4, `@rydeson/design-tokens`                        | 4.3.5           | None                                                                                                  |
| Database         | SQLite, embedded, better-sqlite3, one disposable file            | 13.2.0          | None of the mechanism; the schema is replaced (§6) and ADR 0006's single-shop stock clause superseded |
| Data access      | Drizzle ORM + drizzle-kit SQL migrations                         | 0.45.4, 0.31.11 | None. Migrations are regenerated as one new baseline (§6.7)                                           |
| Validation       | Zod at every boundary                                            | 4.6.7           | None                                                                                                  |
| Sessions         | iron-session, sealed stateless cookie                            | 9.1.1           | Cookie contents unchanged; the branch is **not** put in it (§8.2)                                     |
| Password hashing | bcryptjs, cost 10 (lowered by QA finding M-2)                    | 3.0.3           | None. Up to 24 accounts instead of 2; seeded hashes are computed once at boot                         |
| Rate limiting    | rate-limiter-flexible, in-memory                                 | 11.5.0          | `11.6.1` is current; upgrading is optional and unrelated to this revision                             |
| Scheduling       | A timer in the server process, started from `instrumentation.ts` | —               | None                                                                                                  |
| Charts           | Server-rendered inline SVG bars with a data table                | —               | None. New series: net sales per branch (4 bars) and per date (up to 60)                               |
| i18n             | Two typed catalogues, `src/messages/{id,en}.ts`                  | —               | None of the mechanism; roughly 450 new strings                                                        |
| Tests            | Vitest; Playwright with `@axe-core/playwright`                   | 5.1.2, 1.65.1   | None of the mechanism; two new whole-application suites (§14)                                         |
| Container        | Docker, one image, one container, Compose                        | —               | None                                                                                                  |

Still not used, and why: no state-management library (the order is one reducer); no server-state
library; no cache; no queue; no WebSockets (the PRD asks only for fresh data on the next load); no
second service; no multi-tenancy machinery (one business, several branches, one column); no
feature-flag system (the integration list is a constant, §10.4).

New dependencies: **none.** The camera uses `navigator.mediaDevices`; the CSV is produced by a
short writer in `lib/csv.ts`; the promo caption is a pure function.

## 3. System context

```
 Visitor (browser)                      Preview server 76.13.22.7
 as Staf Cabang or Pemilik              ┌───────────────────────────────────────────┐
        │  HTTPS                        │  Caddy (system, shared)                   │
        └──────────────────────────────▶│   TLS, gzip, body limit, X-Forwarded-For  │
                                        │        │ http 127.0.0.1:4400              │
   device camera ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─│─ ─ ─ ─ ┤ preview only, nothing uploaded   │
   (preview in the page, no capture)    │        ▼                                  │
                                        │  container rydeson-pos (Next.js server)   │
                                        │   pages, /api/v1, reset timer             │
                                        │        │ file I/O                         │
                                        │        ▼                                  │
                                        │  volume pos-data: /data/pos.db (SQLite)   │
                                        └───────────────────────────────────────────┘
```

There is still no arrow out of the server. The four integrations the PRD names exist as data
inside the box (§10.4): WhatsApp is a stored outbox that nothing reads from, Instagram is a text
field the owner copies, "synchronisation" is the single database, and the attendance photograph is
a browser-only preview that is never read into a canvas, a request or a column. The only dotted
line is the device's own camera, which never reaches the server.

## 4. Components and modules

One deployable unit: a modular monolith organised by feature. Fourteen features instead of eight.

| Module              | Responsibility                                                                                | Owns (tables)                                                                   | May call                                                |
| ------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------- |
| `domain/`           | Pure rules: money, sale totals, cost and margin, cash, time, stock, promo, permissions, order | Nothing. No I/O, no framework import                                            | Nothing                                                 |
| `db/`               | Connection, pragmas, Drizzle schema, migration runner                                         | The SQLite file                                                                 | `config`                                                |
| `lib/`              | Config, session, actor loading, branch scope, HTTP wrapper, limits, logger, clock, CSV writer | Session cookie, limiter state                                                   | `domain`, `db`                                          |
| `features/auth`     | Sign-in, sign-out, the published demo accounts                                                | `users` (reads; writes belong to `staff`)                                       | `lib`, `db`, `domain`                                   |
| `features/branches` | Branch list, create, rename, activate and deactivate                                          | `branches`                                                                      | `lib`, `db`, `domain`                                   |
| `features/staff`    | Staff accounts: create, move branch, deactivate                                               | `users`                                                                         | `lib`, `db`, `domain`                                   |
| `features/catalog`  | Products, categories, HPP, recipes, supply items                                              | `products`, `categories`, `supply_items`, `recipe_components`                   | `lib`, `db`, `domain`                                   |
| `features/checkout` | Branch catalogue read, complete a sale, order UI                                              | `sales`, `sale_items`, `sale_sequences`                                         | `lib`, `db`, `domain`, `stock`¹, `promos`¹, `activity`¹ |
| `features/sales`    | Staff history, owner transaction review, detail, receipt, void                                | The void transition                                                             | `lib`, `db`, `domain`, `stock`¹, `activity`¹, `outbox`¹ |
| `features/stock`    | Branch product stock: balances, ledger, stock-in, adjustment, daily count and its decision    | `product_stock`, `product_stock_movements`, `stock_counts`, `stock_count_lines` | `lib`, `db`, `domain`, `activity`¹, `outbox`¹           |
| `features/supply`   | Central and branch ingredient and packaging stock, distribution                               | `supply_stock`, `supply_stock_movements`, `distributions`, `distribution_lines` | `lib`, `db`, `domain`, `activity`¹                      |
| `features/cash`     | Expenses, petty cash, deposits and their decisions                                            | `expenses`, `petty_cash_accounts`, `petty_cash_entries`, `deposits`             | `lib`, `db`, `domain`, `activity`¹, `outbox`¹           |
| `features/people`   | Attendance, staff notes                                                                       | `attendance_records`, `staff_notes`                                             | `lib`, `db`, `domain`, `activity`¹, `outbox`¹           |
| `features/promos`   | Promo definition, caption text, claims, claim report                                          | `promos`, `promo_branches`, `promo_claims`                                      | `lib`, `db`, `domain`, `activity`¹, `outbox`¹           |
| `features/reports`  | Dashboard, period report, CSV export. One of the two modules that may read cost               | Read only                                                                       | `lib`, `db`, `domain`                                   |
| `features/activity` | The activity log: one append function and the owner's reader                                  | `activity_log`                                                                  | `lib`, `db`, `domain`                                   |
| `features/outbox`   | The simulated WhatsApp outbox: one append function and the owner's reader                     | `message_outbox`                                                                | `lib`, `db`, `domain`                                   |
| `features/settings` | Business settings, per-branch tax, the read-only integration list                             | `shop_settings`, the tax columns of `branches`                                  | `lib`, `db`, `domain`                                   |
| `features/demo`     | Seed generator, reset, scheduler, caps, reset notice                                          | `demo_state`, `reset_runs`, `visitor_counters`; rewrites every resettable table | `lib`, `db`, `domain`, every repository²                |
| `app/`              | Routes. Thin: parse, call one feature function, render or respond                             | URLs                                                                            | `features`, `lib`, `components`                         |
| `components/`       | Shared presentation: shell, navigation, demo marker, simulation badge, table, money, fields   | —                                                                               | `domain`, `messages`                                    |
| `messages/`         | `id.ts` and `en.ts`: every user-visible string                                                | —                                                                               | Nothing                                                 |

¹ A named one-way exception: the feature may import **only** the listed file
(`features/<x>/repository.ts`) and only its append or movement functions. Enforced with ESLint
`no-restricted-imports` path allowances, one entry per arrow, and a test that fails when a feature
imports anything else from another feature.
² `demo` loads the seed through repositories, as in revision 1.

Dependency rules, unchanged from revision 1 except the exception list:

1. `domain` imports nothing from the app. `features` import from `domain`, `db`, `lib`,
   `components`, `messages`; from another feature only through the arrows above.
2. `app/` contains no SQL and no business rule.
3. Files that touch the database, the session or environment variables start with
   `import 'server-only'`. Client components import only `domain`, `messages`, `components` and
   their own feature's `ui/` and `schema.ts`.
4. No user-visible string literal outside `src/messages/`.
5. Nothing imports from `apps/website`.
6. **New.** `fetch` and the Node HTTP modules may not be called from any file under `src/features`
   or `src/lib` except `src/lib/api-client.ts`, which runs in the browser (ESLint
   `no-restricted-syntax` and `no-restricted-imports`). This is how FR-35 and NFR-16 are kept
   mechanically rather than by review.
7. **New.** Only `features/reports` and `features/catalog` may select `products.hpp_amount`,
   `sale_items.hpp_amount` or `supply_items.cost_per_unit_amount`, and every route they serve with
   those columns is owner-only. A test asserts that no other module names those identifiers (§8.4).

Each feature keeps revision 1's internal shape: `schema.ts` (Zod request and response shapes),
`service.ts` (use cases, the transaction boundary), `repository.ts` (all SQL for its tables),
`queries.ts` (read models for pages), `ui/`.

Planned directory layout (only what changes):

```
apps/pos/
├─ drizzle/                     regenerated: 0000_r2_baseline.sql, 0001_r2_triggers.sql (§6.7)
├─ public/
│  ├─ absensi-simulasi.svg      the seeded attendance placeholder, labelled inside the image
│  └─ produk/                   optional stock photographs + CREDITS.md (open issue 7)
└─ src/
   ├─ app/
   │  ├─ (public)/masuk
   │  ├─ (app)/(staf)/kasir  riwayat  riwayat/[id]  stok-harian  pengeluaran  setor-kas
   │  │                     klaim-promo  absensi
   │  ├─ (app)/(pemilik)/dasbor  laporan  transaksi  transaksi/[id]  produk…  bahan…
   │  │                     monitor-stok…  distribusi/baru  petty-cash  setoran-kas…
   │  │                     catatan-karyawan  absensi-karyawan  kelola-staff…  kelola-cabang…
   │  │                     kelola-pengeluaran  promo…  kelola-data  log-aktivitas
   │  │                     pengaturan  pengaturan/pesan
   │  └─ api/v1/              one folder per resource (§7.2)
   ├─ features/  auth branches staff catalog checkout sales stock supply cash people promos
   │             reports activity outbox settings demo
   ├─ domain/    money sale cost cash stock promo time branch permissions cart format ids
   └─ lib/       config clock logger session actor scope page-session route-policy csv
                 http/ rate-limit api-client
```

## 5. Data flows

### 5.1 Primary journey: staff completes a sale at their branch

1. `GET /masuk`. The proxy adds the CSP nonce. The page lists the published accounts: the owner
   and one staff account per seeded branch, with the deactivated one shown as deactivated.
2. The visitor presses "Masuk sebagai Staf — Cabang Dago". The client posts to
   `POST /api/v1/auth/sign-in`. The handler checks the Origin, the shared and per-address sign-in
   limits, the body schema, looks up the account by sign-in name, verifies the bcrypt hash,
   refuses an inactive account or an account whose branch is inactive, seals
   `{ userId, role, issuedAt, refreshedAt }` and returns `{ role, displayName, branch, redirectTo }`.
3. `GET /kasir`. The proxy sees a valid session and decides page access from the cookie's role
   (convenience only). The page calls `requirePageSession('checkout.use')`, which loads the actor
   from the database (§8.2) and yields `{ userId, role, branchId, displayName, branchName }`, then
   calls `checkout.getCatalog(scope)` exactly once. The shell names the branch on every page.
4. The catalogue carries, for that branch: active products with name, SKU, category, selling
   price, and — for tracked products — that branch's `quantity_on_hand`; the branch's tax setting;
   and the promos active today for that branch with their terms. **It carries no cost field.**
5. Taps, quantity changes, search, discount entry and promo selection run in `domain/cart.ts` and
   `domain/sale.ts` in the browser. The order is written to `localStorage` after each change. No
   request is made (FR-5).
6. When the order first becomes non-empty the client creates the sale id with
   `crypto.randomUUID()`; that id is the primary key and the idempotency key (FR-17).
7. Confirm sends `POST /api/v1/sales` with the id, the lines (product id, quantity, unit price
   seen), either a discount or a promo id, the payment, and `expected { taxRatePercent, totalAmount }`.
   Staff send no `branchId`; the owner at Kasir sends the branch they chose.
8. Handler order: Origin → session → actor load → role → `sales` limit → Zod → write-branch
   resolution (§8.3) → `checkout.completeSale()`.
9. `completeSale` runs one `BEGIN IMMEDIATE` transaction (§6.6): replay check, sales cap, branch
   read (active, tax), product read (active, price, HPP), promo validation, recompute, compare
   with what the screen showed, guarded decrement of `product_stock` for that branch, branch and
   date sequence, inserts of `sales` (with `branch_id` and the HPP snapshot per line),
   `sale_items`, one `product_stock_movements` row per tracked line, the promo claim, counter
   increments and one `activity_log` row. Any failure throws and the whole transaction rolls back.
10. Response `201 { sale }`. The client clears the order, shows the receipt from the response, and
    reloads `GET /api/v1/catalog` so branch stock and promo claim counts are current.
11. On `409 insufficient_stock`, `409 cart_outdated` or `409 promo_refused` the client reloads the
    catalogue, runs `reconcileCart`, lists the changes and keeps the same sale id. On a network
    error or 5xx the order and id are kept; a retry is safe because of step 9. On `401` the client
    goes to `/masuk?alasan=sesi-berakhir` and the order is restored after signing in again as the
    same account at the same branch; if the account was moved or deactivated, the order is
    discarded with a message (flow 1 7e).

### 5.2 Staff closes the day (flow 2)

`/stok-harian` renders the branch's tracked items with their recorded quantity →
`POST /api/v1/stock-counts` stores one count per branch per business date and one
`stock_count_lines` row per item, **changing no balance**; differing lines are variances with
status `pending`. `/pengeluaran` → `POST /api/v1/expenses` with the branch from the session;
`source = petty_cash` additionally moves the branch's petty-cash balance with the same guarded
update as stock. `/setor-kas` renders the expected cash computed by `domain/cash.expectedCash`
from that branch and date, then `POST /api/v1/deposits` stores the amount, the expected-cash
snapshot and the signed variance.

### 5.3 Owner confirms a deposit (flow 3)

`/setoran-kas` lists `status = submitted` oldest first. `/setoran-kas/[id]` recomputes the FR-50
arithmetic at render time and shows it beside the submitted figure and the snapshot.
`POST /api/v1/deposits/{id}/decide` carries the decision, the reason and the
`expectedCashAmount` the owner saw; inside the transaction the server recomputes expected cash and
answers `409 expected_cash_changed` with the new figure when a void or a late expense has moved it
(flow 3 3c), so the owner always confirms a figure that is still true. The status transition is
guarded: `UPDATE deposits SET … WHERE id = ? AND status = 'submitted'`; zero rows means another
session decided it already (`409 deposit_already_decided`).

### 5.4 Owner distributes supplies to a branch (flow 5)

`/monitor-stok` shows central balances and per-branch balances, lowest first.
`POST /api/v1/distributions` with `{ id, branchId, direction, lines }` runs one transaction: branch
active check, one `distributions` row, one `distribution_lines` row per item, and for each line a
guarded decrement at the source location and an increment at the destination, both carrying
`distribution_id`. A line above the source balance rolls the whole request back
(`409 insufficient_stock`, naming each item and its balance). The two ledgers therefore always sum
to the same total before and after (F-14 acceptance).

### 5.5 Owner reads the business (flow 6)

`/dasbor` calls one query that returns, for today: all-branch and per-branch net sales, count,
average, gross profit and margin, plus the four waiting counts (deposits to confirm, variances to
confirm, unread notes, balances at or below threshold). `/laporan` calls one query for a validated
range of 1–60 business dates and a branch selection. `/kelola-data` offers the CSV export, which
is the same query rendered by `lib/csv.ts`.

## 6. Data model

One SQLite file. The specification below is the input for `apps/pos/docs/database.md`; the
hand-off to database-engineer, including the migration path, is §6.7.

### 6.1 Conventions

Unchanged from revision 1, and they apply to every new table:

| Topic          | Rule                                                                                                                                                                                                                                                                       |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Types          | 64-bit `INTEGER` for money and counts; `INTEGER` epoch milliseconds UTC for instants; `TEXT` `YYYY-MM-DD` for business dates; `INTEGER` 0 or 1 for booleans; `TEXT` lowercase UUID for ids                                                                                 |
| Money          | Whole rupiah, integer, never a float. Columns end in `_amount`. `currency` is `'IDR'` on `shop_settings`, `products`, `supply_items` and `sales`                                                                                                                           |
| Signed money   | **New.** `expected_cash_amount` and `variance_amount` on `deposits`, and `amount_delta` on `petty_cash_entries`, may be negative. Every other `_amount` column is `>= 0`                                                                                                   |
| Integrality    | Every money and quantity column carries `CHECK (typeof(col) = 'integer')` folded into its range check                                                                                                                                                                      |
| Ids            | Client-generated UUID text as the primary key for every record a client can retry (§6.6 rule 4). `sale_items`, both movement tables, `stock_count_lines`, `distribution_lines`, `petty_cash_entries`, `activity_log`, `message_outbox` and `reset_runs` use `INTEGER` keys |
| Timestamps     | Mutable tables have `created_at` and `updated_at`; append-only tables have `created_at` only (the recorded exception to the database conventions)                                                                                                                          |
| Foreign keys   | `PRAGMA foreign_keys = ON`; every foreign key `ON DELETE RESTRICT`; every foreign key indexed except those to `users` and `branches`, which are small and never deleted outside a reset                                                                                    |
| Branch column  | `branch_id TEXT` referencing `branches.id`, `NOT NULL` on every operational record (FR-39), immutable after insert (trigger). `NULL` means "the business as a whole" only on `activity_log` and `message_outbox`                                                           |
| Stock location | `stock_location TEXT NOT NULL` on the supply tables: the literal `'central'` or a branch id, with `branch_id` mirroring it (§6.2)                                                                                                                                          |
| Business date  | Computed by `businessDateOf(instant)` in WIB and stored. Reports filter and group by the stored value only                                                                                                                                                                 |
| Enumerations   | `CHECK (col IN (…))`, values listed per table                                                                                                                                                                                                                              |
| Free text      | Length and the FR-23 character rule in Zod; length also as a CHECK. Rendered as text by React, never as HTML                                                                                                                                                               |

Connection pragmas are unchanged: `journal_mode = WAL`, `synchronous = NORMAL`,
`foreign_keys = ON`, `busy_timeout = 5000`, `cache_size = -16000`, `temp_store = MEMORY`.

### 6.2 Tables

Thirty-two tables. "Reset" means the hourly reset deletes the rows and rewrites them from the seed;
"high-water" means the reset keeps the row and only raises values.

**Identity and configuration**

| Table               | Key and uniqueness                                                                  | Columns (constraints in brief)                                                                                                                                                                                                                                                                                              | Reset | FR           |
| ------------------- | ----------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| `shop_settings`     | PK `id` CHECK `= 1`                                                                 | `business_name`, `city`, `timezone` = `'Asia/Jakarta'`, `currency` = `'IDR'`, `low_stock_default` 0–9.999, timestamps. **Tax moved to `branches`**                                                                                                                                                                          | Reset | FR-63        |
| `branches`          | PK `id` (UUID); UNIQUE `code`; UNIQUE `name` NOCASE                                 | `code` 2–8 and `= upper(code)` and `NOT GLOB '*[^A-Z0-9]*'`; `name` 2–60; `city` 2–60; `is_active` 0/1; `is_protected` 0/1; `tax_enabled` 0/1; `tax_rate_percent` 1–25; timestamps                                                                                                                                          | Reset | FR-38, FR-36 |
| `users`             | PK `id`; UNIQUE `sign_in_name` NOCASE; partial UNIQUE `role` WHERE `role = 'owner'` | `display_name` 2–60; `role IN ('owner','staff')`; `branch_id` FK, CHECK `(role = 'owner') = (branch_id IS NULL)`; `is_active` 0/1; `is_protected` 0/1; `password_hash`; timestamps                                                                                                                                          | Reset | FR-1, FR-40  |
| `categories`        | PK `id`; UNIQUE `name` NOCASE                                                       | `name` 2–30; `sort_order`; timestamps                                                                                                                                                                                                                                                                                       | Reset | FR-22        |
| `products`          | PK `id`; UNIQUE `sku`                                                               | `sku` 3–20 upper-case `[A-Z0-9-]`; `name` 2–60; `category_id` FK; `price_amount` 0–10.000.000; `hpp_amount` 0–10.000.000; `hpp_source IN ('manual','recipe')`; `currency`; `track_stock` 0/1 (immutable); `low_stock_threshold` 0–9.999 when tracked else NULL; `is_active` 0/1; timestamps. **`stock_on_hand` is removed** | Reset | FR-21, FR-42 |
| `supply_items`      | PK `id`; UNIQUE `name` NOCASE                                                       | `name` 2–60; `unit IN ('gram','millilitre','piece','pack')`; `cost_per_unit_amount` 0–10.000.000; `low_stock_threshold` 0–9.999; `is_active` 0/1; `currency`; timestamps                                                                                                                                                    | Reset | FR-45        |
| `recipe_components` | PK (`product_id`, `supply_item_id`)                                                 | both FK; `quantity_per_unit` integer 1–9.999                                                                                                                                                                                                                                                                                | Reset | FR-43        |

**Stock**

| Table                     | Key and uniqueness                                                                              | Columns                                                                                                                                                                                                                                           | Reset | FR                  |
| ------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------------- |
| `product_stock`           | PK (`branch_id`, `product_id`)                                                                  | `quantity_on_hand` 0–99.999.999, `updated_at`. A row exists for every (branch, tracked product) pair; none for untracked products                                                                                                                 | Reset | FR-16, FR-21, FR-24 |
| `product_stock_movements` | PK `id` AUTOINCREMENT; UNIQUE (`sale_id`, `product_id`, `type`); UNIQUE `idempotency_key`       | `branch_id` FK, `product_id` FK, `type IN ('stock_in','adjustment','sale','void')`, `quantity_delta <> 0` and −9.999…9.999, `reason IN ('stock_count','damaged','lost','other')`, `sale_id` FK, `stock_count_id` FK, `user_id` FK, `created_at`   | Reset | FR-24, FR-25, FR-47 |
| `supply_stock`            | PK (`stock_location`, `supply_item_id`)                                                         | `branch_id` FK NULL, CHECK `(stock_location = 'central') = (branch_id IS NULL)` and `branch_id IS NULL OR stock_location = branch_id`; `quantity_on_hand` 0–99.999.999; `updated_at`                                                              | Reset | FR-24, FR-45        |
| `supply_stock_movements`  | PK `id` AUTOINCREMENT; UNIQUE `idempotency_key`                                                 | `stock_location`, `branch_id` (same mirror CHECK), `supply_item_id` FK, `type IN ('stock_in','adjustment','distribution_out','distribution_in')`, `quantity_delta`, `reason`, `distribution_id` FK, `user_id` FK, `created_at`                    | Reset | FR-24, FR-25, FR-46 |
| `distributions`           | PK `id` (client UUID)                                                                           | `direction IN ('to_branch','to_central')`, `branch_id` FK, `created_by_id` FK, `created_at`                                                                                                                                                       | Reset | FR-46               |
| `distribution_lines`      | PK `id`; UNIQUE (`distribution_id`, `supply_item_id`)                                           | `quantity` 1–9.999                                                                                                                                                                                                                                | Reset | FR-46               |
| `stock_counts`            | PK `id` (client UUID); partial UNIQUE (`branch_id`, `business_date`) WHERE `status = 'pending'` | `branch_id`, `business_date`, `status IN ('pending','settled')`, `submitted_by_id`, `submitted_at`, `settled_by_id`, `settled_at`, timestamps                                                                                                     | Reset | FR-47               |
| `stock_count_lines`       | PK `id`; UNIQUE (`stock_count_id`, `product_id`)                                                | `counted_quantity` 0–9.999, `recorded_quantity`, `variance` CHECK `= counted_quantity - recorded_quantity`, `decision IN ('pending','confirmed','rejected')`, `movement_id` FK NULL, CHECK `(decision = 'confirmed') = (movement_id IS NOT NULL)` | Reset | FR-47               |

**Sales**

| Table            | Key and uniqueness                                                    | Changes against revision 1                                                                                                                                                                                                                                                         | Reset      | FR                 |
| ---------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------------ |
| `sales`          | PK `id` (client UUID); UNIQUE `sale_number`                           | **adds** `branch_id` FK (immutable), `promo_id` FK NULL, `promo_discount_amount` ≥ 0 with CHECK `discount_amount = 0 OR promo_discount_amount = 0` (FR-7); **renames** `cashier_id` to `completed_by_id`; total CHECK becomes `total = subtotal − discount − promo_discount + tax` | Reset      | FR-18, FR-39, FR-7 |
| `sale_items`     | PK `id`; UNIQUE (`sale_id`, `product_id`), (`sale_id`, `line_number`) | **adds** `hpp_amount` 0–10.000.000 NOT NULL (the snapshot, FR-18, FR-42)                                                                                                                                                                                                           | Reset      | FR-18, FR-58       |
| `sale_sequences` | PK (`branch_id`, `business_date`)                                     | **adds** `branch_id`; `last_value` 1–99.999; `updated_at`                                                                                                                                                                                                                          | High-water | FR-18, ADR 0011    |

**Cash**

| Table                 | Key and uniqueness                                                                                | Columns                                                                                                                                                                                                                                                                                                 | Reset | FR           |
| --------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ------------ |
| `expenses`            | PK `id` (client UUID)                                                                             | `branch_id` (immutable), `business_date`, `category IN ('ingredients','packaging','transport','utilities','repairs','staff_meal','other')`, `amount` 1–50.000.000, `source IN ('till','petty_cash')`, `note` 0–200, `status IN ('recorded','void')`, who and when for both                              | Reset | FR-48        |
| `petty_cash_accounts` | PK `branch_id`                                                                                    | `balance_amount` ≥ 0, `updated_at`. One row per branch                                                                                                                                                                                                                                                  | Reset | FR-49        |
| `petty_cash_entries`  | PK `id`; UNIQUE (`expense_id`, `kind`)                                                            | `branch_id`, `kind IN ('top_up','expense','expense_void')`, `amount_delta <> 0` (signed), `expense_id` FK NULL with CHECK `(kind = 'top_up') = (expense_id IS NULL)`, `note`, `user_id`, `created_at`                                                                                                   | Reset | FR-49        |
| `deposits`            | PK `id` (client UUID); partial UNIQUE (`branch_id`, `business_date`) WHERE `status <> 'rejected'` | `amount` 0–100.000.000, `note`, `status IN ('submitted','confirmed','rejected')`, `expected_cash_amount` (signed snapshot), `variance_amount` (signed) CHECK `= amount − expected_cash_amount`, `surplus_reason`, `reject_reason IN ('short','surplus','wrong_date','duplicate','other')`, who and when | Reset | FR-50, FR-51 |

**People, promo, governance, demo**

| Table                | Key and uniqueness                                                       | Columns                                                                                                                                                                                                                                                 | Reset      | FR            |
| -------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ------------- |
| `attendance_records` | PK `id` (client UUID); UNIQUE (`staff_user_id`, `business_date`, `kind`) | `branch_id`, `staff_user_id` FK, `business_date`, `kind IN ('clock_in','clock_out')`, `recorded_at`, `photo_marker IN ('foto_simulasi','tanpa_foto')`. **No image column exists in this schema**                                                        | Reset      | FR-53, FR-54  |
| `staff_notes`        | PK `id` (client UUID)                                                    | `branch_id`, `author_user_id`, `body` 10–500, `created_at`, `read_by_id` FK NULL, `read_at` NULL (both set together)                                                                                                                                    | Reset      | FR-52         |
| `promos`             | PK `id` (client UUID); UNIQUE `name` NOCASE                              | `name` 2–60, `terms` 10–500, `rule_type IN ('percent','amount')`, `rule_value` (1–100 or 1–10.000.000 by type), `starts_on`, `ends_on` CHECK `>= starts_on`, `max_claims` 1–9.999, `is_active` 0/1, timestamps                                          | Reset      | FR-55         |
| `promo_branches`     | PK (`promo_id`, `branch_id`)                                             | —                                                                                                                                                                                                                                                       | Reset      | FR-55         |
| `promo_claims`       | PK `id`; UNIQUE `sale_id`                                                | `promo_id`, `branch_id`, `sale_id`, `user_id`, `discount_amount` ≥ 0, `created_at`                                                                                                                                                                      | Reset      | FR-56         |
| `activity_log`       | PK `id` AUTOINCREMENT                                                    | `actor_user_id` FK, `actor_role`, `branch_id` FK NULL (NULL = central or business-wide), `action` (enumerated list in `domain/activity.ts`), `record_kind`, `record_id`, `created_at`                                                                   | Reset      | FR-61         |
| `message_outbox`     | PK `id` AUTOINCREMENT                                                    | `event` (7 values, §10.4), `branch_id` NULL, `recipient_role IN ('owner','staff')`, `recipient_label` (a role and branch name, never a number), `locale`, `message_text`, `status` CHECK `= 'not_sent'`, `reference_kind`, `reference_id`, `created_at` | Reset      | FR-64, NFR-18 |
| `visitor_counters`   | PK `area`                                                                | `used_count`, `cap_count`, CHECK `used_count BETWEEN 0 AND cap_count`. One row per cap in §10.3                                                                                                                                                         | Reset to 0 | FR-34         |
| `demo_state`         | PK `id` CHECK `= 1`                                                      | `last_reset_at`, `reset_in_progress` 0/1, `updated_at`. **The two count columns move to `visitor_counters`**                                                                                                                                            | Updated    | FR-33         |
| `reset_runs`         | PK `id` AUTOINCREMENT                                                    | Unchanged from revision 1                                                                                                                                                                                                                               | Kept       | NFR-4         |

Why the central store is a `stock_location` value and not a row in `branches`: a central branch
row would need a guard on every one of the eight branch-owned record types to stop a sale, a staff
account, a deposit, an expense, an attendance record, a note, a promo or a count from being
attached to it, and a filter on every branch list. The `stock_location` column needs one mirrored
CHECK on two tables and nothing else. A real foreign key to `branches` is preserved through the
nullable `branch_id` beside it. (ADR 0008.)

### 6.3 Indexes and the queries they serve

| Index                                                                   | Serves                                                                      |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `sales (branch_id, business_date, completed_at)`                        | Staff history, branch report and dashboard, expected cash for a branch date |
| `sales (business_date, branch_id)`                                      | All-branch report and dashboard over a range                                |
| `sales (sale_number)` unique                                            | Find by exact transaction number                                            |
| `sales (promo_id)`                                                      | Promo claim report; foreign key                                             |
| `sale_items (sale_id, product_id)` unique                               | Sale detail; the join reports use for product, category and cost figures    |
| `sale_items (product_id)`                                               | Foreign key                                                                 |
| `product_stock (product_id)`                                            | One product across all branches (owner product page)                        |
| `product_stock_movements (branch_id, product_id, id)`                   | Stock card for one item at one branch, newest first with running balance    |
| `product_stock_movements (sale_id, product_id, type)` unique            | Void: read a sale's movements; the double-reversal guard                    |
| `product_stock_movements (idempotency_key)` unique                      | Replay of an owner stock entry                                              |
| `product_stock_movements (stock_count_id)`                              | Which adjustments a confirmed count produced                                |
| `supply_stock_movements (stock_location, supply_item_id, id)`           | Central and branch supply ledgers                                           |
| `supply_stock_movements (distribution_id)`                              | The two halves of one distribution                                          |
| `expenses (branch_id, business_date)`                                   | Expected cash; branch expense list; report by branch                        |
| `expenses (business_date)`                                              | All-branch expense report                                                   |
| `deposits (branch_id, business_date)` partial unique WHERE not rejected | One live deposit per branch and date                                        |
| `deposits (status, business_date)`                                      | The owner's confirmation queue and the dashboard count                      |
| `stock_counts (branch_id, business_date)` partial unique WHERE pending  | One open count per branch and date                                          |
| `stock_counts (status, business_date)`                                  | Variances awaiting the owner                                                |
| `attendance_records (staff_user_id, business_date, kind)` unique        | The second clock-in guard                                                   |
| `attendance_records (branch_id, business_date)`                         | The owner's attendance monitor                                              |
| `staff_notes (branch_id, created_at)`                                   | Branch notes newest first                                                   |
| `staff_notes (created_at)` partial WHERE `read_at IS NULL`              | The dashboard's unread count                                                |
| `promo_claims (promo_id, branch_id)`                                    | Claim count for the limit check and the report                              |
| `activity_log (branch_id, id)` and `activity_log (created_at)`          | The owner's log filtered by branch, and by date range                       |
| `petty_cash_entries (branch_id, id)`                                    | The branch's petty-cash ledger with a running balance                       |
| `message_outbox (branch_id, id)`                                        | The outbox list, newest first                                               |
| `users (branch_id)`                                                     | Staff of a branch; "branch has staff" when deactivating                     |

No index for status filters on `sales`, product search, or low stock: 13.000 sales, 1.600 stock
rows and 200 products make those range or full scans by design, as in revision 1. Product search
still runs in the browser over the loaded catalogue (FR-4). Running balances are computed at read
time with `SUM(quantity_delta) OVER (PARTITION BY … ORDER BY id)` and are not stored.

### 6.4 Rules

| Rule                | Statement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Branch stock ledger | `product_stock.quantity_on_hand` is a maintained balance beside the ledger. It is written only by `features/stock/repository.applyProductMovement(tx, …)`, which inserts the movement and updates the balance in the caller's transaction. **Invariant P:** for every row of `product_stock`, `quantity_on_hand = COALESCE(SUM(quantity_delta) WHERE branch_id AND product_id, 0)`; no movement exists for an untracked product; no movement exists for a (branch, product) pair without a balance row |
| Supply ledger       | The same, through `features/supply/repository.applySupplyMovement`. **Invariant S:** for every row of `supply_stock`, `quantity_on_hand` equals the sum of its movements at that `stock_location`                                                                                                                                                                                                                                                                                                      |
| Petty cash          | `petty_cash_accounts.balance_amount` is a maintained balance beside `petty_cash_entries`, written only by `features/cash/repository.applyPettyCashEntry`. **Invariant C:** balance equals the sum of `amount_delta` for that branch                                                                                                                                                                                                                                                                    |
| Invariant checks    | P, S and C are one SQL query each. All three run inside the reset transaction before it commits (as revision 1 did for one), and in the integration and concurrency tests                                                                                                                                                                                                                                                                                                                              |
| Balance rows        | Creating a tracked product inserts a `product_stock` row for every branch at 0; creating a branch inserts one for every tracked product at 0 and one `petty_cash_accounts` row at 0; creating a supply item inserts a `supply_stock` row for `central` and for every branch at 0. All inside the creating transaction                                                                                                                                                                                  |
| Snapshots           | A sale line copies product name, SKU, category name, unit price **and HPP**. Receipts read only the snapshot and never show HPP. Reports group products by `product_id` and show the current name; they group categories by the snapshot `category_name`; they compute cost of goods from the line HPP snapshot only                                                                                                                                                                                   |
| HPP source          | `products.hpp_amount` is always the figure a sale snapshots. When `hpp_source = 'recipe'` the service recomputes and writes it whenever the recipe or any component's `cost_per_unit_amount` changes, so the sale path reads one column and never joins a recipe. Changing a component cost therefore rewrites the HPP of every recipe product that uses it, in one transaction, and logs one activity entry per product                                                                               |
| Stored totals       | Subtotal, discount, promo discount, tax, total, received and change are stored at completion and never recomputed. The tax rate in force at the branch is stored with them                                                                                                                                                                                                                                                                                                                             |
| Transaction number  | `CODE-YYMMDD-NNNN`: the branch's code, the WIB business date, and a per-branch per-date counter taken inside the sale transaction with `INSERT … ON CONFLICT (branch_id, business_date) DO UPDATE SET last_value = last_value + 1 RETURNING last_value`. Printed zero-padded to four digits and longer if the counter exceeds 9.999; refused with `sale_number_exhausted` above 99.999. **The reset raises the counter, never lowers it** (ADR 0011)                                                   |
| Status transitions  | `sales`: `completed → void` only. `deposits`: `submitted → confirmed` or `submitted → rejected` only. `stock_counts`: `pending → settled` only. `expenses`: `recorded → void` only. Each is a guarded `UPDATE … WHERE id = ? AND status = ?`; zero rows means 404 or the "already decided" 409                                                                                                                                                                                                         |
| Void                | Voiding a sale inserts one `void` movement per `sale` movement of that sale, at the sale's branch, and leaves the promo claim in place with its discount (the claim happened). The sale's cash leaves that branch and date's expected cash automatically, because expected cash is computed from non-void sales                                                                                                                                                                                        |
| Protected rows      | `branches.is_protected` and `users.is_protected` are set by the seed. A request that would change `is_active` on a protected row, or delete one, answers `409 branch_protected` / `409 account_protected`. Renaming and other edits are allowed. A trigger is the backstop                                                                                                                                                                                                                             |
| Immutable branch    | A trigger on `sales`, `expenses`, `deposits` and `stock_counts` aborts an update that changes `branch_id` (FR-39). `users.branch_id` is deliberately mutable (FR-40, moving a staff member)                                                                                                                                                                                                                                                                                                            |
| Caps                | Every visitor-created row increments a `visitor_counters` row inside the creating transaction; the row's CHECK is the backstop (§10.3)                                                                                                                                                                                                                                                                                                                                                                 |

Triggers, in the custom migration `0001_r2_triggers.sql`:

| Trigger                                                                                                                                                                 | Effect                                                                                                                                                   |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `products_track_stock_immutable`                                                                                                                                        | Abort an update that changes `track_stock`                                                                                                               |
| `sales_only_void_transition`                                                                                                                                            | Abort any update of `sales` unless it is exactly the void transition (as revision 1, with `branch_id` added to the list of columns that must not change) |
| `*_no_update` on `sale_items`, both movement tables, `distribution_lines`, `promo_claims`, `petty_cash_entries`, `activity_log`, `message_outbox`, `attendance_records` | Abort every update: append-only tables                                                                                                                   |
| `*_branch_immutable` on `sales`, `expenses`, `deposits`, `stock_counts`                                                                                                 | Abort an update that changes `branch_id`                                                                                                                 |
| `*_protected_row` on `branches`, `users`                                                                                                                                | Abort an update that changes `is_active` while `OLD.is_protected = 1`                                                                                    |
| `*_no_delete` on every resettable table                                                                                                                                 | Abort a delete unless `(SELECT reset_in_progress FROM demo_state) = 1`                                                                                   |

### 6.5 The guarded decrement, restated for branches

The one piece of concurrency control the product depends on (FR-16, NFR-4):

```sql
UPDATE product_stock
   SET quantity_on_hand = quantity_on_hand - :quantity, updated_at = :now
 WHERE branch_id = :branchId AND product_id = :productId
   AND quantity_on_hand >= :quantity;
```

- Zero rows changed means either insufficient stock at **that** branch or no balance row, and both
  are reported as `insufficient_stock` with the branch's available quantity; the service collects
  every failing line, then throws, and the whole transaction rolls back (nothing partial, FR-10).
- `CHECK (quantity_on_hand >= 0)` on the column is the backstop if a code path forgets the
  condition. An increment uses the same statement with a positive delta and the condition
  `quantity_on_hand + :delta >= 0`, so one function serves both directions.
- The same statement shape guards `supply_stock.quantity_on_hand` (distribution and adjustment)
  and `petty_cash_accounts.balance_amount` (an expense paid from petty cash). Three balances, one
  pattern, one test helper.
- **Concurrency test (NFR-4), restated:** 20 worker threads, each with its own connection to one
  file, sell the last unit of one product **at one branch** → exactly one 201 and the balance is 0;
  with 5 units → exactly five; `product_stock` equals its ledger afterwards. A second case runs 20
  workers against the **same product at four different branches** → each branch's last unit sells
  exactly once and no branch's balance is affected by another's. A third case fires the same sale
  id from 20 workers → one sale. A fourth distributes the last central unit of one supply item from
  20 workers → exactly one distribution succeeds.

### 6.6 Concurrency and idempotency

Unchanged in mechanism from revision 1 and ADR 0006:

1. **One writer at a time.** Every write use case is one `BEGIN IMMEDIATE` transaction. The data
   layer is synchronous; no `await` may appear inside a transaction function (ESLint forbids
   `async` in `repository.ts` and in transaction callbacks).
2. **Conditional updates** for every balance and every status transition (§6.5, §6.4).
3. **Constraint backstops:** column CHECKs, the partial unique indexes, and the triggers.
4. **Idempotency, generalised.** Every endpoint that creates a record takes a client-generated
   UUID `id` in the body, which becomes the primary key. The transaction first selects by that id
   and returns the stored record with `200` if it exists; otherwise it creates it and answers
   `201`. This now covers sales, stock movements, distributions, stock counts, expenses, deposits,
   attendance records, notes and promos. Decisions (void, deposit decide, count settle, note read)
   are naturally idempotent through their guarded status transition, which answers `409` the second
   time.

`completeSale(input, actor, scope, clock)` inside one `BEGIN IMMEDIATE` transaction:

1. Select the sale by `input.id`; found → return it with `replayed: true`.
2. Read `visitor_counters` for `sales`; at the cap → `sales_cap_reached`.
3. Read the branch: missing or inactive → `branch_inactive`; take `tax_enabled`, `tax_rate_percent`.
4. Load the products of the lines with their category names, prices and HPP.
5. Any product missing or inactive, any `unitPriceAmount` different from the current price, the
   expected tax rate different from the branch's, or the recomputed total different from
   `expected.totalAmount` → `cart_outdated`.
6. If a promo was claimed: read it with `promo_branches` and the current claim count; inactive,
   outside its period, not for this branch, or at its limit → `promo_refused` naming the reason.
7. Validate the payment against the recomputed total.
8. Guarded decrement for each tracked line at this branch; any failure → `insufficient_stock`.
9. Take the branch and date sequence; insert `sales`, `sale_items` (with the HPP snapshot), one
   movement per tracked line, the `promo_claims` row; increment the `sales` and, if claimed,
   `promo_claims` counters; append one `activity_log` row.

Outcomes: two staff selling the last unit at the same branch — the first transaction to take the
write lock commits, the second's conditional update changes zero rows and it rolls back
(`insufficient_stock`); exactly one succeeds. Two staff at different branches selling their own
last unit — both succeed, because the predicate names the branch. Double submit — the second
request finds the committed sale in step 1 and answers `200`.

### 6.7 Hand-off to database-engineer

What database-engineer owns: the column types, the exact CHECK expressions, the generated SQL, the
Drizzle schema module, and `apps/pos/docs/database.md`. The entities, keys, uniqueness, indexes,
invariants and transitions above are the input, not a suggestion.

**Migration path from the current schema: one new baseline, not an ALTER chain.**

1. Delete the contents of `apps/pos/drizzle/` and regenerate `0000_r2_baseline.sql` plus the
   custom `0001_r2_triggers.sql`. This is safe **only** because the database file is deleted and
   rebuilt at every start (ADR 0006): there is no deployed data to preserve anywhere, so there is
   nothing to migrate and nothing to back up.
2. It is also close to necessary: revision 2 adds `NOT NULL branch_id` to `sales`, drops
   `products.stock_on_hand`, replaces table-level CHECK expressions on `sales`, and changes
   `sale_sequences`' primary key. SQLite cannot alter a CHECK or drop a column that a CHECK
   mentions, so each of those would be a twelve-step table rebuild. A baseline is smaller, is
   reviewable in one read, and matches how the application already starts: 32 tables created once.
3. A later slice that only **adds** tables adds a migration (`0002_…`) rather than regenerating.
   A slice that changes an existing table regenerates the baseline again. The rule is in the
   README so it is not re-litigated per slice.
4. Deliver with the schema: the three invariant queries (P, S, C) as exported functions, the
   reset's delete order (children before parents: movement and line tables → claims, counts,
   deposits, expenses, petty-cash entries, attendance, notes → sales → promos, products,
   categories, supply items → users → branches, with `activity_log` and `message_outbox` before
   `users`), and a test per CHECK and per trigger that proves the rejection.
5. Volumes and access patterns for the choices above: 4–8 branches; 5–24 accounts; 36–200
   products; 12–100 supply items; 1.600 balance rows; about 13.000 sales and 28.000 lines in a
   cycle; about 14.000 movement rows; about 2.600 count lines; about 16.000 log rows; reads are
   overwhelmingly (a) one branch over one date, (b) all branches over a date range, (c) one record
   by id. Writes are single-row bursts of at most a few dozen rows per transaction.
6. **Where the storage choice stops holding (NFR-17).** At the PRD's growth figure — 100.000
   transactions and 1.000.000 movements — the file reaches an estimated 300–500 MB and the report
   queries, which run synchronously on the server's only thread, would no longer meet NFR-2 at the
   95th percentile; the ledger window functions are the first to go. The practical ceiling of this
   design is roughly 100.000–150.000 sales **in one cycle**, which the hourly reset and the FR-34
   caps make unreachable. The real triggers for moving to PostgreSQL are ADR 0006's: data must
   survive a restart, a second instance is needed, or another application needs concurrent access.
   This is an estimate from the measured revision 1 figures scaled by row count; it has not been
   measured.

## 7. API

Style is unchanged (ADR 0005): pages are Server Components that call a feature's `queries.ts`
directly, and every mutation plus the one read the checkout repeats is a JSON route handler under
`/api/v1`. `backend-engineer` expands §7.2 into `apps/pos/docs/api.md`.

### 7.1 Conventions

Everything in revision 1's conventions holds and is already implemented: JSON only, camelCase, a
16 KB streamed body limit, integer rupiah in `…Amount`, ISO instants, `YYYY-MM-DD` business dates,
the single error shape with `fields` reason codes, `Cache-Control: no-store`, `X-Request-Id`,
`X-Demo-Reset-At`, `X-Demo-Next-Reset-At`, `Retry-After` on 429, and the handler order
request id → body size → Origin → session → role → rate limit → path ids → body schema → handler.
Revision 2 adds four rules:

1. **Actor loading.** After the session is opened, the wrapper loads the actor from the database
   (§8.2). A missing, inactive or branch-inactive account answers `401 session_invalid`, never
   `403`, so a deactivated staff session stops working at the next request (FR-40).
2. **Write-branch resolution.** Every create or decide endpoint on a branch-owned record resolves
   its branch with `resolveWriteBranch(actor, body.branchId)` (§8.3). Staff may omit it or send
   their own; another branch answers `404`. The owner must send it.
3. **Read scope.** Every list or detail endpoint and every page resolves `BranchScope` the same
   way and passes it to the query. A record outside the scope answers `404`, never `403` (FR-41).
4. **One non-JSON response.** `GET /api/v1/reports/transactions.csv` answers `text/csv; charset=utf-8`
   with `Content-Disposition: attachment`. It is a read, owner-only, and in the `reads` bucket.

New error codes, added to revision 1's list:

| Status | Code                                                                                            | When                                                                        |
| ------ | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| 401    | `session_invalid`                                                                               | The account behind the session is gone, inactive, or its branch is inactive |
| 409    | `branch_inactive`                                                                               | The target branch accepts no new record (FR-38)                             |
| 409    | `branch_not_empty`                                                                              | Delete refused: the branch has records (FR-38)                              |
| 409    | `branch_protected`                                                                              | A seeded branch may not be deactivated or deleted                           |
| 409    | `account_protected`                                                                             | A seeded account may not be deactivated                                     |
| 409    | `promo_refused`                                                                                 | Outside the period, not for this branch, inactive, or at its claim limit    |
| 409    | `promo_has_claims`                                                                              | A promo with a claim may be deactivated but not edited (FR-55)              |
| 409    | `insufficient_stock`                                                                            | Branch, central or petty-cash balance too low; the message states it        |
| 409    | `deposit_already_decided`, `count_already_settled`, `expense_already_void`, `sale_already_void` | A guarded status transition changed zero rows                               |
| 409    | `expected_cash_changed`                                                                         | The FR-50 figure moved between render and decision (flow 3 3c)              |
| 409    | `already_clocked_in`                                                                            | A second clock-in for the same staff member, date and kind (FR-53)          |
| 409    | `count_already_open`                                                                            | A count is already pending for this branch and business date                |
| 409    | `deposit_already_open`                                                                          | A deposit is already submitted or confirmed for this branch and date        |
| 409    | `sale_number_exhausted`                                                                         | The branch and date counter passed 99.999 (unreachable in practice)         |
| 429    | `<area>_cap_reached`                                                                            | One of the per-area caps of §10.3                                           |

### 7.2 Surface

Roles: **A** anonymous, **S** staff, **O** owner. "Scope" says where the branch comes from:
_session_ (staff) / _body_ (owner) / _both_ (resolved per §8.3). Buckets are the four of §10.2.

| Operation                     | Method and path                                            | Role | Scope   | Request (brief)                                                                                                            | Success                                                                                         | Bucket    | FR                   |
| ----------------------------- | ---------------------------------------------------------- | ---- | ------- | -------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | --------- | -------------------- |
| Sign in                       | `POST /api/v1/auth/sign-in`                                | A    | —       | `{ signInName, password }`                                                                                                 | `200 { role, displayName, branch, redirectTo }`                                                 | `signin`  | FR-1, FR-3           |
| Sign out                      | `POST /api/v1/auth/sign-out`                               | S, O | —       | —                                                                                                                          | `204`                                                                                           | —         | FR-3                 |
| Set language                  | `POST /api/v1/locale`                                      | A    | —       | `{ locale }`                                                                                                               | `204`                                                                                           | —         | NFR-9                |
| Checkout catalogue            | `GET /api/v1/catalog[?branchId=]`                          | S, O | both    | —                                                                                                                          | `200 { branch, businessDate, tax, categories, products[], activePromos[] }` — **no cost field** | `reads`   | FR-4, FR-6, FR-56    |
| Complete a sale               | `POST /api/v1/sales`                                       | S, O | both    | `{ id, branchId?, items[1..50], discount \| null, promo: { promoId } \| null, payment, expected }`                         | `201 { sale }`; replay `200`                                                                    | `sales`   | FR-5 to FR-20, FR-56 |
| Void a sale                   | `POST /api/v1/sales/{id}/void`                             | O    | record  | `{ reason }`                                                                                                               | `200 { sale }`                                                                                  | `changes` | FR-28, FR-29         |
| Create a branch               | `POST /api/v1/branches`                                    | O    | body    | `{ id, code, name, city, taxEnabled, taxRatePercent }`                                                                     | `201 { branch }`                                                                                | `changes` | FR-38                |
| Edit or deactivate a branch   | `PATCH /api/v1/branches/{id}`                              | O    | record  | Any of `{ name, city, isActive, taxEnabled, taxRatePercent }`                                                              | `200 { branch }`                                                                                | `changes` | FR-38, FR-36         |
| Delete an empty branch        | `DELETE /api/v1/branches/{id}`                             | O    | record  | —                                                                                                                          | `204`                                                                                           | `changes` | FR-38                |
| Create a staff account        | `POST /api/v1/staff`                                       | O    | body    | `{ id, displayName, signInName, branchId, password }`                                                                      | `201 { account }`                                                                               | `changes` | FR-40                |
| Move or deactivate an account | `PATCH /api/v1/staff/{id}`                                 | O    | record  | Any of `{ displayName, branchId, isActive }`                                                                               | `200 { account }`                                                                               | `changes` | FR-40                |
| Create a product              | `POST /api/v1/products`                                    | O    | —       | `{ id, name, sku, categoryId, priceAmount, hppAmount, trackStock, lowStockThreshold, isActive }`                           | `201 { product }`                                                                               | `changes` | FR-21, FR-42         |
| Edit a product                | `PATCH /api/v1/products/{id}`                              | O    | —       | Any of the above except `trackStock`                                                                                       | `200 { product }`                                                                               | `changes` | FR-21, FR-42         |
| Set a recipe                  | `PUT /api/v1/products/{id}/recipe`                         | O    | —       | `{ hppSource, components: [{ supplyItemId, quantityPerUnit }] }`                                                           | `200 { product, derivedHppAmount }`                                                             | `changes` | FR-43, FR-44         |
| Categories                    | `POST`, `PATCH /{id}`, `DELETE /{id}` `/api/v1/categories` | O    | —       | `{ name }`                                                                                                                 | `201`/`200`/`204`                                                                               | `changes` | FR-22                |
| Supply items                  | `POST`, `PATCH /{id}` `/api/v1/supply-items`               | O    | —       | `{ id, name, unit, costPerUnitAmount, lowStockThreshold, isActive }`                                                       | `201`/`200`                                                                                     | `changes` | FR-45                |
| Product stock entry           | `POST /api/v1/product-stock-movements`                     | O    | body    | `{ id, branchId, productId, type: 'stock_in' \| 'adjustment', direction?, quantity, reason? }`                             | `201 { movement, quantityOnHand }`; replay `200`                                                | `changes` | FR-25                |
| Supply stock entry            | `POST /api/v1/supply-stock-movements`                      | O    | body    | `{ id, location: { kind: 'central' } \| { kind: 'branch', branchId }, supplyItemId, type, direction?, quantity, reason? }` | `201 { movement, quantityOnHand }`                                                              | `changes` | FR-25                |
| Distribute supplies           | `POST /api/v1/distributions`                               | O    | body    | `{ id, branchId, direction: 'to_branch' \| 'to_central', lines: [{ supplyItemId, quantity }] }`                            | `201 { distribution }`                                                                          | `changes` | FR-46                |
| Submit a daily count          | `POST /api/v1/stock-counts`                                | S    | session | `{ id, lines: [{ productId, countedQuantity }] }`                                                                          | `201 { count, variances[] }`                                                                    | `changes` | FR-47                |
| Decide a count                | `POST /api/v1/stock-counts/{id}/decide`                    | O    | record  | `{ decisions: [{ productId, decision: 'confirm' \| 'reject' }] }`                                                          | `200 { count, movements[] }`                                                                    | `changes` | FR-47                |
| Record an expense             | `POST /api/v1/expenses`                                    | S, O | both    | `{ id, branchId?, category, amount, source, note }`                                                                        | `201 { expense }`                                                                               | `changes` | FR-48, FR-49         |
| Edit an expense               | `PATCH /api/v1/expenses/{id}`                              | O    | record  | Any of `{ category, amount, source, note }`                                                                                | `200 { expense }`                                                                               | `changes` | FR-48                |
| Void an expense               | `POST /api/v1/expenses/{id}/void`                          | O    | record  | `{ reason }`                                                                                                               | `200 { expense }`                                                                               | `changes` | FR-48                |
| Top up petty cash             | `POST /api/v1/petty-cash-entries`                          | O    | body    | `{ id, branchId, amount, note }`                                                                                           | `201 { entry, balanceAmount }`                                                                  | `changes` | FR-49                |
| Submit a deposit              | `POST /api/v1/deposits`                                    | S    | session | `{ id, amount, note, surplusReason?, expectedCashAmount }`                                                                 | `201 { deposit }`                                                                               | `changes` | FR-50, FR-51         |
| Decide a deposit              | `POST /api/v1/deposits/{id}/decide`                        | O    | record  | `{ decision, rejectReason?, expectedCashAmount }`                                                                          | `200 { deposit }`                                                                               | `changes` | FR-51                |
| Clock in or out               | `POST /api/v1/attendance`                                  | S    | session | `{ id, kind, photoMarker: 'foto_simulasi' \| 'tanpa_foto' }` — **no image property exists**                                | `201 { record }`                                                                                | `changes` | FR-53, FR-54         |
| Write a note                  | `POST /api/v1/staff-notes`                                 | S    | session | `{ id, body }`                                                                                                             | `201 { note }`                                                                                  | `changes` | FR-52                |
| Mark a note read              | `POST /api/v1/staff-notes/{id}/read`                       | O    | record  | —                                                                                                                          | `200 { note }`                                                                                  | `changes` | FR-52                |
| Create a promo                | `POST /api/v1/promos`                                      | O    | body    | `{ id, name, terms, rule, startsOn, endsOn, branchIds[], maxClaims }`                                                      | `201 { promo, caption }`                                                                        | `changes` | FR-55, FR-57         |
| Deactivate a promo            | `PATCH /api/v1/promos/{id}`                                | O    | record  | `{ isActive }`, or the full body before the first claim                                                                    | `200 { promo, caption }`                                                                        | `changes` | FR-55                |
| Branch settings               | `PATCH /api/v1/settings`                                   | O    | body    | `{ businessName?, lowStockDefault? }` — tax is on the branch endpoint                                                      | `200 { settings }`                                                                              | `changes` | FR-63                |
| Transaction export            | `GET /api/v1/reports/transactions.csv`                     | O    | body    | `?from&to&branchIds`                                                                                                       | `200 text/csv`                                                                                  | `reads`   | FR-60                |
| Health                        | `GET /api/v1/health`                                       | A    | —       | —                                                                                                                          | `200 { status, lastReset }`                                                                     | —         | NFR-4                |

Notes the table cannot hold:

- There is **no** endpoint that claims a promo on its own: a claim exists only as part of a stored
  sale (FR-56), so the claim and the sale are one transaction and a claim can never dangle.
- There is **no** endpoint for the activity log or the message outbox. Both are append-only from
  other transactions and are read by owner pages. Nothing in the API can send a message.
- `insufficient_stock`, `cart_outdated` and `promo_refused` name the affected products or the
  reason in `message` and carry no structured detail; the client reloads the catalogue and derives
  the flagged lines with `reconcileCart`, so the error shape stays single (as revision 1).
- Paths that changed from revision 1: `POST /api/v1/stock-movements` becomes
  `POST /api/v1/product-stock-movements`. `/api/v1` has exactly one consumer, this application's
  own browser code, so the rename is recorded in `api.md` rather than versioned around.

### 7.3 Pages

All are GET, rendered per request, and call exactly one query function for resettable data (§11
depends on that rule). Filters, tabs and paging are URL parameters validated with Zod; an invalid
parameter renders the page's error state with a message, never a 500.

| Path                                                            | Role | Query                                                                       | FR                  |
| --------------------------------------------------------------- | ---- | --------------------------------------------------------------------------- | ------------------- |
| `/`                                                             | any  | Redirect: none → `/masuk`; staff → `/kasir`; owner → `/dasbor`              | FR-1                |
| `/masuk`                                                        | A    | `auth.listDemoAccounts()` (static constants + active flags)                 | FR-1, FR-32         |
| `/kasir`                                                        | S, O | `checkout.getCatalog(scope)`                                                | FR-4 to FR-9        |
| `/riwayat`, `/riwayat/[id]`                                     | S    | `sales.listForBranch(scope, filters)`, `sales.getForBranch(scope, id)`      | FR-27, FR-19        |
| `/stok-harian`                                                  | S    | `stock.getDailyCountSheet(scope, today)`                                    | FR-47               |
| `/pengeluaran`                                                  | S    | `cash.listBranchExpenses(scope, filters)`                                   | FR-48               |
| `/setor-kas`                                                    | S    | `cash.getDepositSheet(scope, today)`                                        | FR-50, FR-51        |
| `/klaim-promo`                                                  | S    | `promos.listActiveForBranch(scope, today)`                                  | FR-56               |
| `/absensi`                                                      | S    | `people.getAttendanceToday(scope, actor)`                                   | FR-53, FR-54        |
| `/dasbor`                                                       | O    | `reports.getDashboard(today)`                                               | FR-31               |
| `/laporan`                                                      | O    | `reports.getReport({ from, to, branchIds })`                                | FR-30, FR-58, FR-59 |
| `/transaksi`, `/transaksi/[id]`                                 | O    | `sales.list(scope, filters)`, `sales.get(id)` + void action                 | FR-27, FR-28        |
| `/produk`, `/produk/baru`, `/produk/[id]`, `/produk/[id]/resep` | O    | `catalog.listProducts()`, `catalog.getProduct(id)`, `catalog.getRecipe(id)` | FR-21, FR-43        |
| `/bahan`, `/bahan/[id]`                                         | O    | `catalog.listSupplyItems()`, `catalog.getSupplyItem(id)`                    | FR-45               |
| `/monitor-stok`                                                 | O    | `stock.getMonitor()` — central and every branch, lowest first               | FR-26               |
| `/monitor-stok/[branchId]/[productId]`                          | O    | `stock.getProductCard(branchId, productId, page)`                           | FR-26               |
| `/monitor-stok/pusat/[supplyItemId]`                            | O    | `supply.getSupplyCard(location, itemId, page)`                              | FR-26               |
| `/distribusi/baru`, `/distribusi/[id]`                          | O    | `supply.getDistributionSheet()`, `supply.getDistribution(id)`               | FR-46               |
| `/petty-cash`                                                   | O    | `cash.getPettyCash(scope)`                                                  | FR-49               |
| `/setoran-kas`, `/setoran-kas/[id]`                             | O    | `cash.listDeposits(filters)`, `cash.getDepositDecision(id)`                 | FR-51               |
| `/kelola-pengeluaran`                                           | O    | `cash.listExpenses(scope, filters)`                                         | FR-48               |
| `/catatan-karyawan`                                             | O    | `people.listNotes(scope, filters)`                                          | FR-52               |
| `/absensi-karyawan`                                             | O    | `people.listAttendance(scope, filters)`                                     | FR-53               |
| `/kelola-staff`, `/kelola-staff/baru`, `/kelola-staff/[id]`     | O    | `staff.listAccounts()`, `staff.getAccount(id)`                              | FR-40               |
| `/kelola-cabang`, `/kelola-cabang/baru`, `/kelola-cabang/[id]`  | O    | `branches.list()`, `branches.get(id)`                                       | FR-38               |
| `/promo`, `/promo/baru`, `/promo/[id]`                          | O    | `promos.list()`, `promos.get(id)` with the caption and claim report         | FR-55 to FR-57      |
| `/kelola-data`                                                  | O    | None; the export form and the FR-62 statement                               | FR-60, FR-62        |
| `/log-aktivitas`                                                | O    | `activity.list(filters, page)`                                              | FR-61               |
| `/pengaturan`                                                   | O    | `settings.get()` — business settings and the read-only integration list     | FR-63               |
| `/pengaturan/pesan`                                             | O    | `outbox.list(filters, page)`                                                | FR-64               |
| `/tidak-diizinkan`, `/tidak-ditemukan`                          | S, O | None                                                                        | FR-2, FR-41         |

Staff reach 8 pages and the owner 29. Staff have one page more than the six menus the owner listed,
because FR-53 gives the clock-in to staff; the grouping and naming of the menus is the
ui-ux-designer's decision (PRD assumption 12).

## 8. Authentication and authorisation

This section is the hinge of BR-5, FR-41, NFR-12 and NFR-13, and is recorded as ADR 0010.

### 8.1 Accounts

Five seeded accounts: one owner and one staff account per seeded branch (4 branches, one of them
deactivated along with its staff account, so the inactive state is visible). Sign-in names use
`example.com`; the passwords are public by design (D1) and are constants in
`src/features/auth/demo-accounts.ts`, shown on the sign-in page and in the README, stored only as
bcrypt hashes computed at boot. Seeded rows carry `is_protected = 1`.

The owner may create up to 24 accounts in total (FR-34). Visitor-created accounts and their
passwords are also stored as hashes, vanish at the next reset, and cannot be given the owner role
(the partial unique index on `role` makes a second owner impossible). There is still no
registration, password reset or self-service password change (FR-1).

### 8.2 Session and the actor

The sealed cookie is unchanged: `{ userId, role, issuedAt, refreshedAt }`, `__Host-pos_session`
over HTTPS, `HttpOnly`, `SameSite=Lax`, seal `ttl` 4 hours, re-sealed when older than 5 minutes,
absolute lifetime 24 hours (QA finding L-5), one secret in `SESSION_SECRET`.

**The branch is deliberately not in the cookie.** A sealed cookie cannot be revoked, and FR-40
requires that moving a staff member changes what they can read "from the next request" and that a
deactivated account's existing session stops working at the next request. So every request loads
the actor:

```ts
// lib/actor.ts
type Actor = {
  userId: string;
  role: 'owner' | 'staff';
  displayName: string;
  branchId: string | null; // null only for the owner
  branchName: string | null;
};
function loadActor(executor: Executor, session: SessionData): Actor; // throws session_invalid
```

`loadActor` is one primary-key read plus one join to `branches`. It throws `session_invalid` when
the row is missing, when `is_active = 0`, when the role differs from the cookie's (it never changes
in practice, so a difference means a forged or stale seal), or when a staff member's branch is
inactive. The API wrapper maps that to `401`; pages redirect to `/masuk?alasan=sesi-tidak-valid`.
Cost: one indexed row read per request against a synchronous local database — the same order as
the session unseal.

`proxy.ts` keeps using the cookie's role only, for redirects and status codes on pages, because
Next.js requires the proxy to share no module state with render code and therefore no database
connection. It cannot grant anything: the server re-reads the actor behind every page and endpoint.

### 8.3 Branch scope

```ts
// lib/scope.ts
type BranchScope = { kind: 'all' } | { kind: 'one'; branchId: string };
function resolveReadScope(
  actor: Actor,
  requested: string | string[] | null,
): BranchScope | NotFound;
function resolveWriteBranch(actor: Actor, requested: string | null): string | NotFound | Invalid;
```

| Actor | `resolveReadScope`                                                                                | `resolveWriteBranch`                                                                          |
| ----- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Staff | Always `{ kind: 'one', branchId: actor.branchId }`. A request naming another branch answers `404` | `actor.branchId`. A body naming another branch answers `404`                                  |
| Owner | The requested branch, several branches, or `{ kind: 'all' }` when none is named                   | The named branch; `422` when missing, `404` when unknown, `409 branch_inactive` when inactive |

**Rule S, stated so it can be tested.** Every repository function that reads or writes a
branch-owned table takes `scope: BranchScope` (reads) or `branchId: string` (writes) as the
parameter after the executor, and adds the `branch_id` predicate itself. No caller may build that
predicate. Three tests enforce it:

1. **Signature test.** A test imports every `features/*/repository.ts`, and for each exported
   function whose name is listed in that feature's `BRANCH_OWNED_READS` / `BRANCH_OWNED_WRITES`
   constant, asserts the parameter name and type. A function added to a branch-owned table without
   an entry fails the existing route walk (below).
2. **Isolation test (NFR-12).** The route registry in `lib/route-policy.ts` gains, per route, the
   fixture kind it needs. One test drives **every** page and endpoint in the application twice:
   with a staff session of branch A against a record of branch B (expect `404`, and no branch-B
   string in the body), and with a staff session against every owner-only route (expect `403` for
   endpoints, a redirect or the not-permitted page for pages, and no owner data in the body). A
   route missing from the registry fails the test, so the coverage is complete rather than sampled.
3. **Write test.** For every staff write endpoint, a body naming branch B answers `404` and stores
   nothing; a body with no branch stores the record at branch A.

### 8.4 Cost confidentiality

Four mechanisms, in order of strength:

1. **No shape has the field.** `CatalogProduct`, `SaleForStaff`, `ReceiptView`, `BranchStockRow`,
   `DailyCountRow`, `ExpenseView`, `DepositView`, `AttendanceView`, `NoteView`, `PromoForStaff` are
   declared without any cost property. The checkout catalogue carries no HPP **for any role**,
   including the owner, because Kasir has no use for it. Adding a cost figure to a staff response
   therefore requires changing a type that owner code does not share.
2. **Queries select columns explicitly.** No `SELECT *` and no row spread into a response. Only
   `features/reports` and `features/catalog` may name `hpp_amount` or `cost_per_unit_amount`
   (module rule 7, §4), and every route they serve with those columns is `access: ['owner']`.
3. **The NFR-13 test, stated as an invariant.** `COST_TOKENS` is a constant list of the property
   names (`hppAmount`, `costAmount`, `costOfGoodsAmount`, `grossProfitAmount`, `marginPercent`,
   `netResultAmount`, `costPerUnitAmount`) and of the catalogue keys for their labels in both
   languages. One test walks every staff-reachable page and endpoint from the route registry, in
   `id` and in `en`, and asserts that no response body, rendered page, print stylesheet output or
   export contains any `COST_TOKENS` entry **or** any of the seeded HPP values that are not also a
   selling price. It runs over every route, not a sample (NFR-13).
4. **403 versus 404.** Owner-only routes answer `403 forbidden`; a record of another branch answers
   `404 not_found` (FR-41), so a staff session cannot learn that a record exists elsewhere.

### 8.5 Permission matrix

`domain/permissions.ts`, one constant. Roles are `owner` and `staff`; `cashier` is removed from the
enum, the route policy, both catalogues and the tests. Every permission a staff account holds is
additionally scoped to its branch by §8.3.

| Operation                                                            | Anonymous | Staff                   | Owner                   |
| -------------------------------------------------------------------- | --------- | ----------------------- | ----------------------- |
| Sign-in page, language, health                                       | yes       | yes                     | yes                     |
| Sign out                                                             | —         | yes                     | yes                     |
| Kasir: catalogue, order, complete a sale                             | no        | own branch              | any branch              |
| Transaction history and detail, receipt, print                       | no        | own branch              | any branch              |
| Void a transaction                                                   | no        | no (403)                | yes                     |
| Daily stock count: submit                                            | no        | own branch              | no (the owner confirms) |
| Daily stock count: confirm or reject a variance                      | no        | no (403)                | yes                     |
| Branch stock balances: view                                          | no        | own branch, no cost     | all, with central       |
| Stock-in, adjustment, distribution, central stock                    | no        | no (403)                | yes                     |
| Products, prices, HPP, recipes, categories, supply items             | no        | no (403)                | yes                     |
| Expenses: record                                                     | no        | own branch              | any branch              |
| Expenses: edit, void, see all branches                               | no        | no (403)                | yes                     |
| Petty cash: read own balance and ledger                              | no        | own branch              | all                     |
| Petty cash: top up                                                   | no        | no (403)                | yes                     |
| Deposit: submit                                                      | no        | own branch              | no                      |
| Deposit: confirm or reject                                           | no        | no (403)                | yes                     |
| Attendance: clock in and out                                         | no        | own, own branch         | no                      |
| Attendance: monitor                                                  | no        | own records only        | all                     |
| Staff notes: write                                                   | no        | own branch              | no                      |
| Staff notes: read all, mark read                                     | no        | own branch, cannot mark | yes                     |
| Promos: read terms active today                                      | no        | own branch              | all                     |
| Promos: create, deactivate, caption, claim report                    | no        | no (403)                | yes                     |
| Dashboard, reports, margin, CSV export                               | no        | **no (403)**            | yes                     |
| Activity log, message outbox                                         | no        | **no (403)**            | yes                     |
| Branches, staff accounts, settings                                   | no        | no (403)                | yes                     |
| Change another account's password, delete any record, send a message | no        | no                      | no                      |

Enforcement is unchanged in shape from revision 1 and has three places, the second being the
authority: `proxy.ts` for page redirects and status codes; `requirePageSession(permission)` and the
`access` list of `defineRoute` for the decision; the service and repository for record-level scope,
which answers `404`. A test walks `src/app` and fails when a page or handler is missing from
`route-policy.ts` or from the permission tests.

## 9. Calculation rules as pure functions

All in `src/domain/`, no I/O, used unchanged by the browser and the server. Revision 1's
signatures (`divideRoundHalfUp`, `percentOf`, `lineTotal`, `subtotal`, `validateDiscount`,
`discountAmount`, `taxAmount`, `calculateSale`, `validatePayment`, `cashShortfall`,
`quickCashAmounts`, `averageSale`, `businessDateOf`, `businessDateBounds`, `addDays`,
`validateReportRange`, `lastResetBoundary`, `nextResetAt`, `isLowStock`, `cartReducer`,
`reconcileCart`, `formatRupiah`, `formatDate`, `formatTime`, `can`) all stand. New and changed:

```ts
// money.ts
type Rupiah = number; // non-negative safe integer
type SignedRupiah = number; // may be negative: expected cash, variance, petty-cash delta

// sale.ts  (changed)
type SaleReduction =
  | { kind: 'discount'; discount: Discount }
  | { kind: 'promo'; promoId: string; rule: PromoRule }
  | null; // FR-7: a discount or a promo, never both
function calculateSale(input: {
  lines: { unitPriceAmount: Rupiah; quantity: number }[];
  reduction: SaleReduction;
  tax: TaxSetting; // now the branch's setting
}): SaleTotals; // FR-11 to FR-14; SaleTotals gains promoDiscountAmount

// cost.ts  (new)
function lineCost(hppAmount: Rupiah, quantity: number): Rupiah; // FR-58
function costOfGoods(lines: { hppAmount: Rupiah; quantity: number }[]): Rupiah;
function grossProfit(netSalesAmount: Rupiah, costOfGoodsAmount: Rupiah): SignedRupiah;
/** Tenths of a percent, half up, from whole-rupiah figures. null when net sales is 0. */
function marginTenths(grossProfitAmount: SignedRupiah, netSalesAmount: Rupiah): number | null;
function netResult(grossProfitAmount: SignedRupiah, expensesAmount: Rupiah): SignedRupiah; // FR-59
function recipeHpp(components: { quantityPerUnit: number; costPerUnitAmount: Rupiah }[]): Rupiah; // FR-43

// cash.ts  (new)
function expectedCash(cashSalesAmount: Rupiah, tillExpensesAmount: Rupiah): SignedRupiah; // FR-50
function depositVariance(depositedAmount: Rupiah, expectedCashAmount: SignedRupiah): SignedRupiah;
function requiresSurplusReason(depositedAmount: Rupiah, cashSalesAmount: Rupiah): boolean; // flow 2 4b
function pettyCashAfter(balanceAmount: Rupiah, delta: SignedRupiah): Rupiah | 'below_zero'; // FR-49

// promo.ts  (new)
function isPromoClaimable(
  promo: Promo,
  branchId: string,
  today: BusinessDate,
  claims: number,
):
  | { ok: true }
  | { ok: false; reason: 'inactive' | 'outside_period' | 'other_branch' | 'limit_reached' }; // FR-56
function promoDiscount(rule: PromoRule, subtotalAmount: Rupiah): Rupiah; // FR-12
function promoCaption(promo: Promo, branchNames: string[], locale: Locale): string; // FR-57

// branch.ts  (new)
function normaliseBranchCode(input: string): string; // trim, upper-case
function formatTransactionNumber(code: string, date: BusinessDate, sequence: number): string;
// 'DAG-261126-0001'; four digits, more when the counter passes 9.999

// stock.ts  (changed)
function stockDelta(entry: StockEntryInput): number; // unchanged shape, now used for both ledgers
function countVariance(countedQuantity: number, recordedQuantity: number): number; // FR-47
```

`marginTenths` is `divideRoundHalfUp(grossProfit * 1000, netSales)` and is formatted as `46,7%` /
`46.7%`; `null` renders as an em dash (FR-58). The PRD's two worked examples are the first two
tests: FR-14 (subtotal 53.000 → total 50.006, change 49.994) and FR-58 (net 45.050, cost of goods
24.000, gross profit 21.050, margin 46,7%). Rounding happens only in `divideRoundHalfUp`; no other
function divides.

`recipeHpp` sums whole-rupiah products of integers, so its rounding is a no-op; a cost below Rp 1
per unit cannot be expressed, and the seed therefore chooses units whose cost is at least Rp 1
(for example milk at Rp 18 per millilitre, beans at Rp 150 per gram).

Time: every function that needs "now" receives it. Server code obtains it from `lib/clock.ts`,
which tests replace with a fixed clock.

## 10. Security design

General rules: `.claude/rules/security.md`. Every control the deployed build has stays: server-side
authorisation on every request, the exact-Origin and `Sec-Fetch-Site` check, the JSON content type,
the streamed 16 KB body limit, Caddy's 64 KB limit, the per-address and shared sign-in limits, the
24-hour absolute session lifetime, the nonce CSP without `unsafe-inline`, the frame, sniff,
referrer and robots headers, `/_next/image` answering 404, the read-only container root filesystem,
and 404 for another scope's record. None of the QA or security fixes (D-1 to D-3, M-1 to M-3, L-1,
L-3, L-5, L-6) is undone.

### 10.1 Abuse model, revised

The passwords are public, so every visitor is an owner. Revision 2 adds four threats:

| Threat                                                                                                                                            | Control                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A visitor acting as owner **locks others out** by deactivating a branch or an account                                                             | Seeded branches and accounts are `is_protected`: their `is_active` cannot be changed and they cannot be deleted (`409`), enforced in the service and by a trigger. Visitor-created ones vanish at the reset. This closes security finding L-2 for the lock-out case; the shared-cap case stays as accepted in §10.3 |
| **Offensive free text** reaches more places: branch names, staff display names, expense notes, note bodies, promo names and terms, reject reasons | The FR-23 character allow-list and a length limit on every one of them, in Zod and as a CHECK; rendered as text by React; hourly reset; `noindex`. Free-text fields are now 9 instead of 2, which is the accepted cost of the feature set (finding L-4 stays open)                                                  |
| A visitor **creates an owner account** or escalates a staff account                                                                               | `role` is not in any request schema; the partial unique index allows exactly one owner row; `POST /api/v1/staff` always writes `role = 'staff'`                                                                                                                                                                     |
| The **camera** permission is a new browser capability on a public page                                                                            | `getUserMedia` is called only from the attendance page, after an explicit press, and the page states what happens before the permission prompt. `Permissions-Policy` allows `camera=(self)` on `/absensi` only (§13.3). Nothing is captured, so nothing can be uploaded                                             |

Unchanged threats and controls: row flooding (caps, §10.3), request flooding (buckets, §10.2, plus
the 1-CPU, 640 MB container), CSRF (the three layers of revision 1), script injection (nonce CSP,
no `dangerouslySetInnerHTML`, no third-party script), clickjacking (`frame-ancestors 'none'`), fake
payment proof (no scannable code, simulation text on every receipt).

### 10.2 Rate-limit buckets

FR-34 fixes four figures per client address, and revision 2 keeps exactly four buckets. Splitting
`changes` into one bucket per feature area was considered and rejected: with seven areas at 30 a
minute each, a single client could make 210 changes a minute, which is seven times what FR-34
allows. Isolation between areas is provided instead by the per-area **caps** below, which no area
can exhaust on another's behalf.

| Bucket    | Per client per minute | Applies to                                                                 |
| --------- | --------------------- | -------------------------------------------------------------------------- |
| `signin`  | 10 (plus 60 shared)   | `POST /auth/sign-in`, every attempt, counted before any password is hashed |
| `sales`   | 20                    | `POST /sales`, every attempt including replays                             |
| `changes` | 30                    | Every other non-GET endpoint except sign-out and the language cookie       |
| `reads`   | 300                   | Page renders (in `requirePageSession`), `GET /catalog`, and the CSV export |

The CSV export is the heaviest read in the application (up to 13.000 rows joined to their lines).
It is owner-only and in the `reads` bucket; if measurement in slice 6 shows one client can hold a
CPU core with it, the response becomes a `ReadableStream` and the export gets its own bucket of 10
a minute. That is the one place where a fifth bucket is pre-authorised.

### 10.3 Per-area caps between resets

`visitor_counters`, one row per area, incremented inside the creating transaction, with
`CHECK (used_count <= cap_count)` as the backstop and `429 <area>_cap_reached` with `Retry-After`
set to the seconds until the next reset.

| Area             | Cap   | Counts                                                                                                                                                                          | Source                                                                       |
| ---------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `sales`          | 2.000 | One per completed sale (not replays)                                                                                                                                            | FR-34                                                                        |
| `stock_entries`  | 2.000 | One per owner stock movement: stock-in, adjustment, each distribution line, each confirmed count variance. Sale and void movements are not counted; the `sales` cap bounds them | FR-34                                                                        |
| `products`       | 200   | One per created product                                                                                                                                                         | FR-34                                                                        |
| `categories`     | 30    | One per created category                                                                                                                                                        | FR-34                                                                        |
| `branches`       | 8     | One per created branch; seeded branches are included in the total                                                                                                               | FR-34                                                                        |
| `staff_accounts` | 24    | One per created account; seeded accounts are included                                                                                                                           | FR-34                                                                        |
| `expenses`       | 500   | One per expense                                                                                                                                                                 | FR-34                                                                        |
| `deposits`       | 200   | One per submitted deposit                                                                                                                                                       | FR-34                                                                        |
| `attendance`     | 500   | One per clock-in or clock-out                                                                                                                                                   | FR-34                                                                        |
| `notes`          | 200   | One per note                                                                                                                                                                    | FR-34                                                                        |
| `promos`         | 50    | One per promo                                                                                                                                                                   | FR-34                                                                        |
| `promo_claims`   | 2.000 | One per claim                                                                                                                                                                   | FR-34                                                                        |
| `supply_items`   | 100   | One per supply item                                                                                                                                                             | Added here; FR-34 does not list it and the recipe screen makes creation easy |
| `stock_counts`   | 200   | One per submitted count (its lines are bounded by the product count)                                                                                                            | Added here, for the same reason                                              |

A visitor can still consume a shared cap and spoil the demo for the next visitor until the reset
(security finding L-2, accepted by the PRD owner, restated here as unchanged). What revision 2 adds
is that doing so in one area leaves the other thirteen untouched, and that no visitor can remove a
seeded branch, account or product from under another.

### 10.4 The four simulated integrations

Each one is modelled so the simulation is visible in the data, not only in a label (ADR 0009).

**1. WhatsApp through Fonnte → a stored outbox that nothing reads.**

`message_outbox` rows are appended inside the same transaction as the event that causes them, so
the outbox cannot disagree with the data. `status` is a column whose CHECK admits exactly one
value, `not_sent`: the schema is incapable of recording a send. Seven events, from PRD open
decision (c):

| Event                      | Recipient    | Appended by                                                             |
| -------------------------- | ------------ | ----------------------------------------------------------------------- |
| `deposit_submitted`        | owner        | `cash.submitDeposit`                                                    |
| `deposit_decided`          | branch staff | `cash.decideDeposit`                                                    |
| `daily_closing`            | owner        | The seed only (a per-branch daily summary for each past date)           |
| `stock_variance_submitted` | owner        | `stock.submitCount` when any line differs                               |
| `transaction_voided`       | branch staff | `sales.voidSale`                                                        |
| `promo_limit_reached`      | owner        | `checkout.completeSale` when the claim that just succeeded was the last |
| `no_clock_in`              | owner        | The seed only (the one seeded date with a missing clock-in)             |

`recipient_label` holds a role and a branch name ("Staf Cabang Dago"), never a phone number: no
column in the application can hold one, so NFR-7 cannot be violated by configuration. The message
text is rendered from the catalogue at append time in the actor's language and stored, so the owner
sees exactly what would have been sent. `/pengaturan/pesan` lists them newest first with a
persistent "Simulasi — tidak dikirim / Simulated — not sent" marker on the page and on every row.
Nothing in the API can create or send a message, and module rule 6 (§4) forbids any outbound call
from server code.

**2. Attendance photograph → a browser-only preview and a marker.**

No table in the schema has an image column; no request schema has an image property; the
`photo_marker` enumeration has exactly two values, `foto_simulasi` and `tanpa_foto`. The flow:
the page states, before the permission prompt, that the preview stays on the device and that no
image is taken; the staff member presses "Buka kamera", `navigator.mediaDevices.getUserMedia({ video: true })`
shows a preview in a `<video srcObject>`; "Rekam (simulasi)" stops every track, and the request
carries `{ id, kind, photoMarker: 'foto_simulasi' }`. **No frame is ever read into a canvas**, which
is a stronger reading than FR-54's "the captured frame is discarded there" and is why NFR-15's
"zero bytes of camera image data reach the server" is provable rather than asserted (open issue 4).
If the camera is unavailable or the permission is denied, the page says so and the record is stored
with `tanpa_foto` (FR-53). The record shows one shared placeholder, `/absensi-simulasi.svg`, whose
own artwork says "foto simulasi", so a screenshot of the screen cannot be mistaken for a photograph.

**3. "Promo Instagram" → a caption derived at read time.**

`promoCaption(promo, branchNames, locale)` is a pure function; the caption is **not stored**, so it
can never drift from the promo it describes. The promo page shows it in a read-only field with a
copy action, under the statement that the application publishes nothing and that the owner posts it
themselves (FR-57). There is no Instagram entity, no schedule, no token, no metric, and no column
anywhere that could hold one.

**4. "Synchronisation through Firebase" → no object at all, and a sentence instead.**

There is **no sync status, no last-synced field and no indicator**, by decision: a light that always
says "synced" would be an ornament shaped like a lie. FR-65's requirement is that one server holds
one copy of the data and that any branch's action is visible to the owner on the next load, which is
a property of the design, not a feature. `/pengaturan` carries the integration list instead — a
constant in `domain/integrations.ts`, rendered read-only, one row per integration (payment,
WhatsApp, Instagram, attendance photograph, synchronisation) with the state "Simulasi" and one
sentence saying what the real thing would do and what this build does instead (FR-63, NFR-18). No
table stores a switch, because no switch may be changed in the public demo; this is a deliberate
departure from FR-63's wording, listed as open issue 5.

### 10.5 Input limits, secrets, logs

Every limit in PRD section 7 is in a Zod schema in the feature's `schema.ts`, shared by the form and
the handler, and repeated as a CHECK where §6 says so. Path parameters are validated as UUIDs;
query parameters by schema. Secrets: still exactly one, `SESSION_SECRET`, in
`/opt/rydeson/pos.env` (mode 600). Logs stay JSON lines on stdout — time, level, request id,
method, route pattern, status, duration, role — plus, new in revision 2, **`branchId` is not
logged** (it is not personal data, but it keeps the log shape stable and the rule simple: no
identifiers of records or accounts in the log, only the request id).

## 11. Demo seed and reset

### 11.1 What the seed must now generate

Deterministic for a given reset boundary, as in revision 1: a small seeded generator re-seeded per
business date from that date's string, fixed constants for the catalogue, and deterministic UUIDs
(`sha-1('<kind>:<key>')`) so a seeded receipt URL survives a reset.

| Part                   | Volume                                                                                                                                                    | Rows (estimate)           |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| Branches               | 1 central store (not a branch row) + 4 branches, codes and cities fixed, one deactivated part-way                                                         | 4                         |
| Accounts               | 1 owner + 1 staff per branch; the deactivated branch's staff account is deactivated too                                                                   | 5                         |
| Catalogue              | about 36 products in 7 categories (one empty), about 14 tracked, 1 inactive, HPP 30–45% of price                                                          | 43                        |
| Supply items + recipes | about 12 items with units and unit costs; 2 products with a recipe, one of them `hpp_source = 'recipe'`                                                   | 12 + 6                    |
| Balance rows           | `product_stock` 14 × 4, `supply_stock` 12 × 5, `petty_cash_accounts` 4                                                                                    | 120                       |
| Transactions           | 61 business dates (60 complete + today to the boundary), 40–90 per branch per day, 1–4 lines                                                              | about 11.000              |
| Sale lines             | average about 2,2 per sale, each with its HPP snapshot                                                                                                    | about 24.000              |
| Stock movements        | sale and void movements for tracked lines, opening stock-ins, weekly central stock-ins, weekly distributions to each branch, a few adjustments per reason | about 12.000              |
| Distributions          | weekly per branch, about 8–12 lines each                                                                                                                  | about 40 + 400            |
| Daily counts           | one per branch per most past dates, most matching, a few variances, one still pending today                                                               | about 180 + 2.500         |
| Expenses + petty cash  | 2–5 per branch per week over every category; one top-up per branch per month; one branch low                                                              | about 130 + 40            |
| Deposits               | one per active branch per past date; most confirmed, a few short with a reason, one rejected, today mixed                                                 | about 180                 |
| Attendance             | clock-in and clock-out per staff per working date, one late, one date missing                                                                             | about 480                 |
| Notes                  | about one per branch per week, two unread today                                                                                                           | about 35                  |
| Promos                 | one finished with claims, one running today across two branches, one not started, one at its limit                                                        | 4 + 10 + about 440 claims |
| Message outbox         | the seeded events of §10.4, mostly `daily_closing`                                                                                                        | about 250                 |
| Activity log           | **a sample, not one row per seeded write**: every action type across the 60 days, dense for the last 7                                                    | about 2.000               |
| Transaction numbers    | per branch and date, 1…n in time order; the sequence rows are raised, not reset (ADR 0011)                                                                | about 240                 |
| **Total**              |                                                                                                                                                           | **about 70.000**          |

Two deliberate additions to PRD section 10, both so a specified behaviour is demonstrable:

- **Two seeded cost changes.** Two products have their HPP stepped on a fixed past date, so the
  line snapshots before and after differ and FR-42 ("a change to HPP never alters a stored sale")
  can be checked by reading the data rather than by trusting it.
- **The activity log is sampled.** FR-61 requires one entry per state-changing _request_; the seed
  is not a sequence of requests. Seeding one log row per seeded sale would add 11.000 rows of no
  demonstrative value and would be the single largest contributor to the reset's cost. NFR-14
  verifies the live behaviour by comparing log rows with successful writes in an automated run, and
  that is unaffected. Stated as open issue 6 for the PRD owner.

Stock is still built backwards so the ledger is consistent by construction, now per branch and per
location: fix each tracked product's balance at each branch at the boundary from a constant table
(one at zero, three or four at or below threshold, the rest healthy), place the sale, void,
distribution and adjustment movements, then derive each location's opening stock-in as the
remainder, enlarging a preceding stock-in wherever a running balance would dip below zero.

### 11.2 The reset, and whether NFR-3 still holds

The mechanism is unchanged (ADR 0006): insert a `reset_runs` row; generate the seed **outside** any
transaction while requests continue; then one synchronous `BEGIN IMMEDIATE` transaction that sets
`reset_in_progress = 1`, deletes the resettable tables in the dependency order of §6.7, restores
`shop_settings`, inserts the seed with prepared statements, **raises** every `sale_sequences` row to
`MAX(last_value, seeded_count)`, sets every `visitor_counters` row to 0, runs invariants P, S and C
and throws if any disagrees, clears `reset_in_progress`, and commits; then
`PRAGMA wal_checkpoint(TRUNCATE)` and the run record. A failure rolls back and leaves the previous
data (NFR-4).

**Budget.** Revision 1 measured, locally, 0,39 s for the whole reset of about 30.000 rows, of which
0,30 s was the transaction, and 0,33 s on the second observation. Revision 2 writes about 2,3 times
as many rows. Scaling linearly and allowing a factor of three for the shared preview server:

| Step                                | Revision 1 (measured, local) | Revision 2 (estimate, local) | Revision 2 (estimate, server) |
| ----------------------------------- | ---------------------------- | ---------------------------- | ----------------------------- |
| Generation (outside the lock)       | about 0,1 s                  | 0,3–0,8 s                    | 1–3 s                         |
| Insert transaction (holds the lock) | 0,30 s                       | 0,7–1,2 s                    | 2–4 s                         |
| Checkpoint and bookkeeping          | under 0,05 s                 | under 0,2 s                  | under 0,5 s                   |
| **Total**                           | **0,39 s**                   | **about 1–2 s**              | **about 3–8 s**               |

**NFR-3's 60 s budget therefore holds with a wide margin, and the clause about not holding a CPU
above one core for longer than that holds too** (the container is limited to one CPU). What changes
materially is not time but two other figures:

- **Transient memory during generation.** About 70.000 small objects held at once, which is an
  estimated 40–90 MB on top of the 219 MB working set measured in revision 1, against a 384 MB heap
  cap inside a 640 MB container. This is the item most likely to be wrong, so it is measured in
  slice 1 (`docker stats` plus `process.memoryUsage()` logged by the reset) before any later slice
  adds to the seed.
- **Database file size.** An estimated 60–90 MB instead of under 30 MB. Not memory, but the
  `pos-data` volume still has no quota (finding L-6); growth stays bounded by the caps and the
  reset, and the WAL is truncated after every reset.

**If measurement disagrees, this is what gives, in order.** (1) Seeded sales per branch per day
drops from 40–90 to the low end of that band, which costs about a third of the rows and keeps every
screen and report demonstrable. (2) The activity-log sample shrinks to the last 7 days only.
(3) Only then does the 60-day window shorten, because the window is what makes the 30-day and
60-day reports, the margin trend and the deposit history worth looking at; shortening it needs the
PRD owner's agreement, and `SEED_HISTORY_DAYS` (§12) exists so it can be tried without a rebuild.
Generation is **not** moved inside the transaction: that would hold the write lock for its whole
duration and break the guarantee that no request sees a half-reset state.

Everything else about the reset is unchanged: why a request in flight cannot see half-reset data
(one synchronous call, one transaction, one query function per page), the once-only "data was just
reset" notice from `X-Demo-Reset-At`, the `Retry-After` on a cap, the boot sequence in
`instrumentation.ts` (delete the file, migrate, upsert the seeded accounts, first reset, start the
20-second timer), and the fact that WIB has no daylight saving so each hour boundary is a UTC hour
boundary.

## 12. Environment variables

Read once in `lib/config.ts` through a Zod schema; the server refuses to start when a required one
is missing or malformed. Names and purposes go in `apps/pos/.env.example`. No variable is
`NEXT_PUBLIC_`.

| Variable                  | Required           | Example or default                | Purpose                                                                           |
| ------------------------- | ------------------ | --------------------------------- | --------------------------------------------------------------------------------- |
| `APP_ORIGIN`              | yes                | `https://pos.76-13-22-7.sslip.io` | Exact origin for the Origin check; `https` turns on the `__Host-` cookie and HSTS |
| `SESSION_SECRET`          | yes (secret)       | —                                 | iron-session seal password, at least 32 characters                                |
| `DATABASE_PATH`           | yes                | `/data/pos.db`                    | SQLite file. Deleted and rebuilt at every start                                   |
| `TRUSTED_PROXY_HOPS`      | no, default `0`    | `1` behind Caddy                  | Which `X-Forwarded-For` entry is the client                                       |
| `RESET_SCHEDULE_ENABLED`  | no, default `true` | `false` in tests                  | Starts the hourly reset timer                                                     |
| `SEED_HISTORY_DAYS`       | no, default `60`   | `30`                              | **New.** Complete business dates the seed generates, 1–60. The lever of §11.2     |
| `COMPANY_SITE_URL`        | no                 | —                                 | Link back to the company website on the sign-in page; no link when unset          |
| `LOG_LEVEL`               | no, default `info` | —                                 | Log verbosity                                                                     |
| `PORT`, `HOSTNAME`        | set in the image   | `4400`, `0.0.0.0`                 | Read by the Next.js standalone server                                             |
| `NODE_OPTIONS`            | set in compose     | `--max-old-space-size=384`        | Caps the JavaScript heap below the container limit                                |
| `NEXT_TELEMETRY_DISABLED` | set in the image   | `1`                               | No outbound telemetry (FR-35)                                                     |

No new secret, no credential, no integration token: there is nothing to configure for the four
simulated integrations, which is the point of ADR 0009.

## 13. Deployment

### 13.1 What stays the same

Everything structural. One container `rydeson-pos` on the preview server, port `127.0.0.1:4400`,
named volume `pos-data` at `/data`, `mem_limit: 640m` and `memswap_limit: 640m`, `cpus: 1.0`,
`pids_limit: 256`, `user: node`, `cap_drop: [ALL]`, `no-new-privileges`, read-only root filesystem
with tmpfs mounts, `init: true`, `restart: unless-stopped`, the `GET /api/v1/health` health check,
rotated JSON logs, the same Caddy site block with its 64 KB body limit, the same two-stage
`node:22-slim` image with `output: 'standalone'` and the capped Buildx builder, and the same
release and rollback procedure (build a new tag on the server, `docker compose up -d`; a release is
also a reset, so there is still no migration step).

### 13.2 What changes

| Item                        | Change                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Permissions-Policy`        | Today `camera=(), microphone=(), geolocation=(), payment=()` for every path. MDN confirms the default allow-list for `camera` is `self` and that a policy blocking it makes `getUserMedia` reject with `NotAllowedError` (checked 2026-11-26), so the attendance page would be broken by the current header. Revision 2 keeps that header for every path and adds one `headers()` entry for `/absensi` with `camera=(self), microphone=(), geolocation=(), payment=()` |
| Image contents              | Two new static assets: `public/absensi-simulasi.svg`, and `public/produk/` with a `CREDITS.md` if the owner's product photographs are used (open issue 7). Both are a few tens of kilobytes                                                                                                                                                                                                                                                                            |
| Volume and file size        | The database file grows from under 30 MB to an estimated 60–90 MB (§11.2). Still no quota on the volume (finding L-6); the server has about 4 GB free                                                                                                                                                                                                                                                                                                                  |
| Resident memory             | Expected to rise from the 71–91 MB measured at idle on the server towards 150–300 MB at the load basis, with the reset peak above that. Measured in slice 1; the fallback is `SEED_HISTORY_DAYS`                                                                                                                                                                                                                                                                       |
| Version and catalog         | `0.2.0` replaces `0.1.0` at the same URL at the end of slice 1. Until then 0.1.0 stays live and the catalog entry keeps pointing at it (owner decision). Each later slice is deployed on completion                                                                                                                                                                                                                                                                    |
| `docs/deployment/README.md` | No change: same server, same port, same proxy. `apps/pos/docs/deployment.md` records each new release, as the deployment principles require                                                                                                                                                                                                                                                                                                                            |

Nothing else about the topology changes: no second container, no database server, no scheduler, no
cache, no queue, and no outbound network allowance (the container needs no egress at all, which is
worth stating to devops because it means egress may be denied outright if the host ever offers
that).

### 13.3 Observability

Unchanged, and still thin: Docker's health check, `GET /api/v1/health` reporting the last reset's
outcome, `docker logs rydeson-pos` with rotation, one `error` line with event `reset_failed` on a
failed reset. Nothing pages anyone; noticing a failure depends on someone reading the health
endpoint or the log. Revision 2 adds two log events that make the two new risks visible without a
dashboard: `reset_completed` now carries `rowsWritten`, `durationMs` and `heapUsedBytes`, and
`invariant_failed` carries which of P, S or C disagreed and for which location. A deployment counts
as done only after the live URL was opened and flow 1 completed.

## 14. Test plan

Revision 1's levels and tools stand. The table lists what changes and what is new; the two
whole-application suites are the ones that make BR-5 a claim rather than a hope.

| Level                             | Tool and location                                                            | Covers in revision 2                                                                                                                                                                                                                                                                                                                                                                                                    |
| --------------------------------- | ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                              | Vitest, `src/domain/**`, `features/demo/seed`                                | Everything revision 1 covers, plus `cost.ts` (the FR-58 example, margin at tenths and at 0 net sales, negative profit), `cash.ts` (expected cash negative, variance sign, surplus threshold, petty cash below zero), `promo.ts` (each refusal reason at its boundary, caption text in both languages), `branch.ts` (code normalisation, number format at 1, 9.999 and 10.000), `recipeHpp`, seed determinism per branch |
| Integration, services             | Vitest against a real temporary SQLite file, migrations applied, fixed clock | Per-branch sale, void and return of stock; `cart_outdated` and `promo_refused` paths; each guarded balance (product, supply, petty cash) at and below its limit; each status transition twice; invariants P, S and C after random sequences of sales, voids, counts, distributions and adjustments; protected-row refusals; branch immutability triggers; every per-area cap; `loadActor` refusals                      |
| Integration, concurrency          | Vitest with `worker_threads`, one connection each                            | The four cases of §6.5                                                                                                                                                                                                                                                                                                                                                                                                  |
| **Access isolation (NFR-12)**     | **New.** Vitest over the route registry, `src/test/isolation.test.ts`        | Every page and every endpoint in the application, twice: staff of branch A against a record of branch B (`404`, no branch-B data in the body) and staff against every owner-only route (`403` or redirect, no owner data). A route absent from the registry fails the test                                                                                                                                              |
| **Cost confidentiality (NFR-13)** | **New.** Vitest over the route registry, `src/test/cost-tokens.test.ts`      | Every staff-reachable page, endpoint, print stylesheet output and export, in `id` and `en`, contains no `COST_TOKENS` entry and no seeded HPP value (§8.4)                                                                                                                                                                                                                                                              |
| Auditability (NFR-14)             | **New.** Vitest, 200+ writes across every feature                            | One `activity_log` row per successful write, no gaps, correct actor, role, branch and record reference                                                                                                                                                                                                                                                                                                                  |
| Integration, HTTP                 | Vitest calling route handlers with `Request` objects                         | Every row of §7.2: role matrix, scope resolution, Origin rejection, schema limits at both edges, the error shape, each new 409, `429` with `Retry-After`, replay of each idempotent create                                                                                                                                                                                                                              |
| End to end                        | Playwright against the standalone production build, `e2e/`                   | Flow 1 at a branch on a phone and a tablet including the receipt and the owner seeing the sale in the dashboard, the report, the branch's stock and its expected cash; flows 2 to 8; 20 parallel sales for the last units at one branch; staff denied on owner URLs; the camera-denied path with a stubbed `getUserMedia`; keyboard-only sale; axe on sign-in, Kasir, dashboard, and one screen per new feature area    |
| Manual, QA phase                  | —                                                                            | Screen reader on flow 1 and on the daily close; widths 360, 768, 1024, 1440; print on A4 and 80 mm; Web Vitals on the deployed URL; memory and reset duration under 20 concurrent visitors; egress monitoring during a pass over every feature (NFR-16)                                                                                                                                                                 |

Structural rules the tests depend on: handlers read the session from the `Request` they are given;
time comes from the injected clock; `loadActor` is called with an explicit executor so a test can
pass a transaction; end-to-end tests vary `X-Forwarded-For` to obtain separate rate-limit clients.

## 15. Build plan

Seven slices. **Each one ends with the application working, tested and deployable**, and is
deployed on completion. The owner approves one slice at a time. Slice 1 is the whole multi-branch
foundation plus every must-have feature, because a half-migrated schema is not a deployable state:
`products.stock_on_hand` cannot exist beside `product_stock`, and the authorisation model cannot be
half branch-aware.

| #   | Outcome for the user                                                                                                                                                                                                                                                                                                    | Contents                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | FRs covered                                                                                             | Tables                                                                                                                                                                                  | Depends on |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| 1   | A visitor signs in as staff of a named branch, completes a sale, prints the receipt, and then as the owner finds that sale in the all-branch dashboard, in the profit and margin report, in that branch's stock and in that branch's history — and manages branches, staff accounts, products with HPP, and corrections | The new schema baseline and triggers; `loadActor`, `BranchScope`, the route registry and both whole-application test suites **from day one**; branches and staff management; products with HPP and per-branch tax; `product_stock` with the guarded decrement and invariant P; the owner's branch stock monitor, stock-in, adjustment and stock card; Kasir at a branch; the branch transaction number and the raised sequence; receipt; staff history and owner transaction review and void; dashboard, report, cost of goods, profit and margin; the activity-log appender; the caps table and the four buckets; the new seed and reset for these tables; the renaming of `cashier` to `staff` everywhere; the reset-memory measurement | FR-1 to FR-23, FR-24ᵖ, FR-25ᵖ, FR-26ᵖ, FR-27 to FR-42, FR-58; NFR-2, 3, 4, 6, 7, 8, 12, 13, 14, 16ᵖ, 18 | branches, users, shop_settings, categories, products, product_stock, product_stock_movements, sales, sale_items, sale_sequences, activity_log, visitor_counters, demo_state, reset_runs | —          |
| 2   | The owner holds ingredients and packaging centrally, sends them to a branch, keeps recipes that compute HPP, and settles the daily count a branch submitted                                                                                                                                                             | Supply items; `supply_stock` and its ledger with invariant S; distribution in both directions; central and per-branch monitor and stock cards; recipes and recipe-derived HPP with the rewrite-on-cost-change rule; the staff daily count and the owner's decision; the stock part of the report                                                                                                                                                                                                                                                                                                                                                                                                                                          | FR-24ˢ, FR-25ˢ, FR-26ˢ, FR-43, FR-44, FR-45, FR-46, FR-47                                               | supply_items, recipe_components, supply_stock, supply_stock_movements, distributions, distribution_lines, stock_counts, stock_count_lines                                               | 1          |
| 3   | A branch records what it spent and hands over the day's cash; the owner confirms it and the figures reconcile                                                                                                                                                                                                           | Expenses for staff and owner with the till and petty-cash sources; the petty-cash ledger and guarded balance with invariant C; expected cash; deposit submission, the owner's decision with the recompute guard; the expense, petty-cash and net-result figures in the report; the first two outbox events                                                                                                                                                                                                                                                                                                                                                                                                                                | FR-48, FR-49, FR-50, FR-51, FR-59                                                                       | expenses, petty_cash_accounts, petty_cash_entries, deposits, message_outbox                                                                                                             | 1          |
| 4   | Staff clock in with the camera and leave notes for the owner; the owner monitors attendance and reads the notes                                                                                                                                                                                                         | Attendance with the browser-only preview, the two markers, the camera-denied path, the `Permissions-Policy` entry and the placeholder asset; notes and marking them read; the owner's monitors; NFR-15's zero-bytes check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | FR-52, FR-53, FR-54; NFR-15                                                                             | attendance_records, staff_notes                                                                                                                                                         | 1          |
| 5   | The owner runs a promo with copy-ready terms and sees what it gave away; staff read the terms and record a claim during a sale                                                                                                                                                                                          | Promos, their branches, the caption function, the claim inside the sale transaction with every refusal reason, the claim and promo-discount figures in the report, the promo-limit outbox event                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | FR-7 (promo clause), FR-55, FR-56, FR-57                                                                | promos, promo_branches, promo_claims                                                                                                                                                    | 1          |
| 6   | The owner holds the operation accountable: who did what, what would have been sent, and the day exported as CSV                                                                                                                                                                                                         | The activity-log reader with filters and paging; the outbox reader; the CSV export; the integration list on `/pengaturan`; the `/kelola-data` statement that only export exists                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | FR-60, FR-61, FR-62, FR-63, FR-64, FR-65; NFR-16                                                        | read only                                                                                                                                                                               | 3, 4, 5    |
| 7   | The product passes its quality bars on real devices and the documentation matches it                                                                                                                                                                                                                                    | Accessibility pass including the screen reader and the 48 px decision from QA item 3; widths 360/768/1024/1440; print on A4 and 80 mm; Web Vitals on the deployed URL (QA item 1); both catalogues complete and swept; dependency audit; README, `docs/api.md`, `docs/database.md`, `docs/deployment.md`; catalog entry update                                                                                                                                                                                                                                                                                                                                                                                                            | NFR-1, 5, 9, 10, 11, 17                                                                                 | —                                                                                                                                                                                       | 2, 6       |

ᵖ the product-stock part only; ˢ the supply part only; NFR-16ᵖ in slice 1 is the lint rule, with
the egress measurement in slice 6.

Slices 2, 3, 4 and 5 are independent of one another and can be built in parallel after slice 1;
backend and frontend can work in parallel inside a slice against §7. **The report and the dashboard
grow with the slices**: slice 1 builds them with the figures that exist, and slices 2, 3 and 5 each
add their own columns and their own test to the same query. The riskiest items — the branch-scoped
guarded decrement under concurrency, the cost and branch isolation guarantee, and the reset budget
with the larger seed — are all inside slice 1 by design.

### 15.1 Requirement coverage

Every requirement of PRD revision 2 maps to a component above. Where a requirement is not built in
this revision, the PRD says so and the row names what exists instead.

| Requirement         | Component                                                                   | Slice |
| ------------------- | --------------------------------------------------------------------------- | ----- |
| FR-1, FR-3          | `features/auth`, §8.1, §8.2                                                 | 1     |
| FR-2, FR-41         | `lib/actor`, `lib/scope`, `lib/route-policy`, §8.2–8.5, both test suites    | 1     |
| FR-4 to FR-20       | `features/checkout`, `domain/sale`, §5.1, §6.5, §6.6                        | 1     |
| FR-21 to FR-23      | `features/catalog`, §6.2                                                    | 1     |
| FR-24 to FR-26      | `features/stock` (products, slice 1), `features/supply` (supplies, slice 2) | 1, 2  |
| FR-27 to FR-29      | `features/sales`                                                            | 1     |
| FR-30, FR-31, FR-58 | `features/reports`, `domain/cost`                                           | 1     |
| FR-32 to FR-35      | `features/demo`, §10, §11, module rule 6                                    | 1     |
| FR-36               | `branches.tax_enabled` / `tax_rate_percent`, read in the sale transaction   | 1     |
| FR-37               | `features/checkout/ui` order persistence (already built, retained)          | 1     |
| FR-38, FR-39        | `features/branches`, the branch column and its triggers                     | 1     |
| FR-40               | `features/staff`, `loadActor`                                               | 1     |
| FR-42               | `sale_items.hpp_amount`, §6.4                                               | 1     |
| FR-43, FR-44        | `recipe_components`, `domain/cost.recipeHpp`, the recipe screen's statement | 2     |
| FR-45, FR-46        | `features/supply`                                                           | 2     |
| FR-47               | `stock_counts`, `stock_count_lines`                                         | 2     |
| FR-48 to FR-51      | `features/cash`, `domain/cash`                                              | 3     |
| FR-52               | `features/people` notes                                                     | 4     |
| FR-53, FR-54        | `features/people` attendance, §10.4 item 2                                  | 4     |
| FR-55 to FR-57      | `features/promos`, `domain/promo`                                           | 5     |
| FR-59               | `features/reports` expense and net-result figures                           | 3     |
| FR-60               | `lib/csv`, `features/reports` export                                        | 6     |
| FR-61               | `features/activity` (appender in slice 1, reader in slice 6)                | 1, 6  |
| FR-62               | `/kelola-data`: the export and the statement that nothing else exists       | 6     |
| FR-63               | `features/settings` and `domain/integrations` (read-only list)              | 1, 6  |
| FR-64               | `features/outbox`, §10.4 item 1                                             | 3, 6  |
| FR-65               | No component, by decision. §3, §10.4 item 4                                 | 6     |
| NFR-1, 5, 9, 10, 11 | ui-ux-designer and frontend-engineer; measured in slice 7                   | 7     |
| NFR-2               | Index set §6.3, one query per page, measured per slice                      | 1–7   |
| NFR-3               | §11.2, measured in slice 1                                                  | 1     |
| NFR-4               | §6.5, §6.6, the invariants and the concurrency suite                        | 1     |
| NFR-6, 7, 8         | §10                                                                         | 1     |
| NFR-12, 13, 14      | The three whole-application suites, §14                                     | 1     |
| NFR-15              | §10.4 item 2; no image column, no image property                            | 4     |
| NFR-16              | Module rule 6 (lint) in slice 1; egress measurement in slice 6              | 1, 6  |
| NFR-17              | §6.7 item 6                                                                 | —     |
| NFR-18              | `components/SimulationBadge` on every simulated control, in both languages  | 1–6   |

## 16. Verification record

| What                                                                                      | How                                                                                                                                                                                                                                                                | Date       | Result                                                                                                                                                                                                   |
| ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Current versions of every package in §2                                                   | `npm view <pkg> version` for next, react, drizzle-orm, drizzle-kit, better-sqlite3, zod, iron-session, rate-limiter-flexible, tailwindcss, vitest, typescript, eslint-config-next, bcryptjs, @playwright/test                                                      | 2026-11-26 | Every pinned version is still `latest`, except `rate-limiter-flexible` (pinned 11.5.0, latest 11.6.1) and `typescript` (pinned 5.9.3, latest 7.0.2, capped by typescript-eslint as recorded in ADR 0005) |
| Installed versions in `apps/pos`                                                          | Read `apps/pos/package.json`                                                                                                                                                                                                                                       | 2026-11-26 | As listed in §2                                                                                                                                                                                          |
| `Permissions-Policy: camera` and `getUserMedia`                                           | https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/camera                                                                                                                                                                      | 2026-11-26 | Default allow-list is `self`; a policy that blocks the feature makes `getUserMedia()` reject with `NotAllowedError`. The current `camera=()` header would therefore break attendance (§13.2)             |
| Existing schema, repositories, proxy, API wrapper, rate limiter, QA and security findings | Read `src/db/schema.ts`, `src/lib/**`, `src/features/*/repository.ts`, `src/proxy.ts`, `apps/pos/docs/api.md`, `06-qa-report.md`                                                                                                                                   | 2026-11-26 | §18's conflict list and the "keep every control" statement are taken from the code and the reports, not from memory                                                                                      |
| Framework behaviours this revision relies on                                              | Carried from revision 1's record of 2026-11-25 (Next.js 16 proxy, nonce CSP, standalone output, `instrumentation.register`, better-sqlite3 `immediate()` transactions and prebuilt binaries, Drizzle 0.45 SQLite, iron-session 9, Caddy forwarding, capped Buildx) | 2026-11-25 | All of them are additionally proven by the deployed 0.1.0 build and its 640 passing tests; none is re-asserted from memory                                                                               |

## 17. Risks and open issues

### 17.1 Decided without a check

| Item                                                                                                                                                                                                 | Proven in | Fallback                                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | ------------------------------------------------------------------------------------------------------------------- |
| The reset's transient generation memory (40–90 MB on top of the current working set) fits the 384 MB heap and the 640 MB container                                                                   | Slice 1   | `SEED_HISTORY_DAYS`, then the density reduction of §11.2                                                            |
| The reset transaction stays in the low seconds on the preview server with about 70.000 rows                                                                                                          | Slice 1   | Same lever; the NFR-3 budget is 60 s, so there is wide room                                                         |
| Partial unique indexes (`WHERE status = …`) behave as expected through Drizzle 0.45's `uniqueIndex().where()`                                                                                        | Slice 1   | Write them in the custom trigger migration by hand, as the triggers already are                                     |
| `UPDATE … RETURNING` on a composite-key row (`product_stock`) returns the new balance, as it does today on `products`                                                                                | Slice 1   | A second `SELECT` inside the same transaction                                                                       |
| One extra indexed read per request (`loadActor`) does not move NFR-2's figures (sale p95 was 41 ms with wide margin)                                                                                 | Slice 1   | Cache the actor per request in `AsyncLocalStorage`; do not cache it across requests                                 |
| `getUserMedia` works on the supported browsers behind the per-path `Permissions-Policy` entry and the nonce CSP (a `MediaStream` on `srcObject` is not a fetch, so no `media-src` directive applies) | Slice 4   | Add `media-src 'self' blob:` if an implementation uses `createObjectURL`; the clock-in without a photo always works |
| The CSV export of 30 days stays under NFR-2's 2 s and does not spike the heap                                                                                                                        | Slice 6   | Stream the response and give the export its own bucket (§10.2)                                                      |
| About 450 new catalogue strings in two languages fit the one-catalogue-per-language approach without an i18n library                                                                                 | Slice 1   | Split each catalogue into per-feature modules with one index; still no library                                      |

### 17.2 Risks

| Risk                                                                                                      | Response                                                                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The cost and branch isolation claim (BR-5) is broken later by a new route or a widened shape              | The route registry fails the build for an unregistered route; the two whole-application suites run on every route in both languages; module rules 6 and 7 are lint-enforced. Built in slice 1, before any owner screen exists |
| Synchronous queries block the only thread; the all-branch report and the export are the heaviest          | Volume bounded (D10); one query per page; the `reads` bucket; measured per slice against NFR-2; the export has a pre-authorised fifth bucket                                                                                  |
| A developer adds `await` inside a transaction, or a second read per page, breaking §6.6 and §11           | The existing ESLint rules and the reset and concurrency tests                                                                                                                                                                 |
| The seed becomes the dominant maintenance cost: 28 tables of plausible, deterministic, consistent history | It is built per slice with the feature it serves, never retrofitted; each part has a determinism test; the backward stock construction already exists for products                                                            |
| One instance only: in-memory limiter, in-process timer, one SQLite file                                   | Stated in ADR 0006 and unchanged; a second instance needs PostgreSQL and a shared limiter                                                                                                                                     |
| Visitors behind one mobile-carrier address share rate limits                                              | FR-34's figures are generous for manual use; unchanged from revision 1                                                                                                                                                        |
| Thirty pages and thirty endpoints make the UI plan the critical path, not the backend                     | §7 is complete enough for frontend and backend to proceed in parallel; the UI plan's revision is the main session's next step after this one                                                                                  |

### 17.3 Open issues for the PRD owner

The PRD was not edited. Each item needs a decision from the owner or the named agent.

1. **Product photographs contradict the exclusions.** Owner decision 6 says product photographs
   are free stock photography stored in the repository, while PRD section 9 excludes pictures for
   products, branches, staff and promos and FR-35 forbids uploads. The architecture supports the
   decision without a schema change: static files at `public/produk/<sku>.webp`, keyed by SKU in a
   seed constant, with source and licence per file in `public/produk/CREDITS.md`, no column, no URL
   in the database, no upload path, and the screen works when a file is absent. Two decisions
   remain: whether the exclusion list is amended, and whether photographs appear on Kasir at all —
   the recommendation is **owner product screens only**, because NFR-1's LCP is already borderline
   on Kasir (QA open item 1) and the grid's 48 px targets matter more than pictures.
2. **Deposit resubmission.** FR-51 does not say whether a branch may submit a new deposit after the
   owner rejected one. Built as: yes, one live deposit per branch and date, a rejected one may be
   replaced (the partial unique index). A dead end after a rejection would otherwise be the only
   unrecoverable state in the product.
3. **A second daily count after the owner has settled the first.** Flow 2 2b implies a new one is
   possible once the owner has acted. Built as: one _pending_ count per branch and date, and a
   settled one does not block a new submission.
4. **No frame is captured at all** for attendance, which is stronger than FR-54's "the captured
   frame is discarded there". Confirm that a preview with nothing captured still satisfies the
   requirement; it is what makes NFR-15 provable.
5. **No stored integration switches.** FR-63 asks for one switch per integration, defaulting to
   off and fixed off in the public demo. Since none may be changed, they are a read-only constant
   list with a sentence each, not a table and not an endpoint. Confirm.
6. **The activity log is seeded as a sample** (about 2.000 rows covering every action type over 60
   days, dense for the last 7) rather than one row per seeded write. FR-61's "one entry per
   state-changing action" is kept for live requests and verified by NFR-14.
7. **Per-branch low-stock settings are not built.** FR-38 names "a low-stock behaviour" per branch
   and FR-63 "low-stock defaults"; since the threshold is a property of the product (PRD assumption
   2: only stock and settings are per branch) a per-branch threshold would make the same product
   "low" at one branch and not at another with the same quantity. Built as: one threshold on the
   product, one `low_stock_default` in business settings used to prefill the form. Confirm or ask
   for per-branch overrides (a nullable column on `product_stock`, small but it changes the monitor).
8. **FR-34 does not cap supply items or stock counts.** Caps of 100 and 200 were added (§10.3).
9. **Carried from revision 1 and still true:** NFR-3's memory figure is a 640 MB hard limit;
   FR-33's "resetting, try again shortly" message can never be shown because no request can arrive
   during the reset; FR-30 allows 1–60 dates while 61 exist; a replay with the same key and a
   different body returns the first record; FR-23 "letters" means any Unicode letter; a past line's
   category is reported as sold (the snapshot).
10. **Open QA items are not addressed by this revision** and stay with their owners: LCP on Kasir
    and the dashboard (frontend-engineer, devops), the 48 px app-bar density (ui-ux-designer), the
    dashboard's "voided sales excluded" line and the report's category column (frontend-engineer),
    the receipt's navy ink (ui-ux-designer), and `npm install --workspace` failing in npm 10 and 11
    (devops-engineer). Revision 2 does not undo any fix listed in `06-qa-report.md`.

## 18. Revision 2 against the existing build

### 18.1 Migrate `apps/pos` in place, or rebuild behind the same folder?

**Migrate in place.** One branch, no parallel folder, no second workspace, no rewrite from an empty
directory.

The reasoning, against the only honest alternative (start a new application in a scratch folder and
swap it in):

- **What is being replaced is the data model and the authorisation model, not the application.**
  The schema is regenerated as a new baseline (§6.7) and the authorisation layer is rewritten, but
  those are two directories. Everything else that was built and reviewed stays and is worth
  keeping: the HTTP wrapper with its streamed body limit, the error shape and the reason codes, the
  Origin check, the rate limiter and the client-address parsing, the session module with its
  absolute lifetime, the clock, the logger, the CSP proxy, the money and sale domain functions with
  their 640 passing tests, the seeded pseudo-random generator and the backward stock construction,
  the Dockerfile, the compose file, the capped build, and the deployment record. A rebuild would
  re-earn all of it, including the three defects and the six security findings that QA and the
  security review already found and fixed.
- **The parts that change are additive in shape.** `branch_id` on a record, a balance table instead
  of a column, a scope parameter on a query, a cost column on a line. Each is a mechanical change
  to a file that already exists and already has tests to update.
- **A rebuild's one advantage does not apply.** Rebuilding is right when the existing structure
  fights the new requirements. It does not here: the module boundaries, the transaction discipline
  and the "one query function per page" rule are exactly what the multi-branch model needs. The
  only structure that actively fights revision 2 is `products.stock_on_hand` and
  `UNIQUE (users.role)`, and both are deleted in slice 1.
- **The demo must stay up.** Owner decision: 0.1.0 stays live until 0.2.0 replaces it. A branch of
  the same folder keeps `main` deployable, which a half-built parallel application does not.

The cost of migrating in place is that slice 1 is large and cannot be half-delivered: between the
first schema change and the end of slice 1 the application does not build. That is accepted and is
why slice 1 is the unit of approval, with ordered steps inside it: (a) schema baseline and the
Drizzle module; (b) `loadActor`, `BranchScope`, the route registry and the two test suites, with
the old routes adapted; (c) branches, staff, products with HPP; (d) `product_stock` and the sale;
(e) sales review, void, dashboard, report; (f) seed, reset, measurement, deploy.

### 18.2 How large is the work?

RYDESON's estimate, not a measurement, expressed against the original build of `apps/pos`
(phases 3 to 7 of the lifecycle, which produced 0.1.0):

| Part                                                        | Relative to the original build                                                       | Why                                                                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| Schema, migrations, repositories, invariants                | about 120%                                                                           | 30 tables instead of 9, three ledgers instead of one, but the conventions and patterns are already set  |
| Authorisation, scope, the two whole-application test suites | new work, about 25%                                                                  | Did not exist; it is the hinge of BR-5 and is built first                                               |
| Kasir, receipt, sale transaction                            | about 25%                                                                            | Mostly retained; the branch, the HPP snapshot, the promo claim and the new number are contained changes |
| Owner screens and endpoints                                 | about 180%                                                                           | 29 pages instead of 10, about 30 endpoints instead of 13                                                |
| Seed and reset                                              | about 200%                                                                           | 28 seeded tables of deterministic, mutually consistent history instead of 7                             |
| Domain functions and their tests                            | about 60%                                                                            | `cost`, `cash`, `promo`, `branch` are new; `money`, `sale`, `time`, `cart` are retained                 |
| i18n                                                        | about 150%                                                                           | About 450 new strings in two languages                                                                  |
| QA, accessibility, performance, docs                        | about 120%                                                                           | Three times the screens, and three new automated whole-application suites to write                      |
| **Total**                                                   | **about 155–170% of the original build, that is a little over one and a half times** | The must-have slice 1 alone is roughly 55–70% of the original build                                     |

So: revision 2 is not a feature addition and not a rebuild. It is roughly one and a half times the
original project, delivered in seven approvable slices, of which the first is itself about
two-thirds of the original project and is the one that cannot be split.

### 18.3 The conflict list of PRD section 12, settled

| PRD conflict                                                         | Settled by                                                                                                                                |
| -------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| 1. One shop becomes several branches                                 | §6.2, §6.5, ADR 0008. `products.stock_on_hand` dropped; `product_stock` and `supply_stock` with their ledgers; ADR 0006 partly superseded |
| 2. Cashier becomes staff, created by the owner                       | §6.2 (`users` with a branch, an active flag, a protected flag and a partial unique owner index), §8.1, `features/staff`                   |
| 3. Hourly reset against cumulative records                           | §11.1: 60 days of seeded history for every new record type, the activity log sampled; §11.2 shows the budget holds                        |
| 4. FR-35 against camera, Firebase, Fonnte, Instagram                 | §10.4 and ADR 0009: four labelled simulations modelled as data, module rule 6 forbidding any outbound call                                |
| 5. Staff must never see HPP; the catalogue is shipped to the browser | §8.4: the catalogue carries no cost for any role; two separate shapes; the NFR-13 test over every route in both languages                 |
| 6. Kasir is no longer an owner menu item                             | §7.3: the owner keeps access to `/kasir` (and must name a branch); navigation is the ui-ux-designer's                                     |
| 7. Transaction numbers recur and must be unique across branches      | §6.4 and ADR 0011: `CODE-YYMMDD-NNNN` and a sequence the reset raises rather than restores                                                |
| 8. Cost snapshot on every line including history                     | §6.4, §11.1: `sale_items.hpp_amount`, seeded for all 60 days with two deliberate cost steps                                               |
| 9. One settings row versus per-branch settings                       | §6.2: tax moves to `branches`; business-wide values stay in `shop_settings`; the stored per-sale tax snapshot keeps history safe          |
| 10. Caps and limits written for four endpoints                       | §10.2 (four buckets, unchanged figures, with the reasoning) and §10.3 (fourteen per-area caps)                                            |
| 11. The session carries no branch                                    | §8.2: the branch is loaded from the database per request, never sealed into the cookie; ADR 0010                                          |
| 12. Single instance, no backup                                       | Unchanged and still correct for a demo; ADR 0006 stands, with its revisit list                                                            |
| 13. This document and the UI plan describe revision 1                | This revision replaces the architecture. The UI plan is the ui-ux-designer's next task; §7.3 and §8.5 are its input                       |
