---
name: data-engineering
description: 'Builds data collection, scraping, pipelines and analytics datasets for a RYDESON app - source assessment, raw-to-modelled layers, idempotent loads, quality checks, metric definitions and labelled simulated datasets. Use when asked to "scrape", "collect data", "build a pipeline", "ETL", "prepare data for a dashboard", "define metrics", or "generate sample data for BI".'
---

# Data engineering

## Purpose

Deliver data a consumer can trust: collected lawfully, loaded repeatably, checked on every run,
and modelled so each number on a chart has one written definition. Tool defaults are in
`docs/engineering/technology.md` (Python with httpx, Playwright, pandas or Polars); the method
below applies equally to a TypeScript job inside an app.

## When to use

- Collecting data from websites, files or APIs; building scheduled loads; modelling tables for
  a BI dashboard; generating simulated datasets for a demo dashboard.
- Not for the transactional schema of an app: use `database-design`.
- Not for event-driven process automation between systems (order placed → notify → update):
  use `automation-development`.
- Not for chart and dashboard layout: use `ui-ux-design` and `frontend-development`.

## Inputs

- The question to answer and who consumes the result, from `docs/products/<app>/02-prd.md`.
- `docs/products/<app>/03-architecture.md` for where the data is stored and how jobs run.
- For each source: its URL or location, its terms of use, and who owns the data.

## Workflow

1. **State the question and the consumer.** Write one sentence each: what decision the data
   supports, who or what reads it (a dashboard, an export, another service), how fresh it must
   be, and how much history is needed. These four answers set grain, schedule and retention.
   If they cannot be answered, the pipeline is not ready to be designed.

2. **Assess every source before writing a fetcher.** Record the answers in the README section.
   - Is there an official API, export or open dataset? Prefer it over scraping every time.
   - Read the terms of use and `robots.txt`. A disallowed path or a prohibition on automated
     access means do not collect; tell the user and propose an alternative.
   - Does it require a login, bypassing a paywall, CAPTCHA or other access control? Stop.
     Do not circumvent technical protections.
   - Does it contain personal data (names, phone numbers, profiles, reviews tied to people)?
     Stop and ask the user for the purpose and legal basis before collecting any. Collect only
     the fields the question needs, and aggregate or drop identifiers at ingestion.
   - What rate is polite? Default to one request at a time with a delay, an identifying
     user agent, backoff on 429 and 5xx, and caching so a page is never fetched twice per run.
     For a portfolio demo, the default is not to scrape real businesses at all; use simulated
     data (step 11).

3. **Lay out the layers.** Raw → validated/staged → modelled. Raw is stored exactly as
   received (response body or file, plus source, fetch time and run ID) and is never edited.
   Every later layer can be rebuilt from raw. This is what makes a parsing bug cheap to fix:
   correct the transform and replay, without fetching again.

4. **Validate at ingestion.** Parse each record against a schema (Pydantic or Zod). Decide per
   field whether a failure rejects the record or the whole batch. Rejected records go to a
   quarantine table or file with the reason; they are counted and reported, never dropped
   silently. A source whose layout changed should fail the run, not load nulls.

5. **Make loads idempotent.** Choose the business key for every target table and upsert on it.
   Running the same job twice for the same period must give the same rows. For incremental
   loads keep a watermark (last successful `updated_at` or ID) stored with the run record, and
   advance it only after the load commits. Re-read a small overlap window to catch late rows.

6. **Choose incremental or full refresh.** Full refresh is correct for small data, sources
   without reliable change tracking, and anything where deletes must propagate; it is simpler
   and should be the first choice under roughly a few hundred thousand rows. Go incremental
   when volume or source rate limits make full refresh too slow, and schedule a periodic full
   reconciliation to correct drift.

7. **Write quality checks that stop the run.** At minimum per load: row count within an
   expected range of the previous run, not-null on keys and required measures, uniqueness on
   the business key, referential match between facts and dimensions, values within plausible
   bounds (no negative quantities, no future dates), and freshness of the newest record. A
   failed check marks the run failed and leaves the previous good data in place for consumers
   (load into staging, check, then swap or merge).

8. **Model for analytics.** For each fact table write the grain as a sentence before any
   column: "one row per order line per day" or "one row per outlet per product per day".
   Measures must be additive at that grain or marked otherwise (ratios and distinct counts are
   computed at query time, never summed). Dimensions hold descriptive attributes (product,
   outlet, date, channel). Include a date dimension with the business calendar the client uses.
   Mixing grains in one table is the usual cause of doubled totals.

9. **Define metrics before charts.** For every number the dashboard shows, write: name,
   plain-language definition, formula, grain, filters applied, and edge cases (are cancelled
   orders included? is revenue before or after discount and tax? which timezone ends the day?).
   Two charts showing the same metric name must use the same definition and the same query.

10. **Schedule, log and alert.** Each run records: run ID, start, end, status, rows read,
    loaded and rejected, watermark, and error text. Choose the schedule from the freshness
    requirement, not from habit. A failed or missing run must surface somewhere a person looks:
    a status line on the dashboard ("data as of ..."), a log alert, or a notification.

11. **Simulated datasets for demos.** Generate with a seeded random generator so the same
    command produces the same data. Build in the shapes a real business has: weekly and monthly
    seasonality, a payday effect, a few dominant products and a long tail, outlets of different
    sizes, occasional gaps and returns. Generate dates relative to the run date. Use invented
    business, outlet and product names. Label it as simulated in three places: a visible note
    in the dashboard UI, the README, and a `is_simulated` or dataset-source field in the data
    itself. Never mix simulated and real rows in one table.

12. **Make it reproducible.** Pinned dependencies, one documented command to run each stage,
    configuration from environment variables, and no step that depends on a file on one machine.

## Output

- Pipeline code under `apps/<app>/` (for example `pipeline/` or `src/jobs/`), with tests for
  transforms and checks.
- A "Data pipeline" section in `apps/<app>/README.md`:

```markdown
## Data pipeline

Question and consumer:
Sources: | Source | Access method | Terms checked | Personal data | Rate limit |
Layers: raw → staged → modelled (locations)
Run: commands for full refresh and incremental; schedule
Quality checks: list, and what happens on failure
Run log: where recorded, how failures are surfaced
Simulated data: yes/no; generator command and seed
```

- A data dictionary in `apps/<app>/docs/data-dictionary.md`:

```markdown
## <table> Grain: one row per ... Refresh: full | incremental on <key>

| Column | Type | Description | Source | Nullable | Example |

## Metrics

| Metric | Definition | Formula | Grain | Filters and exclusions |
```

## Quality criteria

- The source assessment exists for every source and records terms, robots.txt and personal data.
- Running any load twice in a row changes no row counts.
- Deleting the staged and modelled layers and replaying from raw reproduces them.
- Each fact table's grain is written, and its business key is unique in the data.
- A deliberately broken input (missing column, empty file) fails the run and leaves the
  previous data intact.
- Every number on the dashboard maps to one row in the Metrics table.
- Simulated data is labelled in the UI, the README and the data.

## Common mistakes

- Parsing during fetch and keeping only the parsed result, so a parser fix needs a re-scrape.
- Appending on each run instead of upserting, which doubles totals after a retry.
- Averaging pre-computed averages or summing daily distinct-customer counts into a month.
- Treating "the script ran" as success without comparing row counts to the source.
