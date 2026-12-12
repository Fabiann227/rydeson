# 0011. Takar POS transaction numbers carry the branch code and their counter survives the hourly reset

|            |                                                                                                                                                                                                      |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status     | Accepted                                                                                                                                                                                             |
| Date       | 2026-11-26                                                                                                                                                                                           |
| Scope      | `apps/pos`                                                                                                                                                                                           |
| Supersedes | The sale-number clause of `docs/products/pos/03-architecture.md` revision 1 §6.4, and narrows the "all resettable tables" clause of [ADR 0006](0006-pos-embedded-database-and-reset.md) by one table |

## Context

FR-18 requires each sale to store "a transaction number unique across the business (never reused)".
The deployed build (0.1.0) issues `YYMMDD-NNNN` from `sale_sequences (business_date)`, taken inside
the sale transaction with an upsert that returns the new value. The number is unique while the data
lives, but the hourly reset deletes and restores `sale_sequences` with the seed, so the counter
returns to the seeded high-water mark for each date. QA observed the consequence: `261126-0001` was
issued to one visitor sale before the 02.00 WIB reset and to a different visitor sale after it
(`06-qa-report.md`, open item 2; revision 1 architecture open issue 3). It is the one failing clause
of the otherwise passing FR-18 row.

PRD revision 2 adds a second requirement and settles part of the fix: numbers must also be unique
across branches, and the owner's decision of 2026-11-26 is that "transaction numbers carry the
branch code, which also settles the recurrence defect QA found".

The branch code alone does not settle it. It makes two branches' numbers distinct, but a visitor
sale at Cabang Dago on 26 November in one reset cycle and a different visitor sale at the same
branch on the same date in the next cycle would still both be `DAG-261126-0001`. Something has to
make the counter monotonic across cycles.

Facts that constrain the fix:

- The reset must stay one synchronous transaction that restores a deterministic seed; a request may
  never see a half-reset state (FR-33, ADR 0006).
- The seeded history must be byte-identical every cycle: a given past business date always
  regenerates the same sales with the same deterministic ids, so a seeded receipt URL survives a
  reset. Seeded numbers are therefore computed by the seed, not drawn from a counter.
- A visitor can create up to 2.000 sales per cycle, and the same business date can span up to 24
  cycles, so a counter that never resets within a date can in principle climb far above 9.999.
- The number is printed on the receipt and searched for by exact match, so it has to stay short and
  typeable.

## Decision

1. The transaction number is **`CODE-YYMMDD-NNNN`**: the branch's code (2–8 upper-case characters,
   unique), the WIB business date, and a per-branch per-date sequence. It is drawn inside the sale
   transaction with
   `INSERT … ON CONFLICT (branch_id, business_date) DO UPDATE SET last_value = last_value + 1 RETURNING last_value`,
   never derived from a count of rows, and `UNIQUE (sale_number)` is the backstop.
2. **`sale_sequences` is the one resettable-looking table the hourly reset does not restore.** The
   reset _raises_ each row instead: `last_value = MAX(last_value, seeded_count_for_that_branch_and_date)`.
   Rows for business dates that have fallen out of the seeded window are deleted. Everything else
   about the reset is unchanged.
3. The sequence is formatted zero-padded to four digits and grows to five if the counter passes
   9.999; `last_value` has `CHECK (last_value BETWEEN 1 AND 99999)` and a sale above that is refused
   with `409 sale_number_exhausted`, which the FR-34 caps and the rate limits make unreachable in
   practice.
4. The claim the product may then make, and the one that goes in the README and `api.md`:
   **no transaction number is ever issued to two different sales.** The seeded history re-appears
   each cycle with its own numbers, because it is the same history regenerated identically.

## Alternatives considered

| Option                                                              | Why it was not chosen                                                                                                                                                                                                                          |
| ------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Branch code only, and accept the recurrence again in writing        | It leaves a requirement failing for the second revision in a row on a product whose stated promise is that every figure is reproducible and every record traceable. The fix is one line in the reset.                                          |
| Put a cycle number in the number, for example `DAG-261126-C07-0003` | It works, but it puts an implementation detail of the demo on the customer's receipt, makes the number harder to read out and to search for, and would have to be explained on every screen.                                                   |
| Derive the number from the sale's UUID, or use the UUID itself      | Unique by construction, but a counter customers and staff can read is the point of a transaction number; a UUID on a receipt is unusable at a counter.                                                                                         |
| Include the time in the number (`DAG-261126-1407`)                  | Two sales in the same minute at one branch collide, and a seconds-resolution number is as long as a UUID and still collides under the concurrency test.                                                                                        |
| Never reset the sequence and let seeded sales draw from it too      | Then the seeded history's numbers would differ between cycles, so a seeded receipt would change its number every hour, breaking the determinism that lets a reviewer reproduce any figure and keeping a stable seeded receipt URL meaningless. |
| Keep the counter in memory instead of in the database               | It would be lost on restart, could not be read inside the sale transaction, and would be wrong the moment a second process existed. The sequence table is already the correct place.                                                           |

## Consequences

- The reset gains one statement and loses one delete; `sale_sequences` grows by at most one row per
  branch per business date (8 × 61 ≈ 488 rows at the caps) and is trimmed to the seeded window.
- `sale_sequences` now carries `branch_id` in its primary key, which is part of ADR 0008's new
  schema baseline rather than a separate migration.
- QA's open item 2 and revision 1's open issue 3 are closed, and the FR-18 row can pass. The test
  is explicit: a visitor sale before a reset and a visitor sale after it at the same branch on the
  same business date must have different numbers, and the seeded sales must have the same numbers
  in both cycles.
- A reviewer who inspects `sale_sequences` directly will see a counter above the number of sales
  present, which is correct and is explained in `apps/pos/docs/database.md`.
- ADR 0006's statement that the reset restores every resettable table now has exactly one named
  exception, recorded here so it is not treated as a bug by a future reader of the reset code.
- Revisit when: the demo stops resetting (the real-system reading of PRD open decision (a)), at
  which point the raise becomes an ordinary monotonic sequence and this ADR's point 2 is moot.
