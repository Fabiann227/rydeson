---
name: database-design
description: 'Designs a relational schema for a RYDESON app from its PRD - entities, keys, constraints, money/quantity/time/status modelling, indexes from real queries, tenant scoping, migration plan and fictional demo seed data. Use when asked to "design the database", "model the data", "write the schema", "plan a migration", "add a table", or "create seed data", and in phase 3 architecture.'
---

# Database design

## Purpose

Produce a schema that makes wrong states hard to store, a migration path that is safe on live
data, and seed data that makes a demo believable without containing anything real. Naming,
typing and migration rules are in `.claude/rules/database-conventions.md`; this skill is how to
get from a PRD to a schema and the decisions those rules leave open.

## When to use

- A new app needs a schema, or a feature adds or changes tables.
- A schema change must be applied to a database that already holds data.
- Demo seed data must be written or refreshed.
- Not for analytics models (facts, dimensions, pipeline tables): use `data-engineering`.
- Not for choosing the database engine: that is `architecture-design` and an ADR.
- Not for query code and transactions in services: use `backend-development`.

## Inputs

- `docs/products/<app>/02-prd.md`: features, user flows, roles, non-functional requirements.
- `docs/products/<app>/03-architecture.md` if started: engine, auth model, tenancy decision.
- Existing migrations and `apps/<app>/docs/database.md` when changing an existing app.

## Workflow

1. **Collect nouns and flows.** List every noun in the PRD's features and user stories. For
   each decide: entity (has identity and a lifecycle), attribute of another entity, or a value
   derived at read time. Then walk each user flow and write the reads and writes it performs.
   That list of queries drives indexes in step 7; keep it.

2. **Find the hidden entities.** PRDs name the visible things and omit the ones that make them
   correct. Look for: the line between two entities in a many-to-many (order_items, role
   assignments), events behind a number (stock movements behind stock on hand, payments behind
   "paid"), and history the business will ask about later (price at the time of sale).

3. **Decide keys and cardinality.** Surrogate `id` as primary key; choose UUID when IDs are
   exposed in URLs, generated on clients (offline POS), or merged across tenants, otherwise an
   identity integer. State each relationship as a sentence with both directions and optionality
   ("an order has one or more items; an item belongs to exactly one order") and encode the
   optionality as `NOT NULL` or not. Natural keys (SKU, invoice number) get a `UNIQUE`
   constraint, scoped to the tenant where applicable. Choose `ON DELETE` per foreign key on
   purpose: `RESTRICT` for anything with financial history, `CASCADE` only for true parts.

4. **Normalise, then snapshot what history requires.** Keep one home for each fact. The
   justified exceptions are few and each is recorded in database.md with its reason:
   - Snapshot on transaction lines: copy product name and unit price onto `order_items`. This
     is correctness, not performance; an invoice must not change when the catalogue does.
   - A maintained balance next to its ledger (stock on hand next to stock movements), updated
     in the same transaction, when reads need it on every page.
   - Stored totals on a finalised document (order total), fixed at the moment it is finalised.
     Anything else waits for a measured read problem.

5. **Model the difficult types deliberately.**
   - Money: integer minor units plus currency. For IDR, sen are not used in practice; decide
     once per app whether the integer is whole rupiah, write that in database.md, and never mix
     conventions. Store tax and discount as their own amounts, not as rates to recompute.
   - Quantity: integer for counted goods; fixed-precision decimal with a unit column for weighed
     or measured goods. Never floating point.
   - Time: an instant is `timestamptz`. A business day is a separate `date` in the outlet's
     timezone (a sale at 00:30 WIB belongs to that local day, not the UTC day); store the
     timezone on the outlet or tenant. Durations and schedules are not instants.
   - Status: one constrained column, not several booleans. Write the allowed transitions in
     database.md. Add a timestamp column per transition the business reports on (`paid_at`,
     `cancelled_at`); add a status history table only when the PRD needs the full trail.

6. **Put the rules in the database.** For each PRD rule ask whether a constraint can express
   it: `CHECK (quantity > 0)`, `CHECK (stock_on_hand >= 0)` to stop overselling, unique
   `(order_id, product_id)`, partial unique indexes for "one active X per Y". Rules that span
   rows and cannot be constraints are listed in database.md as service responsibilities.

