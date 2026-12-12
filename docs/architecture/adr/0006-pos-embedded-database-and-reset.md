# 0006. Point of Sale demo on embedded SQLite with a disposable database and an in-process reset

|        |            |
| ------ | ---------- |
| Status | Accepted   |
| Date   | 2026-11-25 |
| Scope  | `apps/pos` |

## Context

`docs/engineering/technology.md` makes PostgreSQL the default database and names SQLite for
"a single-user or embedded demo". RYDESON Kasir Demo is an embedded demo but not single-user:
up to 20 visitors at once, and the PRD requires that of two simultaneous sales of the last
unit exactly one succeeds (FR-16, NFR-4), that a double submit stores one sale (FR-17), and
that all visitor-changeable data returns to a seed every hour without any request seeing a
partial state (FR-33).

Facts that bear on the choice:

- Data is small and bounded: under 200 products, about 6.700 seeded sales and at most 2.000
  visitor sales between resets; about 30.000 rows in total.
- Write load is bounded by rate limits of 20 sales per client per minute; a sale transaction
  touches a few dozen rows.
- Everything this app runs must fit in 700 MB on a shared server with no swap, with hard
  container limits. Other projects share the machine.
- Nothing in the database outlives an hour by design. There is no data to migrate, back up or
  recover.
- One application instance is planned. No requirement asks for more.

## Decision

We store all data in one SQLite file accessed in-process through better-sqlite3 13 and
Drizzle ORM, in the same container as the application.

- **Concurrency.** Every write use case is one transaction opened with `BEGIN IMMEDIATE`.
  SQLite admits one writer at a time, so write transactions are serialised and each sees
  committed, current data. Stock is decremented with
  `UPDATE … SET stock_on_hand = stock_on_hand - :q WHERE id = :id AND stock_on_hand >= :q`,
  backed by `CHECK (stock_on_hand >= 0)`. The client-generated sale id is the primary key and
  the idempotency key. The guarantees come from the database's locking and constraints and
  hold for any number of connections; a test proves it with 20 worker threads, each on its
  own connection.
- **Disposable database.** At every start the application deletes the file, applies the
  migrations, creates the two accounts and loads the seed. Migrations never run against
  existing data, and a release is also a reset.
- **Reset.** A timer inside the server process fires at each hour boundary. The seed is
  generated in memory first; then one synchronous transaction deletes the resettable tables,
  inserts the seed, verifies that every stock balance equals its ledger, and commits. Because
  the call is synchronous on the server's single JavaScript thread and is one database
  transaction, no request can run during it or read uncommitted rows. Failure rolls back and
  leaves the previous data.
- **Memory.** One container limited to 640 MB replaces the PRD's 1 GB planning figure.

The schema, the transaction steps and the reset sequence are specified in
`docs/products/pos/03-architecture.md`, sections 6 and 11.

## Alternatives considered

| Option                                                              | Why it was not chosen                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PostgreSQL in a second container (the default)                      | It solves the concurrency requirement equally well with the same conditional update, and it is what a production POS for a client would use. Here it costs a second container taking roughly a quarter to a third of the 700 MB budget, a database password to manage, a least-privilege role, a network port between containers, start-up ordering and a separate migration step, to hold 30.000 disposable rows for one application instance. Row-level locking, its real advantage, has nothing to do at this write rate. The atomic reset is also harder: a multi-statement request needs an explicit snapshot transaction to avoid seeing data from both sides of a reset, whereas a synchronous in-process call cannot interleave. |
| SQLite, with the reset building a new file and swapping connections | Keeps the event loop free during the insert, but requests in flight would hold the old connection or see both files across two queries; it needs reference counting or a request gate. The single-transaction reset blocks for well under a second once an hour and needs neither.                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| An in-memory SQLite database                                        | No volume, but the data would count against the memory limit, could not be inspected with the `sqlite3` tool, and could not be opened by the multi-connection concurrency test.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Node's built-in `node:sqlite`                                       | No native dependency, but it is not a stable API on Node 22 and the stable Drizzle release has no driver for it (the driver exists only in the 1.0 release candidates).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Host cron or a scheduler container calling a reset endpoint         | A crontab entry on a shared server or a second container, plus a secret to protect the endpoint, for one job in a single-instance app. The in-process timer needs none of them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| A private dataset per visitor                                       | Best isolation between visitors, rejected in discovery as a much larger build; it would also multiply memory.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Consequences

- No database server, credentials, network port or migration step. Deployment and rollback
  are "start this image".
- Queries are synchronous and run on the server's only thread. That is what makes the sale
  and the reset trivially atomic, and it means a slow query delays every visitor. It is
  acceptable only because the data volume is bounded; report and dashboard queries are
  measured against NFR-2.
- Rules the code must keep, each with a lint rule or a test: no `await` inside a transaction;
  every mutation is one transaction; every page reads resettable data through one query
  function.
- SQLite's types are looser than PostgreSQL's. The schema compensates with CHECK constraints
  (ranges, integrality, enumerations) and stores instants as epoch milliseconds and business
  dates as ISO text. This is a recorded departure from the wording of
  `.claude/rules/database-conventions.md` (`bigint`, `timestamptz`).
- The application runs migrations and the reset itself at start. This departs from the
  deployment principle that migrations are a separate, explicit step; the principle exists to
  protect live data, and there is none.
- A restart or release discards whatever visitors entered in the current hour. The reset run
  history in `reset_runs` is also lost at restart; the container log keeps it.
- Exactly one instance is supported. The demo cannot be scaled horizontally without
  superseding this ADR.
- Revisit, and move to PostgreSQL, if any of these becomes true: data must survive a restart;
  a second instance is needed; another application (for example the planned BI dashboard
  demo) needs concurrent network access to the data rather than a copy of the file; or the
  demo is turned into the starting point for a client's production system.
