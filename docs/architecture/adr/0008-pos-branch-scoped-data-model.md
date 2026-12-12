# 0008. Branch-scoped data model for Takar POS, with per-location stock ledgers

|            |                                                                                                                                              |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Status     | Accepted                                                                                                                                     |
| Date       | 2026-11-26                                                                                                                                   |
| Scope      | `apps/pos`                                                                                                                                   |
| Supersedes | The single-shop stock clause of [ADR 0006](0006-pos-embedded-database-and-reset.md). The rest of ADR 0006 stays in force (see "Decision" §5) |

## Context

PRD revision 2 of Takar POS (`docs/products/pos/02-prd.md`, 2026-11-26) turns a single-shop
demonstration point of sale into one business with a central store and four branches. The owner's
decisions of 2026-11-26 settle that it stays a public demo on the current stack.

The facts that make this a decision rather than an obvious change:

- Every operational record now belongs to exactly one branch and may never change branch (FR-39).
  Sales, stock movements, expenses, petty cash, deposits, attendance, notes, promo claims and
  activity-log entries are all affected.
- **A product no longer has one stock balance.** The deployed build keeps
  `products.stock_on_hand` as a maintained balance beside a ledger, guarded by
  `UPDATE … WHERE stock_on_hand >= :q` and `CHECK (stock_on_hand >= 0)` — the mechanism ADR 0006
  records and that the concurrency test proves. With branches, the same product has one balance per
  branch, and a new tracked product starts at 0 at every branch (FR-21).
- There are two kinds of stock-holding thing and two kinds of item: branches hold sellable product
  stock and also ingredient and packaging stock; the central store holds ingredient and packaging
  stock only and is never sold from (FR-24, FR-45, FR-46, PRD section 10). Products are never held
  centrally; a branch-to-branch transfer is explicitly out of scope.
- Selling prices, HPP, products, categories and recipes are the same at every branch; only stock
  and the tax setting are per branch (owner decision, PRD assumption 2). Tax is per branch
  (FR-36 amended), and `shop_settings` has `CHECK (id = 1)`.
- Transaction numbers must be unique across the business and carry the branch code (FR-18, owner
  decision). The recurrence defect QA found (open item 2) must be closed at the same time; that
  part is [ADR 0011](0011-pos-transaction-numbers-survive-the-reset.md).
- Data stays small and bounded: 4–8 branches, 36–200 products, 12–100 supply items, about 13.000
  sales in a reset cycle, about 1.600 balance rows. The concurrency requirement is unchanged: of
  two simultaneous sales of the last unit **at one branch**, exactly one succeeds (NFR-4).
- The database is still one disposable SQLite file rebuilt at every start, so there is no data to
  migrate and no backward-compatible schema change to design.

## Decision

We make the branch a first-class column and give every stock location its own balance row and
ledger.

1. **`branches`** is a table of identity and per-branch configuration: code (2–8 upper-case
   characters, unique), name, city, active flag, protected flag, and the branch's tax setting.
   `shop_settings` keeps only business-wide values.
2. **Every operational record carries `branch_id NOT NULL`**, taken from the session for staff and
   from the request for the owner, immutable after insert and enforced by a trigger. `NULL` means
   "the business as a whole" only in the activity log and the message outbox.
3. **`products.stock_on_hand` is removed.** Branch stock is `product_stock (branch_id, product_id)`
   with `quantity_on_hand`, and the ledger is `product_stock_movements`, which also carries
   `branch_id`. A row exists for every (branch, tracked product) pair, created when either side is
   created, so the guarded decrement is a plain `UPDATE`.
4. **Central and branch ingredient and packaging stock** is `supply_stock
(stock_location, supply_item_id)` with the ledger `supply_stock_movements`, where
   `stock_location` is the literal `central` or a branch id, and a nullable `branch_id` beside it
   carries the real foreign key, tied by `CHECK ((stock_location = 'central') = (branch_id IS NULL)
AND (branch_id IS NULL OR stock_location = branch_id))`. **The central store is not a row in
   `branches`.** Distribution between the two is a `distributions` record whose lines produce one
   guarded decrement at the source and one increment at the destination in one transaction.
5. **The guarded decrement and the invariant are restated per location**, and ADR 0006's clause
   that names `products.stock_on_hand` is superseded by this one. Everything else in ADR 0006 — the
   embedded SQLite file, `BEGIN IMMEDIATE` for every write, the client-generated id as the
   idempotency key, the disposable database, the in-process hourly reset, the 640 MB container and
   the single instance — is unchanged and still in force:

   ```sql
   UPDATE product_stock SET quantity_on_hand = quantity_on_hand - :q, updated_at = :now
    WHERE branch_id = :b AND product_id = :p AND quantity_on_hand >= :q;
   ```

   Zero rows changed means insufficient stock at that branch; the whole sale rolls back.
   `CHECK (quantity_on_hand >= 0)` is the backstop. The same statement shape guards
   `supply_stock.quantity_on_hand` and `petty_cash_accounts.balance_amount`, so three balances share
   one pattern and one test helper. Three invariant queries (branch product stock, supply stock,
   petty cash) run inside the reset transaction before it commits and in the tests.