7. **Index from the query list.** For each query from step 1 name the index that serves it:
   equality columns first, then the range or sort column. Tenant or owner column leads on
   scoped tables. Use partial indexes for hot subsets (`WHERE status = 'open'`). An index with
   no query from the list is removed.

8. **Scope by tenant or owner.** If more than one business or seller shares the database, every
   owned table carries the scope column (`store_id`, `seller_id`) directly, even where it could
   be reached by a join, so every query and unique constraint can include it. Decide whether
   child rows repeat the column (simpler, safer filters) and keep it consistent with a composite
   foreign key if they do.

9. **Add audit and soft delete only on demand.** Soft delete where the PRD requires recovery or
   where rows are referenced by financial history (deactivate a product rather than delete it).
   If used, decide how unique constraints behave for deleted rows. Audit trails are a table of
   who changed what, added only when a requirement names it.

10. **Plan migrations.** First release: ordered files, one concern each. For a change on live
    data write the sequence explicitly: add nullable column → deploy code that writes both →
    backfill in batches → enforce constraint → later, drop the old shape. Check each step against
    "can the previous code version still run?". Note any step that locks a large table.

11. **Write the seed.** Idempotent (upsert on natural keys or fixed IDs), deterministic (seeded
    random generator), and proportioned like a real business: a few bestsellers and a long
    tail, quiet and busy hours, some cancelled orders, some low-stock items. Indonesian context
    with invented names ("Toko Contoh Sejahtera (Demo)", generic product names rather than real
    brands), IDR prices at plausible levels, addresses limited to city and province, emails at
    `example.com`, phone numbers in an obviously non-dialable pattern, no NIK or NPWP values.
    Generate dates relative to the run date so dashboards never look stale. Demo accounts are
    created here and listed in the README.

12. **Document.** Write `apps/<app>/docs/database.md` as below.

## Worked mini-example

```sql
products        (id, store_id, sku, name, price_amount bigint, currency, stock_on_hand int
                 CHECK (stock_on_hand >= 0), is_active, UNIQUE (store_id, sku))
orders          (id, store_id, order_number, status CHECK (status IN
                 ('draft','paid','cancelled')), business_date date, total_amount bigint,
                 currency, paid_at, UNIQUE (store_id, order_number))
order_items     (id, order_id → orders ON DELETE CASCADE, product_id → products ON DELETE
                 RESTRICT, product_name, unit_price_amount bigint, quantity int
                 CHECK (quantity > 0), line_total_amount bigint, UNIQUE (order_id, product_id))
stock_movements (id, store_id, product_id → products, quantity_delta int CHECK
                 (quantity_delta <> 0), reason CHECK (reason IN ('sale','restock',
                 'adjustment','return')), order_id NULL → orders, created_at)
```

Decisions shown: `product_name` and `unit_price_amount` are snapshots; `stock_movements` is the
ledger and `stock_on_hand` its maintained balance; paying an order inserts movements and runs
`UPDATE products SET stock_on_hand = stock_on_hand - :n WHERE id = :id AND stock_on_hand >= :n`
in one transaction, so two cashiers cannot sell the last unit twice. Indexes:
`orders (store_id, business_date)` for the daily report, `stock_movements (product_id,
created_at)` for the stock card. Products are deactivated, never deleted.

## Output

- Migration files and a seed script in `apps/<app>/` at the location the app's data-access
  tool expects.
- The data model section of `docs/products/<app>/03-architecture.md` (summary and link only).
- `apps/<app>/docs/database.md`:

```markdown
# Database

## Overview engine, tenancy model, money and timezone conventions

## Tables | Table | Purpose | Key columns | Scope column |

## Relationships one sentence per relationship, both directions

## Rules not in DDL cross-row rules enforced in services; status transitions

## Denormalisations what is copied, why, and what keeps it correct

## Indexes | Index | Serves which query |

## Migrations how to run; any pending contract steps

## Seed data what it creates, demo accounts, how to reset; all fictional
```

## Quality criteria

- Every PRD flow can be executed with the schema; every table is used by at least one flow.
- Each foreign key has a constraint, an index, and a deliberate `ON DELETE`.
- No float column holds money or quantity; the IDR unit convention is written down.
- Every index names the query it serves; every listed query has an index or a stated reason.
- Running the seed twice leaves row counts unchanged.
- Seed data contains no real person, company, brand, phone number, or identity number.
- Migrations apply cleanly to an empty database, and the live-change sequence keeps the
  previous code version working at every step.
