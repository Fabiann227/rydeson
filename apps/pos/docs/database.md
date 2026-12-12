# Takar POS — database

Revision 2 (multi-branch), 2026-11-26; the invariant, seed and reset notes updated for
slice 3 (cash) on 2026-11-29. One SQLite file, opened in-process through
better-sqlite3 and Drizzle ORM. Why SQLite and why the file is disposable:
[ADR 0006](../../../docs/architecture/adr/0006-pos-embedded-database-and-reset.md). Why the
branch is a column and the central store is not a branch row:
[ADR 0008](../../../docs/architecture/adr/0008-pos-branch-scoped-data-model.md). Why the
transaction-number counter survives the reset:
[ADR 0011](../../../docs/architecture/adr/0011-pos-transaction-numbers-survive-the-reset.md).
Specification: [03-architecture.md section 6](../../../docs/products/pos/03-architecture.md).

| What             | Where                                                                                |
| ---------------- | ------------------------------------------------------------------------------------ |
| Schema (source)  | `src/db/schema.ts`                                                                   |
| Migrations       | `drizzle/0000_r2_baseline.sql` (generated), `drizzle/0001_r2_triggers.sql` (by hand) |
| Connection       | `src/db/client.ts`                                                                   |
| Invariants       | `src/db/integrity.ts` (P, S, C, A) and `RESET_DELETE_ORDER`                          |
| Constraint tests | `src/db/constraints.test.ts`                                                         |
| Seed (demo data) | `src/features/demo/seed/`                                                            |
| Reset            | `src/features/demo/reset.ts`                                                         |

All data is fictional demo data. Nothing in the file outlives one hour by design.

## Lifecycle

- **Every start deletes the file**, applies the migrations, upserts the seeded accounts and
  loads the seed. Migrations therefore never run against existing data, anywhere.
