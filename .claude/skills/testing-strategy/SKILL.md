---
name: testing-strategy
description: 'Decides what to test and at which level for a RYDESON app, from PRD requirements and business risk, then runs automated and exploratory checks and records traceable results in the QA report. Use when asked to "write a test plan", "what should we test", "QA this app", "add tests", "verify against the PRD", "write the QA report", or when phase 6 begins.'
---

# Testing strategy

## Purpose

Spend test effort where a defect would cost the business most, prove each PRD requirement was
verified, and leave a QA report another person can audit. How individual tests are written is
in `.claude/rules/testing.md`; this skill decides which tests exist and what "verified" means.

## When to use

- Planning tests for a new app or feature, running phase 6, or fixing a bug.
- Not for visual, responsive and accessibility review: use `frontend-quality-review`.
- Not for security testing: use `security-hardening`. Not for speed: use
  `performance-optimization`. Those skills add their sections to the same QA report.

## Inputs

- `docs/products/<app>/02-prd.md`: requirements and user flows. `03-architecture.md` for roles
  and integrations. `apps/<app>/docs/api.md` if there is an API.
- The app's README for how to run it and its tests, and the existing test suite.
- A running instance of the app with seed data.

## Workflow

1. **List the requirements.** Copy every functional requirement and user flow ID from the PRD
   into the traceability table. If the PRD has no IDs, number them in PRD order (R1, R2, ...)
   in the report and note that the numbering is local. A requirement that cannot be phrased as
   a check is reported back as untestable; do not guess what it meant.

2. **Rank by risk.** For each requirement ask what happens to the business if it is silently
   wrong, and how likely it is to break. High risk, always: money totals, tax and discount
   arithmetic; stock quantities; who can see or change whose data; anything that deletes or
   overwrites; state transitions that cannot be undone (paid, shipped, approved); numbers on a
   dashboard that drive decisions. Low risk: static content, layout variations, framework
   behaviour. High-risk items get tests at more than one level; low-risk items get one check,
   often manual.

3. **Allocate each check to the cheapest level that can catch the defect.**
   - Unit: a rule with no I/O. Cart total with discount and tax rounding; a metric formula; a
     status transition table. Enumerate boundaries: zero, one, maximum, negative, rounding.
   - Integration (handler plus real database): anything whose correctness depends on a query,
     transaction or constraint. Permission scoping, stock decrement under two simultaneous
     sales, idempotent resubmission, validation errors in the right shape.
   - End to end (browser): only what needs the whole stack wired together. Keep to the
     journeys in step 4. If a check could be an integration test, it is one.
     Write the reason for the level next to each item; "E2E because it is important" is not one.

4. **Choose the end-to-end journeys: two to five per app.** Examples by type:
   - Marketplace: buyer searches → product page → cart → checkout → order confirmation, and
     the seller sees that order. Seller creates a product and it appears in search.
   - POS: cashier opens shift → adds items → applies discount → takes payment → receipt, and
     stock is reduced. Void or refund of that sale.
   - BI dashboard: load → change date range and one filter → totals on the cards equal the
     sum of the table beneath → state survives reload via the URL.
   - Internal management system: create a record → approval by a second role → status visible
     to the creator; a third role cannot open it.
   - Automation platform: trigger a workflow → run appears in history as succeeded; force a
     connector failure → run shows needs attention → retry succeeds.
   - Corporate website: contact form submits and shows confirmation; language switch keeps the
     page; navigation reaches every top-level page.

5. **Prepare test data.** Tests build the rows they need through factories or helpers and do
   not depend on the demo seed, which will change. Use fixed clocks and seeded randomness.
   Create at least two users per role and two tenants or sellers, because permission bugs need
   a second party to show. End-to-end tests run against a freshly reset database.

6. **Decide what not to test, and write it down.** The framework and libraries; generated
   code; private functions already covered through a public one; pixel layout (reviewed by
   eye in `frontend-quality-review`); third-party services themselves (their adapter is faked).
   A coverage percentage is not a goal and is not reported as one.

7. **Run and read failures.** Run the app's own commands (lint, type check, unit, integration,
   end to end) and record each command and its result. For a failure, read the assertion and
   the first error, not the last; reproduce it alone; decide whether the code, the test, or
   the requirement is wrong. A test that fails intermittently has a cause (shared state,
   time, ordering, an unawaited call); find it rather than retrying until green.

8. **Explore the running app by hand.** Automated tests check what was anticipated; this pass
   looks for what was not. On the built app, as each role, try:
   - Edge inputs: empty, very long, leading and trailing spaces, emoji and non-Latin text,
     zero, negative, decimal where an integer is expected, a price of 999,999,999,999.
   - Empty states: a new account with no data on every list and chart.
   - Navigation: back and forward mid-flow, reload on every step, open a deep link while
     logged out, two tabs on the same record.
   - Double submit: double-click every submitting button; resubmit after going back.
   - Slow and failing network: throttle to slow 3G; go offline mid-submit.
   - Wrong role: paste a URL from an admin session into a staff session; change an ID in the URL.
   - Demo behaviour: demo labels visible; demo accounts work as documented.
     Record each finding with steps to reproduce.

9. **Fix with a regression test first.** For each defect: write a test at the lowest level
   that reproduces it, watch it fail, fix, watch it pass, re-run the suite. Then repeat the
   manual steps that found it.

10. **Record results.** Fill the report. Every requirement row ends as Pass, Fail, or Not
    verified with a reason. "Not verified" is an honest result; a blank or an assumed pass is not.

## Output

`docs/products/<app>/06-qa-report.md`. Create it from this template if absent; other QA skills
fill their own sections.

```markdown
# QA report — <app>

Date: · Build or commit: · Environment: (local production build | deployed URL) · Tester:

## Summary

Result: ready | ready with accepted issues | not ready. Open issues: N.

## Test plan

| Risk area | Why it matters | Level | Reason for level |
End-to-end journeys: numbered list
Not tested, and why:

## Traceability

| Req ID | Requirement | Verification (test name or manual steps) | Level | Result | Evidence |

## Automated results

| Command | Passed | Failed | Skipped | Notes |

## Exploratory pass

| Area tried | Role | Finding or "no issue" |

## Defects

| ID | Severity | Description | Steps to reproduce | Regression test | Status |

## Accessibility and responsive (from frontend-quality-review)

## Security (from security-hardening)

## Performance (from performance-optimization)

## Open issues and accepted risks

| Item | Reason left open | Accepted by |
```

## Quality criteria

- Every in-scope PRD requirement has a row with a named verification and a result.
- Every high-risk area is covered at unit or integration level, not only end to end.
- There are no more than five end-to-end journeys, and each cannot be tested lower.
- Permission checks use a second user or tenant.
- Every fixed defect names its regression test.
- The report states the commands run, the build tested, and what was not verified.
- No test was skipped, weakened or deleted without an entry explaining why.
