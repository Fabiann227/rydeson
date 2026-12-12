---
paths:
  - 'apps/**/migrations/**'
  - 'apps/**/prisma/**'
  - 'apps/**/drizzle/**'
  - 'apps/**/db/**'
  - 'apps/**/src/db/**'
  - 'apps/**/*.sql'
  - 'apps/**/schema.{ts,prisma}'
---

# Database conventions

## Schema

- Tables are plural `snake_case`; columns are `snake_case`. Primary key is `id`. Foreign keys
  are `<singular>_id` with a real constraint and an index.
- Every table has `created_at` and `updated_at` (`timestamptz`, UTC). Soft delete only where
  the product needs recovery or audit, via `deleted_at`.
- Choose the narrowest correct type. Money is an integer minor unit (`bigint`) plus currency.
  Enumerations use a check constraint or lookup table, documented.
- Integrity lives in the database: `NOT NULL`, `UNIQUE`, `CHECK`, foreign keys. Application
  validation is in addition, not instead.
- Normalise by default. Denormalise only for a measured read problem, and record why.
  Snapshots are a separate, expected case: copy onto a transaction what must not change with
  its source later (product name and unit price on an order line, tax rate on an invoice).
- Rupiah has no minor unit in practice: store IDR as whole rupiah in a `bigint`, with the
  currency code alongside. Other currencies use their minor unit.
- Index every foreign key and every column used to filter or sort in a real query. Do not add
  indexes speculatively.

## Migrations

- Every schema change is a migration file under version control. Never edit a migration that
  has run anywhere shared; write a new one.
- Migrations are forward-only in production and safe to run while the old code is live:
  add nullable → backfill → enforce, never rename-in-place on a hot table.
- Destructive changes (drop, type narrowing) are a separate migration, shipped after the code
  that stops using the old shape.
- Seed data for demos lives in a seed script, is clearly fictional, and is idempotent.

## Access

- Parameterised queries only. No string-built SQL.
- Multi-step writes that must agree run in a transaction.
- Select the columns you need. Avoid N+1: load related rows in one query or a batch.
- The application connects with a least-privilege role, not an owner or superuser.
- Document the schema in the app's `docs/database.md`: tables, relationships, and any rule
  that is not obvious from the DDL.