- **Every hour** the reset replaces all visitor-changeable tables with the seed in one
  transaction (see [Reset](#reset)).
- To change the schema: edit `src/db/schema.ts`, run
  `npm run db:generate --workspace @rydeson/pos`, commit the new file under `drizzle/`.
- **The baseline rule.** A slice that only _adds_ tables adds a migration (`0002_…`). A slice
  that _changes_ an existing table regenerates the baseline: delete `drizzle/`, run
  `db:generate --name=r2_baseline`, then `db:generate --custom --name=r2_triggers` and restore
  the trigger file. This is only safe because the database is disposable; it is not a pattern
  for an application with data.
- **The hand-amendment warning, still in force.** drizzle-kit changes a CHECK by rebuilding the
  table (create `__new_x`, copy, drop, rename). Dropping a table **drops its triggers**, and
  SQLite refuses the rename while another trigger still names the dropped table (every
  `*_no_delete` trigger reads `demo_state`). A generated file that rebuilds a table must
  therefore be amended by hand: drop the affected triggers at the top of the file, recreate
  them at the end, and give any new `NOT NULL` column a value in the copy statement.
  `src/db/constraints.test.ts` fails if a trigger is lost — it asserts the exact trigger count.
- Triggers are not expressible in the Drizzle schema. A new trigger goes in a new custom
  migration (`npx drizzle-kit generate --custom --name <name>`).
- A comment-only block between two `statement-breakpoint` markers fails at run time: the
  migrator prepares each block on its own and SQLite reports "no statements". Attach a header
  comment to the statement that follows it.

Connection pragmas: `journal_mode = WAL`, `synchronous = NORMAL`, `foreign_keys = ON`,
`busy_timeout = 5000`, `cache_size = -16000` (16 MB), `temp_store = MEMORY`.

## Conventions

| Topic          | Rule                                                                                                                                                                                                                                                               |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Money          | Whole rupiah in an `INTEGER` column; `currency = 'IDR'` on `shop_settings`, `products`, `supply_items` and `sales`. Lines, movements and claims inherit it                                                                                                         |
| Signed money   | `deposits.expected_cash_amount`, `deposits.variance_amount` and `petty_cash_entries.amount_delta` may be negative. Every other money column is `>= 0`                                                                                                              |
| Integrality    | SQLite would store `1.5` in an INTEGER column, so every money and quantity column has `CHECK (typeof(col) = 'integer')` folded into its range                                                                                                                      |
| Instants       | `INTEGER` epoch milliseconds, UTC                                                                                                                                                                                                                                  |
| Business date  | `TEXT` `YYYY-MM-DD`, the WIB calendar date, computed by `domain/time.businessDateOf` and stored. Reports filter and group on the stored value only                                                                                                                 |
| Booleans       | `INTEGER` 0 or 1 with a CHECK                                                                                                                                                                                                                                      |
| Ids            | Lowercase UUID `TEXT`, client-generated for every record a client can retry. `INTEGER` keys on `sale_items`, both movement tables, `distribution_lines`, `stock_count_lines`, `promo_claims`, `petty_cash_entries`, `activity_log`, `message_outbox`, `reset_runs` |
| Enumerations   | `CHECK (col IN (…))`. The two exceptions are `activity_log.action`/`record_kind` and the `reference_kind` columns, whose value lists live in `domain/` so a new action needs no migration                                                                          |
| Foreign keys   | All `ON DELETE RESTRICT`. Indexed, except those to `users` and `branches`, which are small and never deleted outside a reset (`users.branch_id` is indexed, because a query needs it)                                                                              |
| Branch column  | `branch_id` is `NOT NULL` on every operational record and immutable after insert (trigger). `NULL` means "the business as a whole" only on `activity_log` and `message_outbox`                                                                                     |
| Stock location | `stock_location` on the two supply tables is the literal `'central'` or a branch id, with `branch_id` mirroring it under a CHECK. The central store is never a row in `branches`                                                                                   |
| Timestamps     | Mutable tables have `created_at` and `updated_at`; append-only tables and balance rows have one of the two (the exception to `.claude/rules/database-conventions.md`, recorded in ADR 0006)                                                                        |
| Free text      | Length as a CHECK; the FR-23 character rule in Zod. Rendered as text by React, never as HTML                                                                                                                                                                       |

These depart from `.claude/rules/database-conventions.md` (`bigint`, `timestamptz`) because
SQLite has no such types; ADR 0006 records it.

## Tables

Thirty-two tables. "Reset" means the hourly reset deletes the rows and rewrites them from the
seed; "high-water" means it keeps the row and only raises the value.

```
                     branches ─────────────────────────────────────┐
                        │  │                                       │
   users ───────────────┘  │                                       │ branch_id on every
     │                     │                                       │ operational record
     │     categories ──< products ──< product_stock >─────────────┤
     │                        │  │                                 │
     │                        │  └──< product_stock_movements >────┤
     │                        │              │        │            │
     │                        │              │        └──< stock_count_lines >── stock_counts
     │                        └──< sale_items >── sales ───────────┤
     │                        │                   │                │
     │     supply_items ──< recipe_components      └── promo_claims ─── promos ──< promo_branches
     │          │  │                                                │
     │          │  └──< supply_stock >─────────────────────────────┤
     │          └──< supply_stock_movements >── distributions ──< distribution_lines
     │
     └── expenses · deposits · attendance_records · staff_notes · petty_cash_accounts
         petty_cash_entries · sale_sequences · activity_log · message_outbox

   shop_settings (1 row) · demo_state (1 row) · visitor_counters (14 rows) · reset_runs
```

### Identity and configuration

| Table               | Purpose                                                              | Key / uniqueness                                        | Reset |
| ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------- | ----- |
| `shop_settings`     | One row: business name, city, time zone, currency, low-stock default | `id = 1`                                                | yes   |
| `branches`          | The branches, with the per-branch tax setting and the protected flag | `id`; UNIQUE `code`; UNIQUE `name` NOCASE               | yes   |
| `users`             | The owner and the branch staff, with their bcrypt hashes             | `id`; UNIQUE `sign_in_name` NOCASE; one owner (partial) | yes   |
| `categories`        | Product categories                                                   | `id`; UNIQUE `name` NOCASE                              | yes   |
| `products`          | The catalogue: price, HPP, HPP source, whether stock is tracked      | `id`; UNIQUE `sku`                                      | yes   |
| `supply_items`      | Ingredients and packaging, with their unit and unit cost             | `id`; UNIQUE `name` NOCASE                              | yes   |
| `recipe_components` | How much of a supply item one unit of a product consumes             | (`product_id`, `supply_item_id`)                        | yes   |

### Stock

| Table                     | Purpose                                                       | Key / uniqueness                                                 | Reset |
| ------------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------- | ----- |
| `product_stock`           | One branch's balance of one tracked product                   | (`branch_id`, `product_id`)                                      | yes   |
| `product_stock_movements` | The branch product ledger                                     | `id`; UNIQUE (`sale_id`,`product_id`,`type`), `idempotency_key`  | yes   |
| `supply_stock`            | One location's balance of one supply item (central or branch) | (`stock_location`, `supply_item_id`)                             | yes   |
| `supply_stock_movements`  | The supply ledger, one per location                           | `id`; UNIQUE `idempotency_key`                                   | yes   |
| `distributions`           | One movement of supplies between central and one branch       | `id` (client UUID)                                               | yes   |
| `distribution_lines`      | What that distribution moved                                  | `id`; UNIQUE (`distribution_id`, `supply_item_id`)               | yes   |
| `stock_counts`            | One branch's physical count for one business date             | `id`; partial UNIQUE (`branch_id`,`business_date`) WHERE pending | yes   |
| `stock_count_lines`       | One counted product, its variance and the owner's decision    | `id`; UNIQUE (`stock_count_id`, `product_id`)                    | yes   |

### Sales

| Table            | Purpose                                                        | Key / uniqueness                                                 | Reset      |
| ---------------- | -------------------------------------------------------------- | ---------------------------------------------------------------- | ---------- |
| `sales`          | One sale at one branch, with its totals and its single payment | `id` (client UUID); UNIQUE `sale_number`                         | yes        |
| `sale_items`     | The lines: a snapshot of what was sold, **including the HPP**  | `id`; UNIQUE (`sale_id`,`product_id`), (`sale_id`,`line_number`) | yes        |
| `sale_sequences` | The transaction-number counter per branch and business date    | (`branch_id`, `business_date`)                                   | high-water |

### Cash

| Table                 | Purpose                                                | Key / uniqueness                                                      | Reset |
| --------------------- | ------------------------------------------------------ | --------------------------------------------------------------------- | ----- |
| `expenses`            | One expense, from the till or from petty cash          | `id` (client UUID)                                                    | yes   |
| `petty_cash_accounts` | One petty-cash balance per branch                      | `branch_id`                                                           | yes   |
| `petty_cash_entries`  | The petty-cash ledger, signed                          | `id`; UNIQUE (`expense_id`,`kind`), `idempotency_key`                 | yes   |
| `deposits`            | One cash deposit per branch and date, and its decision | `id`; partial UNIQUE (`branch_id`,`business_date`) WHERE not rejected | yes   |

**Who writes what (slice 3).** `features/cash` is the only writer of all four tables, and
`features/cash/repository.applyPettyCashEntry` is the only writer of `petty_cash_accounts` and
`petty_cash_entries` — it moves the balance and appends the ledger row in one guarded update,
which is what keeps invariant C true (the shape of the guarded decrement below).

Two modules read a table they do not own, as `features/supply` reads `supply_items`:
`features/cash` reads `sales` for the cash takings the FR-50 arithmetic starts from, and
`features/reports` reads `expenses`, `petty_cash_entries` and `deposits` for FR-59 and for the
dashboard's "deposits to confirm" count.

**The FR-50 arithmetic, as queries.** Expected cash for one branch and business date is
`SUM(sales.total_amount) WHERE status = 'completed' AND payment_method = 'cash'`
minus `SUM(expenses.amount) WHERE status = 'recorded' AND source = 'till'`, both for that
(`branch_id`, `business_date`). Each is served by an index: `sales (branch_id, business_date,
completed_at)` and `expenses (branch_id, business_date)`. `deposits.expected_cash_amount` is a
**snapshot** of that figure at submission, tied to `variance_amount` by a CHECK; the owner's
decision screen recomputes the figure and refuses a decision taken against a stale one
(`409 expected_cash_changed`), and it never rewrites the snapshot.

### People, promotions, governance, demo

| Table                | Purpose                                                        | Key / uniqueness                                      | Reset      |
| -------------------- | -------------------------------------------------------------- | ----------------------------------------------------- | ---------- |
| `attendance_records` | One clock-in or clock-out. **No image column exists**          | `id`; UNIQUE (`staff_user_id`,`business_date`,`kind`) | yes        |
| `staff_notes`        | A note from branch staff to the owner, read once               | `id`                                                  | yes        |
| `promos`             | A promotion: rule, period, claim limit                         | `id`; UNIQUE `name` NOCASE                            | yes        |
| `promo_branches`     | Which branches a promo applies to                              | (`promo_id`, `branch_id`)                             | yes        |
| `promo_claims`       | One claim, which exists only as part of a stored sale          | `id`; UNIQUE `sale_id`                                | yes        |
| `activity_log`       | One entry per state-changing request                           | `id`                                                  | yes        |
| `message_outbox`     | The simulated WhatsApp outbox. `status` admits only `not_sent` | `id`                                                  | yes        |
| `visitor_counters`   | One row per capped area, with its cap                          | `area`                                                | to 0       |
| `demo_state`         | One row: last reset boundary and the reset flag                | `id = 1`                                              | updated    |
| `reset_runs`         | One row per reset run                                          | `id`                                                  | kept (200) |

Column lists, types and every CHECK are in `src/db/schema.ts` and `drizzle/0000_r2_baseline.sql`;
they are not repeated here.

## Relationships

- A branch has zero or more staff accounts; a staff account belongs to exactly one branch. The
  owner belongs to none (`CHECK ((role = 'owner') = (branch_id IS NULL))`).
- A branch has one balance row for every tracked product and one petty-cash account; a balance
  row belongs to exactly one branch and one product.
- A product belongs to exactly one category; a category has zero or more products.
- A product has zero or more recipe components; a supply item is used by zero or more products.
- A sale belongs to exactly one branch and has one or more lines; a line belongs to exactly one
  sale and names exactly one product.
- A sale has at most one promo claim; a claim belongs to exactly one sale, promo and branch.
- A movement belongs to exactly one branch (or one stock location) and one item, and optionally
  to one sale, one count or one distribution.
- A distribution belongs to exactly one branch and has one or more lines; its two ledger halves
  are one `distribution_out` and one `distribution_in` row per line.
- A count belongs to one branch and one business date and has one line per tracked product; a
  confirmed line with a non-zero variance points at exactly one adjustment movement.
- A deposit belongs to one branch and one business date; at most one is not rejected.

## The invariants

Each is one query in `src/db/integrity.ts`. All of them run **inside the reset transaction
before it commits** (any row throws, which rolls the reset back and leaves the previous data,
NFR-4) and in the integration and concurrency tests.

P, S and C are ledger invariants: a maintained balance must equal the sum of its ledger. **A**
is not a balance; it is the set of rules of FR-52 and FR-53 that cross rows and therefore
cannot be a constraint. It is in the same file, runs at the same point, and reports in the same
shape, because it is the same kind of claim: something the schema cannot refuse on its own.

| Invariant | Statement                                                                                                                                                                                                                                                                                                                                                                                                       |
| --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **P**     | For every row of `product_stock`, `quantity_on_hand` = the sum of that branch's movements for that product. No movement exists for an untracked product; no movement exists for a (branch, product) pair with no balance row; no balance row is untracked                                                                                                                                                       |
| **S**     | For every row of `supply_stock`, `quantity_on_hand` = the sum of the movements at that `stock_location`. No movement exists at a location with no balance row. **The two halves of a distribution cancel**: the movements of one distribution for one item sum to 0 (added in slice 2, FR-46)                                                                                                                   |
| **C**     | For every row of `petty_cash_accounts`, `balance_amount` = the sum of `amount_delta` for that branch. No entry exists for a branch with no account row. **The ledger agrees with the expenses that caused it** (added in slice 3, FR-49): an expense paid from petty cash has exactly one `expense` row, a voided one also has its `expense_void` reversal, and an expense paid from the till has no row at all |
| **A**     | Added in slice 4 (FR-52, FR-53). No `attendance_records` row of kind `clock_out` exists without a `clock_in` for the same `staff_user_id` and `business_date`; no `staff_notes` row is marked read by an account whose role is not `owner`; and no attendance row's `recorded_at` falls outside the `business_date` beside it when read in WIB                                                                  |

Three balances, one discipline. A fourth balance added later must follow the same pattern: one
writer function, one guarded update, one invariant query, one test.

Why the third clause of A is worth a query. `business_date` is **derived** from
`recorded_at` by `businessDateOf` and then stored, so the two can only disagree if something
wrote them separately — a seed, a fixture or a raw insert. Nothing else in the database would
notice: every date-filtered read of attendance would simply be wrong. The clause caught a
synthetic instant in `src/db/constraints.test.ts`'s own fixture the first time it ran.

`UNIQUE (expense_id, kind)` on `petty_cash_entries` is what makes invariant C's third clause a
correspondence in both directions: it forbids a second `expense` or `expense_void` row for the
same expense, and the clause forbids a missing one. That is also why **the amount and the
source of an expense already paid from petty cash cannot be edited** — the ledger row that took
the money out is append-only, so the correction is a void, which appends the reversal, and a
new expense (`api.md`, `PATCH /api/v1/expenses/{id}`).

## The guarded decrement

The only concurrency control the product depends on (FR-16, NFR-4). One statement shape serves
all three balances and both directions:

```sql
UPDATE product_stock
   SET quantity_on_hand = quantity_on_hand + :delta, updated_at = :now
 WHERE branch_id = :branchId AND product_id = :productId
   AND quantity_on_hand + :delta >= 0;
```

- Zero rows changed means insufficient stock **at that branch** or no balance row. Both are
  reported as `insufficient_stock` with that branch's available quantity; the service collects
  every failing line, then throws, and the whole transaction rolls back (nothing partial, FR-10).
- `CHECK (quantity_on_hand BETWEEN 0 AND 99999999)` is the backstop if a code path forgets the
  predicate. The owner-entry ceiling of 99.999 is in the service; the database ceiling is wider
  so that a void, which returns what a sale took, is never refused.
- The same shape guards `supply_stock.quantity_on_hand` (distribution, adjustment) and
  `petty_cash_accounts.balance_amount` (an expense paid from petty cash).
- Because the predicate names the branch, two branches selling their own last unit both succeed;
  two cashiers at one branch selling the same last unit cannot both succeed.
- A balance must be written **only** by the one function that also appends the ledger row, in
  the same transaction: `stock.applyProductMovement`, `supply.applySupplyMovement`,
  `cash.applyPettyCashEntry`.

## Status transitions

| Table               | Allowed transitions                                 | How                                                                                                                     |
| ------------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `sales`             | `completed → void`                                  | Guarded `UPDATE … WHERE id = ? AND status = 'completed'`; a trigger refuses anything else, including a change of branch |
| `deposits`          | `submitted → confirmed`, `submitted → rejected`     | Guarded `UPDATE … WHERE id = ? AND status = 'submitted'`; zero rows → `409 deposit_already_decided`                     |
| `stock_counts`      | `pending → settled`                                 | Guarded update; zero rows → `409 count_already_settled`                                                                 |
| `expenses`          | `recorded → void`                                   | Guarded update; zero rows → `409 expense_already_void`                                                                  |
| `stock_count_lines` | `pending → confirmed`, `pending → rejected`         | Inside the count's settle transaction                                                                                   |
| `staff_notes`       | unread → read (`read_by_id` and `read_at` together) | Guarded `UPDATE … WHERE id = ? AND read_at IS NULL`                                                                     |

Every transition also sets its own timestamp column, and a CHECK keeps the status and those
columns in step (a `void` sale has all three of `voided_at`, `voided_by_id`, `void_reason`; a
`rejected` deposit has a `reject_reason`; a `settled` count has `settled_by_id` and `settled_at`).

## Triggers (`drizzle/0001_r2_triggers.sql`)

Forty-seven, in five families. `src/db/constraints.test.ts` asserts the count, so a lost trigger
fails the build.

| Family                                                                                                                                                                                                                  | Effect                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `products_track_stock_immutable`                                                                                                                                                                                        | Aborts an update that changes `track_stock`                                                                          |
| `sales_only_void_transition`                                                                                                                                                                                            | Aborts any update of `sales` other than `completed → void` with all twenty other columns equal, `branch_id` included |
| `*_no_update` on `sale_items`, `product_stock_movements`, `supply_stock_movements`, `distributions`, `distribution_lines`, `promo_claims`, `petty_cash_entries`, `activity_log`, `message_outbox`, `attendance_records` | Abort every update: append-only tables                                                                               |
| `*_branch_immutable` on `sales`, `expenses`, `deposits`, `stock_counts`, `staff_notes`                                                                                                                                  | Abort an update that changes `branch_id` (FR-39). `users.branch_id` stays mutable on purpose (FR-40)                 |
| `branches_protected_row`, `users_protected_row`, `*_protected_flag_immutable`, `branches_protected_no_delete`                                                                                                           | Abort activating or deactivating a protected row, abort changing the flag itself, abort deleting a protected branch  |
| `*_no_delete` on twenty-two resettable tables                                                                                                                                                                           | Abort a delete unless `(SELECT reset_in_progress FROM demo_state) = 1`                                               |
| `visitor_counters_no_delete`, `demo_state_no_delete`, `visitor_counters_cap_immutable`                                                                                                                                  | Abort a delete **even during the reset**, and abort a change to an area or its cap                                   |

Eight tables deliberately have **no** blanket `*_no_delete` trigger, because each has a
legitimate delete outside the reset: `branches` (`DELETE /api/v1/branches/{id}` for an empty
branch; protected rows are still guarded), `categories` (`DELETE /api/v1/categories/{id}`),
`promo_branches` and `recipe_components` (rewritten as a set when a promo or a recipe is edited),
the three balance tables `product_stock`, `supply_stock` and `petty_cash_accounts` (their rows go
with the branch they belong to), and `reset_runs` (trimmed to the newest 200 rows).

## Rules not in the DDL

Enforced by services; each one has an integration test rather than a constraint.

1. **Balance rows are created eagerly.** Creating a tracked product inserts a `product_stock`
   row for every branch at 0; creating a branch inserts one for every tracked product at 0, one
   `petty_cash_accounts` row at 0 and one `supply_stock` row per supply item at 0; creating a
   supply item inserts a `supply_stock` row for `central` and for every branch. All inside the
   creating transaction. Without this the guarded decrement starts failing for legitimate sales.
2. **HPP of a recipe product.** When `hpp_source = 'recipe'`, the service recomputes
   `products.hpp_amount` whenever the recipe or any component's `cost_per_unit_amount` changes,
   in one transaction, and logs one activity entry per rewritten product. The sale path reads
   one column and never joins a recipe.
3. **Branch administration logs with `branch_id = NULL`.** Every foreign key is
   `ON DELETE RESTRICT` and `activity_log` is append-only, so an entry that names the branch it
   created would make `DELETE /api/v1/branches/{id}` permanently impossible. Entries about
   creating, renaming or deactivating a branch are business-wide and carry `NULL`.
4. **Cost confidentiality.** Only `features/reports` and `features/catalog` may select
   `products.hpp_amount`, `sale_items.hpp_amount` or `supply_items.cost_per_unit_amount`, and
   only on owner-only routes (architecture §4 rule 7, §8.4). The database cannot enforce this.
5. **One claim per promo limit.** `promos.max_claims` is checked against
   `COUNT(promo_claims)` inside the sale transaction; no constraint can express it.
6. **A zero-variance count line** may be `confirmed` with no movement; a confirmed line with a
   non-zero variance must carry exactly one. The CHECK is
   `(decision = 'confirmed' AND variance <> 0) = (movement_id IS NOT NULL)`.
7. **`visitor_counters` is never inserted or deleted by the application.** The fourteen rows and
   their caps come from `0001_r2_triggers.sql`. The reset sets `used_count = 0` with an UPDATE;
   a delete and a change of cap are both refused by a trigger. Boot and reset code that inserts
   these rows will fail.
8. **`demo_state` must exist** before any delete can happen: every `*_no_delete` trigger reads
   it. Boot upserts the single row; the migration does not, so that an existing boot upsert
   cannot conflict.

## The two append-only tables, read (slice 6)

`activity_log` and `message_outbox` were written from slice 1 and slice 3 and read by nothing
until slice 6. Both readers are reads in the strict sense: there is no endpoint, no update, no
delete, and the `*_no_update` triggers abort an update whatever the application intends.

| Property                   | `activity_log` (FR-61)                                                            | `message_outbox` (FR-64)                        |
| -------------------------- | --------------------------------------------------------------------------------- | ----------------------------------------------- |
| Read by                    | `/log-aktivitas`, owner only (`activity.read`)                                    | `/pengaturan/pesan`, owner only (`outbox.read`) |
| Order                      | `created_at DESC, id DESC`                                                        | `created_at DESC, id DESC`                      |
| Page                       | 50, clamped to the last page                                                      | 50, clamped to the last page                    |
| Date filter                | Business-date range converted to half-open instant bounds by `businessDateBounds` | The same                                        |
| `branch_id IS NULL` read   | As "Pusat" or "Seluruh usaha", decided by `BUSINESS_WIDE_ACTIONS`                 | As "Seluruh usaha"                              |
| Excluded by a branch scope | Yes: a null-branch row is not the selected branch's                               | Yes                                             |

**Why the order needs `id` as well as `created_at`.** Both tables are appended to inside the
transaction of the thing they describe, so two rows of one transaction share `created_at` to
the millisecond — the two halves of a deposit decision, for instance. `id` is `AUTOINCREMENT`,
so it gives the order a total ordering; without it a page boundary falling between two tied
rows could show one of them on both pages and the other on neither.

**What the readers may not show.** `users.sign_in_name` is an address and never leaves the
sign-in page and the staff admin screens: the log names an account by `display_name` and
`actor_role` only (NFR-7, BR-6). `message_outbox.recipient_label` is a role and a branch name
and its CHECK refuses six consecutive digits, so no telephone number can be stored there
however the application is configured. Neither reader exposes a column either table does not
have, and no column anywhere holds an address, a telephone number or an image.

## Caps (FR-34, architecture 10.3)

One `visitor_counters` row per area, incremented inside the creating transaction, with
`CHECK (used_count BETWEEN 0 AND cap_count)` as the backstop behind the service's own check and
`429 <area>_cap_reached` as the answer.

| Area            | Cap  | Area             | Cap | Area           | Cap  |
| --------------- | ---- | ---------------- | --- | -------------- | ---- |
| `sales`         | 2000 | `staff_accounts` | 24  | `promos`       | 50   |
| `stock_entries` | 2000 | `expenses`       | 500 | `promo_claims` | 2000 |
| `products`      | 200  | `deposits`       | 200 | `supply_items` | 100  |
| `categories`    | 30   | `attendance`     | 500 | `stock_counts` | 200  |
| `branches`      | 8    | `notes`          | 200 |                |      |

`stock_entries` counts owner stock movements (stock-in, adjustment, each distribution line, each
confirmed count variance). Sale and void movements are not counted; the `sales` cap bounds them.
`expenses` counts one per recorded expense and `deposits` one per submitted deposit, replays
excluded. A **petty-cash top-up has no area**: `visitor_counters.area` is fixed by a CHECK at
these fourteen values and architecture 10.3 lists none for it, so the `changes` rate limit and
the Rp 100.000.000 balance ceiling are what bound it (open issue for the next schema change).

## Denormalisations, and why each is correct

| What                                                                                  | Why                                                                                                                                                 |
| ------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sale_items` copies product name, SKU, category name, unit price **and HPP**          | An invoice and a margin figure must not change when the catalogue or a cost does (FR-18, FR-42). Receipts read only the snapshot and never show HPP |
| `sales` stores subtotal, discounts, tax rate, tax, total, received and change         | Fixed at completion, never recomputed. Table CHECKs tie them together                                                                               |
| `product_stock`, `supply_stock`, `petty_cash_accounts` keep a balance beside a ledger | A `SUM` over a ledger cannot be the subject of a conditional UPDATE, and the conditional UPDATE is what makes NFR-4 true                            |
| `stock_count_lines.recorded_quantity` and `variance`                                  | The balance at the moment of counting, and a derived column the CHECK pins to its two inputs                                                        |
| `deposits.expected_cash_amount`                                                       | What the FR-50 arithmetic said when the deposit was submitted, so the owner can compare it with the recomputation at decision time                  |
| `supply_stock.branch_id` beside `stock_location`                                      | The mirror that carries the real foreign key while `'central'` stays a value, not a branch row (ADR 0008)                                           |

Running balances are **not** stored. The stock card computes them at read time with
`SUM(quantity_delta) OVER (PARTITION BY branch_id, product_id ORDER BY id)`.

## Indexes

Fifty-two, each with the query it serves.

| Index                                                                      | Serves                                                                                                                                                             |
| -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `sales (branch_id, business_date, completed_at)`                           | Staff history, branch report and dashboard, expected cash for a branch date                                                                                        |
| `sales (business_date, branch_id)`                                         | All-branch report and dashboard over a range                                                                                                                       |
| `sales (sale_number)` unique                                               | Find by exact transaction number                                                                                                                                   |
| `sales (promo_id)`                                                         | Promo claim report; foreign key                                                                                                                                    |
| `sale_items (sale_id, product_id)` unique                                  | Sale detail; the join the reports use for product, category and cost                                                                                               |
| `sale_items (sale_id, line_number)` unique                                 | Line order on a receipt                                                                                                                                            |
| `sale_items (product_id)`                                                  | Foreign key; the product report                                                                                                                                    |
| `product_stock (product_id)`                                               | One product across all branches (owner product page)                                                                                                               |
| `product_stock_movements (branch_id, product_id, id)`                      | Stock card for one item at one branch, newest first with a running balance                                                                                         |
| `product_stock_movements (sale_id, product_id, type)` unique               | Void: read a sale's movements; the double-reversal guard                                                                                                           |
| `product_stock_movements (idempotency_key)` unique                         | Replay of an owner stock entry                                                                                                                                     |
| `product_stock_movements (stock_count_id)`                                 | Which adjustments a confirmed count produced                                                                                                                       |
| `product_stock_movements (product_id)`                                     | Foreign key only (the composite above leads with the branch)                                                                                                       |
| `supply_stock (supply_item_id)`                                            | One supply item across central and every branch (`/monitor-stok`)                                                                                                  |
| `supply_stock_movements (stock_location, supply_item_id, id)`              | Central and branch supply ledgers                                                                                                                                  |
| `supply_stock_movements (distribution_id)`                                 | The two halves of one distribution                                                                                                                                 |
| `supply_stock_movements (supply_item_id)`, `(idempotency_key)` unique      | Foreign key; replay of an owner supply entry                                                                                                                       |
| `distribution_lines (distribution_id, supply_item_id)` unique              | One line per item in a distribution                                                                                                                                |
| `distribution_lines (supply_item_id)`                                      | Foreign key                                                                                                                                                        |
| `expenses (branch_id, business_date)`                                      | Expected cash; branch expense list; report by branch                                                                                                               |
| `expenses (business_date)`                                                 | All-branch expense report                                                                                                                                          |
| `deposits (branch_id, business_date)` partial unique WHERE not rejected    | One live deposit per branch and date                                                                                                                               |
| `deposits (status, business_date)`                                         | The owner's confirmation queue and the dashboard count                                                                                                             |
| `stock_counts (branch_id, business_date)` partial unique WHERE pending     | One open count per branch and date                                                                                                                                 |
| `stock_counts (status, business_date)`                                     | Variances awaiting the owner                                                                                                                                       |
| `stock_count_lines (stock_count_id, product_id)` unique                    | One line per product in a count                                                                                                                                    |
| `stock_count_lines (product_id)`, `(movement_id)`                          | Foreign keys                                                                                                                                                       |
| `attendance_records (staff_user_id, business_date, kind)` unique           | The second clock-in guard                                                                                                                                          |
| `attendance_records (branch_id, business_date)`                            | The owner's attendance monitor                                                                                                                                     |
| `staff_notes (branch_id, created_at)`                                      | Branch notes, newest first                                                                                                                                         |
| `staff_notes (created_at)` partial WHERE `read_at IS NULL`                 | The dashboard's unread count                                                                                                                                       |
| `promo_claims (promo_id, branch_id)`                                       | Claim count for the limit check and the report                                                                                                                     |
| `promo_claims (sale_id)` unique                                            | One claim per sale                                                                                                                                                 |
| `activity_log (branch_id, id)`, `activity_log (created_at)`                | `/log-aktivitas`: the branch predicate, and the half-open instant range                                                                                            |
| `petty_cash_entries (branch_id, id)`                                       | The branch's petty-cash ledger with a running balance                                                                                                              |
| `petty_cash_entries (expense_id, kind)` unique, `(idempotency_key)` unique | One entry per expense and kind; replay of a top-up                                                                                                                 |
| `message_outbox (branch_id, id)`                                           | `/pengaturan/pesan`: the branch predicate. **No `created_at` index**: the table is bounded by seven event kinds and the per-area caps, so one would be speculative |
| `users (branch_id)`                                                        | Staff of a branch; "branch has staff" when deactivating                                                                                                            |
| `users (sign_in_name)` unique NOCASE, `users (role)` partial unique        | Sign-in; exactly one owner                                                                                                                                         |
| `products (sku)` unique, `products (category_id)`                          | SKU uniqueness; "category has no products"                                                                                                                         |
| `branches (code)` unique, `branches (name)` unique NOCASE                  | Transaction-number prefix; name uniqueness                                                                                                                         |
| `categories (name)`, `supply_items (name)`, `promos (name)` unique NOCASE  | Case-insensitive name uniqueness                                                                                                                                   |
| `recipe_components (supply_item_id)`                                       | Which products a component cost change must rewrite (and the foreign key)                                                                                          |

No index for status filters on `sales`, product search, or low stock: about 13.000 sales, 1.600
balance rows and 200 products make those range or full scans by design. Product search runs in
the browser over the loaded catalogue (FR-4).

## Concurrency and idempotency

- Every write use case is exactly one transaction opened with `BEGIN IMMEDIATE`
  (`writeTransaction` in `src/db/client.ts`). SQLite admits one writer at a time, so writers are
  serialised and each sees committed data.
- The data layer is synchronous. No `await` may appear inside a transaction: better-sqlite3
  commits at the first one. ESLint forbids `async` and `await` in `repository.ts` files.
- Page reads go through `readTransaction`, one snapshot per page.
- **Idempotency.** Every endpoint that creates a record takes a client-generated UUID `id` that
  becomes the primary key; the transaction selects by it first and answers `200` with the stored
  record if it exists. Where the primary key is an integer the request id goes in
  `idempotency_key` (`product_stock_movements`, `supply_stock_movements`,
  `petty_cash_entries.top_up`) or the natural key does the work
  (`petty_cash_entries (expense_id, kind)`, `product_stock_movements (sale_id, product_id, type)`).
  Decisions are idempotent through their guarded status transition, which answers `409` the
  second time.

## Transaction numbers (ADR 0011)

`CODE-YYMMDD-NNNN`: the branch's code, the WIB business date, and a per-branch per-date counter
taken inside the sale transaction with

```sql
INSERT INTO sale_sequences (branch_id, business_date, last_value, updated_at)
VALUES (:branchId, :businessDate, 1, :now)
ON CONFLICT (branch_id, business_date) DO UPDATE SET last_value = last_value + 1, updated_at = :now
RETURNING last_value;
```

Printed zero-padded to four digits, longer above 9.999; refused with `sale_number_exhausted`
above 99.999 (`CHECK (last_value BETWEEN 1 AND 99999)`).

**The reset raises the counter, it never restores it:**
`UPDATE sale_sequences SET last_value = MAX(last_value, :seededCount) …`, and it deletes only the
rows whose business date has left the seeded window. That is why no transaction number is ever
issued to two different sales, even across reset cycles. A reviewer who inspects
`sale_sequences` will see a counter above the number of sales present; that is correct.

## Reset

`runReset(boundary, trigger)` in `src/features/demo/reset.ts`:

1. Insert a `reset_runs` row with outcome `running`.
2. Generate the seed in memory, **outside any transaction**; requests keep being served.
3. One synchronous `BEGIN IMMEDIATE` transaction:
   - set `demo_state.reset_in_progress = 1` (this is what unlocks the `*_no_delete` triggers);
   - delete the resettable tables in `RESET_DELETE_ORDER` (`src/db/integrity.ts`) — children
     before parents, `stock_count_lines` before `product_stock_movements`, `activity_log` and
     `message_outbox` before `users`, `branches` last;
   - restore `shop_settings` with an UPDATE;
   - insert the seed with prepared statements;
   - **raise** every `sale_sequences` row to `MAX(last_value, seeded_count)` and delete the rows
     outside the seeded window;
   - set every `visitor_counters.used_count` to 0 with an UPDATE (never a delete);
   - run invariants P, S, C and A and throw if any returns a row;
   - set `last_reset_at`, clear `reset_in_progress`, commit.
4. `PRAGMA wal_checkpoint(TRUNCATE)`; update the `reset_runs` row; keep the newest 200 rows.

Step 3 is one synchronous call on the server's only JavaScript thread, so no request runs during
it and none can see a partly reset database. A failure in step 2 or 3 rolls back, leaves the
previous data, records the run as `failed`, and is retried at the next hour boundary.

## Seed (demo data)

Specified in [architecture 11.1](../../../docs/products/pos/03-architecture.md), written in
`src/features/demo/seed/`. It is deterministic for a given reset boundary: the same boundary
regenerates the same rows, and each cycle rewrites rather than appends. Built for slices 1 to 3:

| What                                                      | How it is built                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 4 branches, 5 accounts, 7 categories, 36 products         | Constants (`branches.ts`, `catalog.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Sales over 61 business dates                              | Per (branch, date) from a generator seeded with that pair, so a past date never changes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `product_stock_movements` and `product_stock`             | Solved **backwards** per (branch, product) by `plan-stock.ts`: the sales, voids, damage, loss and confirmed count differences are fixed, and the stock-in quantities are chosen to land on a target balance without ever going below zero                                                                                                                                                                                                                                                                                                                                                                                                              |
| 15 supply items and 5 recipes                             | Constants (`supplies.ts`). A product with a recipe carries the derived cost and `hpp_source = 'recipe'`; the two products whose cost changed in the past deliberately have none                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `supply_stock_movements`, `distributions`, `supply_stock` | Built **forwards** from zero by `plan-supply.ts`: a central delivery when the central balance is below one delivery's worth, a distribution to each open branch two hours later, and the branch's own usage as an adjustment five days on (FR-44: no sale consumes an ingredient)                                                                                                                                                                                                                                                                                                                                                                      |
| `stock_counts` and `stock_count_lines`                    | Planned by `plan-counts.ts` **before** the product ledger, because a confirmed difference is an adjustment the solver must work around; each line's `recorded_quantity` is then read out of the finished ledger, so the stored three figures agree with it                                                                                                                                                                                                                                                                                                                                                                                             |
| `stock_counts` pending row timing                         | The branch's open count for today is dated a quarter of an hour before the seed's own instant, or 22.00 WIB, whichever is earlier. The seed's instant is the **reset boundary**, so at the 00.00 WIB reset it is the start of the business date itself and no count for today can be dated at all: during that one hour the demo has no pending count, as it has no sales, no deposit and no attendance for the new date. The shop has not opened (found in slice 4)                                                                                                                                                                                   |
| `attendance_records`, `staff_notes`                       | Built per branch by `plan-people.ts` (slice 4). One clock-in around 06.45–07.20 WIB and one clock-out around 21.50–22.30 WIB per branch per date it traded, both clamped inside that business date so invariant A holds by construction; about one record in six carries `tanpa_foto` so both markers are on screen. **Cabang Dago's today is left free** so a visitor can clock in, and one past date at Cabang Buah Batu has no clock-in at all, which is the one seeded `no_clock_in` outbox row. Up to four notes per branch, the newest of each left unread for the owner's worklist; a read note is read by the owner, which invariant A asserts |
| `expenses`, `petty_cash_entries`, `petty_cash_accounts`   | Built **forwards** per branch by `plan-cash.ts`, with the running balance carried along, so no seeded petty-cash expense is one the application would have refused and invariant C holds by construction. A monthly top-up, 2–5 expenses per branch per week across every category, and one voided petty-cash expense per branch with its reversal                                                                                                                                                                                                                                                                                                     |
| `deposits`                                                | One per active branch per past date it took cash, by `plan-cash.ts`: `expected_cash_amount` is computed from the seeded cash sales and till expenses of that (branch, date), so the owner's decision screen recomputes the same figure. Most confirmed, a few short, one surplus with its reason, one rejected followed by the corrected deposit for the same date                                                                                                                                                                                                                                                                                     |
| `message_outbox`                                          | `daily_closing` per branch per past date (seed-only: no request can produce one), plus `deposit_submitted` for the deposits still waiting and `deposit_decided` for those decided in the last three days. `status` is the literal `not_sent`                                                                                                                                                                                                                                                                                                                                                                                                           |
| `activity_log`                                            | A sample across every action type, dense for the last seven dates — not one row per seeded write (architecture 11.1, open issue 6). Each sampled action carries **the record kind that action really appends** and **an actor whose role may perform it**: slice 6's reader exposed a prefix rule that gave nine actions `shop_settings` and the two `stock_count_*` actions `product_stock_movement`, and that credited the owner with clocking in, submitting a deposit, submitting a count and writing a staff note — four things architecture 8.5 forbids the owner                                                                                |

Two figures the seed holds itself to, both asserted in `generate.test.ts`:

- **No branch supply balance passes 999.** A branch's ingredient balances are the one supply
  figure a staff session can read (`/stok-harian`, F-14), and `cost-tokens.test.ts` treats a
  number above 999 that equals a seeded HPP as a cost leak. Small branch balances keep that
  check meaningful rather than coincidental.
- **The count waiting for the owner is never at Cabang Dago.** The first staff demo account
  belongs to it, so a visitor signing in there must be able to send today's count; the two other
  active branches have one waiting, which is what the owner's monitor shows.
- **Cabang Dago has no deposit for today either**, for the same reason: `/setor-kas` must offer
  the form to a visitor rather than "already sent". The other active branches have today's
  deposit waiting, so the owner always has something to decide.
- **Cabang Antapani ends the window with Rp 25.000 in petty cash**, deliberately, so the
  below-zero refusal of FR-49 is reachable in the demo without spending first.

All seed data is fictional and labelled as demo data. No real person, company, brand, telephone
number or identity number appears in it. Two structural guarantees back that up: no column
anywhere can hold an image, and `message_outbox.recipient_label` refuses six consecutive digits,
so a telephone number cannot be stored even by mistake (NFR-7, NFR-15 — both asserted in
`src/db/constraints.test.ts`).

## Decisions this schema made where the architecture was brief

Each is a judgement that the architecture's section 6 did not settle; a reviewer should check
these first.

| Decision                                                                                                                                                                                                           | Why                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `stock_count_lines` CHECK is `(decision = 'confirmed' AND variance <> 0) = (movement_id IS NOT NULL)` rather than the literal `(decision = 'confirmed') = (movement_id IS NOT NULL)`                               | A line counted exactly as recorded produces no adjustment, so the literal form would make it impossible to confirm one                                                          |
| `expenses` carries `void_reason` as free text 3–200 (the void endpoint sends `{ reason }`); `deposits` stores only the `reject_reason` enumeration and no free-text decision note (the decide endpoint sends none) | Follows the request shapes in architecture §7.2                                                                                                                                 |
| `petty_cash_entries` gains `idempotency_key`, required for `top_up` and forbidden otherwise                                                                                                                        | The table has an integer key, so the generalised idempotency of §6.6 rule 4 needs somewhere to put the request id                                                               |
| `branches.tax_rate_percent` is `NOT NULL` 1–25 even when `tax_enabled = 0`                                                                                                                                         | The PATCH endpoint can set either field alone; a stored rate makes re-enabling tax lossless                                                                                     |
| `sales.sale_number` has a shape CHECK (length 14–21, upper case, `*-NNNNNN-NNNN*`)                                                                                                                                 | Cheap, and it catches a formatting bug before it reaches a receipt                                                                                                              |
| `message_outbox.recipient_label` refuses six consecutive digits                                                                                                                                                    | Makes NFR-7 structural without rejecting a branch name such as "Cabang 2"                                                                                                       |
| `activity_log.action` and the `record_kind`/`reference_kind` columns have a shape CHECK, not a value list                                                                                                          | The value lists live in `domain/activity.ts`; a new action must not need a migration                                                                                            |
| `branches.code` additionally refuses the literal `CENTRAL`                                                                                                                                                         | So a branch code can never collide with the `'central'` stock location                                                                                                          |
| Timestamps added where section 6.2 listed none: `recipe_components`, `distribution_lines`, `stock_counts`, `stock_count_lines`, `staff_notes.updated_at`                                                           | The repository convention; the row is either append-only (one column) or mutable (two)                                                                                          |
| Creating a branch also inserts a `supply_stock` row per supply item, which section 6.4 does not list                                                                                                               | Otherwise a distribution to a new branch has no destination balance row and the guarded increment fails                                                                         |
| `promo_branches` has no timestamps                                                                                                                                                                                 | A pure link table rewritten as a set                                                                                                                                            |
| Creating a supply item inserts its `supply_stock` row for `'central'` and for every branch, written by `features/catalog` against the table `features/supply` owns                                                 | The mirror of the branch case above, and the same precedent: the creating feature makes the balance rows in its own transaction, or the guarded increment has nothing to update |
| A count line whose difference is beyond ±9.999 is refused when the count is submitted                                                                                                                              | `product_stock_movements.quantity_delta` is ±9.999, so the owner could never confirm such a line; the service refuses it at submission instead of at decision time              |
| `distributions` has no idempotency column: the client's request id **is** its primary key                                                                                                                          | A resent distribution is recognised by reading the row, which is the same guarantee the key column gives the two movement tables                                                |
| Seven foreign-key indexes beyond the architecture's list (see the index table)                                                                                                                                     | Section 6.1 requires an index on every foreign key except those to `users` and `branches`                                                                                       |
| `AUTOINCREMENT` on the ledger tables (`product_stock_movements`, `supply_stock_movements`, `petty_cash_entries`, `activity_log`, `message_outbox`, `reset_runs`) but not on the child line tables                  | Those tables use `id` as their order; a reused rowid after a reset would interleave a ledger                                                                                    |
| Eight tables have no blanket `*_no_delete` trigger (listed above), against section 6.4's "every resettable table"                                                                                                  | Each has a delete endpoint or a set-rewrite that the trigger would make impossible                                                                                              |
| `visitor_counters`' fourteen rows and their caps are inserted by `0001_r2_triggers.sql`, and both delete and cap change are refused                                                                                | A cap that is enforced only if some boot code remembered to insert the row is not enforced                                                                                      |