6. **Cost is snapshotted per sale line.** `sale_items.hpp_amount` stores the HPP in force at
   completion, including every seeded historical line, so a price or cost change can never move a
   stored figure (FR-42) and cost of goods, gross profit and margin are computed from the snapshot
   only.
7. **The transaction number is `CODE-YYMMDD-NNNN`**, drawn from a per-branch, per-date sequence
   inside the sale transaction.

The tables, keys, indexes, triggers and invariants are specified in
`docs/products/pos/03-architecture.md` section 6; the authorisation half of the multi-branch model
is [ADR 0010](0010-pos-branch-and-cost-scope-per-request.md).

## Alternatives considered

| Option                                                                                        | Why it was not chosen                                                                                                                                                                                                                                                                                                                                                                                     |
| --------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep `products.stock_on_hand` and add a per-branch table beside it                            | Two sources of truth for the same quantity. Every write would have to maintain both, and the invariant would have to say which one wins. The column exists only because there was one shop.                                                                                                                                                                                                               |
| Drop the maintained balance and compute stock from the ledger at read time                    | It removes the invariant, but the conditional decrement is what makes "exactly one of two simultaneous sales succeeds" true (NFR-4), and a `SUM` over the ledger cannot be the subject of a conditional `UPDATE`. It would also put a window function in the checkout's hot path.                                                                                                                         |
| One generic `stock_balances (location, item_kind, item_id, quantity)` with one generic ledger | Fewer tables, but `item_id` would be a polymorphic reference with no foreign key, so "a movement for a product that does not exist" becomes possible, and the type enumerations would have to allow `sale` for supply items and `distribution_out` for products. Integrity is worth two extra tables at this size.                                                                                        |
| Make the central store a row in `branches` with an `is_central` flag                          | Superficially tidier, but it needs a guard on each of the eight branch-owned record types (no sale, staff account, deposit, expense, attendance record, note, promo or count at the central store) and a filter on every branch list and selector. The `stock_location` column needs one mirrored CHECK on two tables. A forgotten guard would be a silent data defect; a forgotten CHECK does not exist. |
| Per-branch prices, HPP, products and categories (full multi-tenancy per outlet)               | The owner settled that prices and HPP are the same everywhere (PRD assumption 2). Per-branch pricing adds a price table, a lookup per sale, and a per-branch margin that no longer compares like with like. No requirement asks for it.                                                                                                                                                                   |
| A `tenant_id` on every table and a generic row-level scoping layer                            | This is one business with branches, not many customers sharing a database. A branch filter on a query is a predicate, not a tenancy model; a generic layer would add machinery with no requirement behind it (the over-engineering check in the `architecture-design` skill).                                                                                                                             |
| Move to PostgreSQL now, since the model is no longer trivially single-shop                    | The reasons ADR 0006 gave still hold: about 70.000 disposable rows, one instance, a 700 MB shared budget, an atomic in-process reset that a second process makes harder, and no data that outlives an hour. Branch scoping is a column and an index, not a capability SQLite lacks. ADR 0006's revisit list is unchanged and still the trigger for this move.                                             |

## Consequences

- The stock mechanism the concurrency test proves is unchanged in kind, so the test is extended
  rather than rewritten: one branch's last unit, four branches' last units in parallel, the same
  sale id twenty times, and the last central unit distributed twenty times.
- Three balances now have the same guarded-update discipline (branch product stock, supply stock,
  petty cash) and three invariants are checked in the reset transaction instead of one. A fourth
  balance added later must follow the same pattern or it will fail review and the invariant tests.
- `product_stock` rows must be created eagerly: creating a tracked product inserts a row per
  branch, and creating a branch inserts a row per tracked product and a petty-cash row. At the
  caps (8 branches, 200 products) that is 1.600 rows, which is nothing; but the rule must be in
  the creating transaction or the guarded decrement starts failing for a legitimate sale.
- Every report and dashboard query gains a branch dimension, and `sales` carries two indexes
  (`branch_id, business_date, completed_at` and `business_date, branch_id`) instead of one.
- The schema is replaced by a new baseline migration rather than altered. SQLite cannot add a
  `NOT NULL` column to a table whose CHECK expressions change, nor drop a column a CHECK mentions,
  so each change would be a table rebuild. This is safe only because the database is disposable
  (ADR 0006), and it is recorded so it is not mistaken for a licence to rewrite migrations once
  data outlives a restart.
- `apps/pos` is migrated in place, on a branch, with the multi-branch foundation and every
  must-have feature as one approvable slice; between the first schema change and the end of that
  slice the application does not build. The reasoning and the size estimate are in
  `03-architecture.md` section 18.
- Revisit when: a branch needs its own prices or its own catalogue; a staff account must belong to
  more than one branch; a branch-to-branch transfer is wanted; or any of ADR 0006's own revisit
  conditions becomes true, at which point the branch model moves to PostgreSQL unchanged in shape.
