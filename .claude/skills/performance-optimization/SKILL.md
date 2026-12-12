---
name: performance-optimization
description: 'Measures and improves the speed of a RYDESON app - web vitals on a production build, backend query plans and timings, largest cost first, one change at a time with before/after numbers in the QA report. Use when asked "why is this slow", "make it faster", "optimise performance", "improve Lighthouse score", "fix LCP/CLS/INP", "slow query", or in phase 6.'
---

# Performance optimization

## Purpose

Make the app meet its performance budget by finding the largest real cost and removing it, with
numbers recorded before and after. Frontend targets and baseline practices are in
`.claude/rules/frontend-conventions.md` (Performance section); query practices are in
`.claude/rules/database-conventions.md`. This skill is the measurement method and the order of
suspects.

## When to use

- A page, interaction, endpoint, query or job is slow or over budget; phase 6 performance check.
- Not while a feature is still being built and nothing has been measured: finish it first.
- Not for scaling architecture (replicas, queues, CDNs as structural decisions): that is
  `architecture-design` and an ADR.
- Not for visual or accessibility review: use `frontend-quality-review`.

## Inputs

- The app's README (build and start commands) and `docs/products/<app>/02-prd.md`
  non-functional requirements, which may set stricter budgets than the defaults.
- A production build running locally or the deployed URL. Seed data at realistic volume: a
  list that is fast with 20 rows proves nothing about 20,000.
- `apps/<app>/docs/database.md` for existing indexes.

## Workflow

1. **Set the budget.** Frontend: the LCP, CLS and INP targets in the frontend conventions,
   unless the PRD is stricter. Backend: use the PRD's figures; if it gives none, propose
   budgets per endpoint class (interactive read, write, report, export) and state them in the
   report as assumed. Pick the pages and endpoints that matter: the primary journey, the
   heaviest list, the dashboard's default view.

2. **Measure on a production build.** Development servers ship unminified code, skip caching
   and add tooling overhead; their numbers are meaningless. Build, start the production
   server, then:
   - Web: Lighthouse (Chrome DevTools or `npx lighthouse <url>`) in mobile mode with default
     throttling, three runs, take the median. Use the DevTools Performance panel for INP and
     to see what the main thread is doing, and the Network panel for transfer sizes and the
     request waterfall. Test in a clean profile without extensions.
   - Backend: time each target endpoint over repeated requests after a warm-up and note
     median and slowest. Log query count and duration per request. For slow queries run
     `EXPLAIN (ANALYZE, BUFFERS)` (PostgreSQL) against realistic data volume.
     Record the baseline in the report before touching anything.

3. **Find the largest cost.** Read the measurement rather than guessing. Identify the LCP
   element and what delays it. Sort network requests by size and by blocking time. Sort the
   request's queries by total time. Write one sentence: "LCP is the hero image, 1.8 MB,
   loaded lazily" or "the order list runs 51 queries". If that sentence cannot be written,
   keep measuring.

4. **Web frontend suspects, in the order they usually pay off.**
   1. Images: oversized source files, missing responsive sizes, legacy formats, the LCP image
      lazy-loaded or lacking priority, images without dimensions.
   2. Fonts: too many weights, no preload for the primary face, layout shift when the font
      swaps (match the fallback metrics), fonts fetched from a third-party origin.
   3. JavaScript shipped: client components that could render on the server, a large library
      imported for one function, a chart or editor library loaded on pages that do not show
      it, no route-level code splitting. Inspect the bundle analysis before removing anything.
   4. Render-blocking resources: synchronous third-party scripts, large CSS in the head,
      client-side data fetching for content that could be in the initial HTML.
   5. Layout shift: late-loading banners, embeds and ads without reserved space, content
      inserted above existing content, skeletons that do not match final dimensions.
   6. Interaction delay: long tasks on input, re-rendering a whole table on each keystroke
      (debounce the filter, virtualise long lists), heavy work in event handlers.

5. **Backend suspects, in order.**
   1. N+1 queries: query count grows with row count. Load relations in one query or a batch.
   2. Missing indexes: the plan shows a sequential scan on a large table for a filtered or
      sorted query. Add the index that matches the query; confirm the plan changed.
   3. Unbounded lists: no limit, or `SELECT *` on wide rows, or counting the full table on
      every page. Paginate, select needed columns, reconsider exact totals.
   4. Slow calls made synchronously: email, PDF generation, third-party APIs inside the
      request. Move to a background job and return immediately.
   5. Stable data recomputed on every request: reference lists, daily aggregates. Cache or
      precompute only after the items above are done, with an explicit invalidation rule.
      For dashboards specifically: aggregate in the database, not in application code or the
      browser; pre-aggregate to the grain the charts need.

6. **Change one thing, re-measure, keep or revert.** Same tool, same conditions, same number
   of runs. Keep the change if the target metric improved beyond run-to-run noise and nothing
   else regressed. Revert it if not; do not leave ineffective "optimisations" in the code.
   Record each attempt, including the ones reverted.

7. **Check for regressions elsewhere.** A faster page that broke a state, a cached response
   that now shows one user's data to another, an index that slowed writes on a hot table.
   Re-run the test suite and re-walk the affected journey.

8. **Stop.** Stop when the budget is met on the target pages and endpoints, or when the next
   improvement costs more complexity than it returns. Report remaining gaps with their cause
   and what closing them would take. Do not keep polishing a passing score.

## What not to do

- Do not add caching before fixing the query it would hide; cached slow code is still slow on
  the first request and now also has invalidation bugs.
- Do not cache anything user-specific in a shared cache without the user in the key.
- Do not micro-optimise (loop style, memoising cheap components) without a profile showing
  that code on the hot path.
- Do not add a library to treat a symptom (a virtualisation package for a list that should be
  paginated, an image CDN for three images that were never resized).
- Do not optimise for the Lighthouse score itself; it is a lab proxy. The vitals and the user's
  wait are the goal.
- Do not report numbers from a development server or from a single run.

## Output

The `## Performance` section of `docs/products/<app>/06-qa-report.md` (create the file from the
template in the `testing-strategy` skill if absent):

```markdown
## Performance

Build tested: production build, commit · Environment: device/throttling profile, data volume
Tools: Lighthouse <version> mobile, median of 3 · EXPLAIN ANALYZE · request timing over N calls
Budget: LCP / CLS / INP targets · endpoint budgets (from PRD | assumed)

| Page or endpoint | Metric | Budget | Before | After | Met |

Changes made:
| # | Largest cost identified | Change | Effect on metric | Kept or reverted |

Remaining gaps: what is still over budget, cause, and what it would take
Not measured: what and why
```

Code changes go in `apps/<app>/`. A new index is a migration and is added to
`apps/<app>/docs/database.md`. A new cache is documented in the README with its invalidation rule.

## Quality criteria

- Baseline numbers were recorded before any change, on a production build.
- Each change names the measured cost it addresses and shows before and after values.
- Web numbers are medians of at least three runs under a stated throttling profile.
- Every added index is justified by a query plan that changed.
- Ineffective changes were reverted and are listed as reverted.
- Every cache has an invalidation rule and cannot leak data between users.
- The report states data volume used and anything not measured.
