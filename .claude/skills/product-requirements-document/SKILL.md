---
name: product-requirements-document
description: 'Writes a concise, testable PRD from a discovery file (lifecycle phase 2): features derived from user jobs, user stories with acceptance criteria, flows with failure paths, numbered functional and non-functional requirements, scope and demo-data plan. Use for "write the PRD", "product spec", "requirements for…", "user stories for…", or when amending the spec for a new feature.'
---

# Product requirements document

## Purpose

State what will be built precisely enough that architecture, UI planning, implementation and
QA can each work from it without asking what was meant. A RYDESON PRD is a few pages. Its test
is whether a QA engineer could decide pass or fail for every line.

## When to use

- Phase 2 of a new application, after `01-discovery.md` exists.
- Adding a feature to an existing app: amend that app's `02-prd.md` (new FR numbers continue
  the sequence; never renumber).

Do not use it when the problem or users are still unclear: run `product-discovery` first.
Technical choices belong in `architecture-design`; screens and layout in `ui-ux-design`.

## Inputs

- `docs/products/<app>/01-discovery.md` (required).
- `templates/_shared/PRD.template.md` for the section skeleton.
- The matching blueprint in `templates/blueprints/`.
- `docs/company/identity.md` when the product carries RYDESON copy.
- `.claude/rules/frontend-conventions.md` and `.claude/rules/security.md` for the baselines
  that non-functional requirements build on.

## Workflow

1. **Derive features from jobs, not from the category.** Take each job in discovery and ask
   what the product must let that user do for the job to be finished. Each answer is a
   capability. Group capabilities into features (three to eight for a first version). Then
   check the blueprint for anything a product of this type cannot work without (a POS without
   a way to void a sale) and add it. Every feature must trace to a job or to such a necessity;
   delete the ones that trace to "apps usually have this".

2. **Prioritise.** Three levels:
   - **Must** — the primary journey fails without it. If you removed it, the demo would have
     nothing to show.
   - **Should** — makes the product credible or safe to use, and fits the first build.
   - **Later** — valuable, deferred. Listed so its absence is a decision.

   The must list should be buildable as the first vertical slice plus a few more. If more than
   about half the features are "must", you have not prioritised; re-apply the removal test.
   Settings pages, user management beyond seed accounts, notifications, exports and
   multi-tenant support are "later" unless a job requires them.

3. **Write user stories with acceptance criteria.** One story per capability:
   "As a <role>, I want <capability>, so that <outcome>". Under each, two to five criteria in
   Given/When/Then or as plain checkable statements. A criterion is testable when it names an
   observable result and, where relevant, a value.
   - Not testable: "Search is fast and intuitive."
   - Testable: "Given 500 products, when the cashier types three characters, matching products
     appear within 300 ms, ordered by name."
     Include at least one criterion per story for what happens when it goes wrong (invalid
     input, no permission, nothing found).

4. **Write user flows as numbered steps.** One flow per must-have journey, primary first.
   Each step is one user action and the system's visible response. After the main path, list
   failure paths by step number: "3a. Payment amount is less than total → the field shows the
   shortfall; the sale stays open." A flow with no failure paths is unfinished. Do not
   describe layout; say what the user sees in terms of information, not components.

5. **Number the functional requirements.** `FR-1`, `FR-2`, … each one sentence with "must",
   each tagged with priority and the story it serves. Requirements state behaviour and rules
   (who may do it, limits, calculations, state transitions), not implementation. Rules with
   arithmetic get a worked example. Aim for 15–40 for a full application.

6. **Write non-functional requirements with numbers.** `NFR-1`, … covering at least:
   - Performance: page-load and interaction targets, and the data volume they hold at.
   - Accessibility: the conformance level and any product-specific need (keyboard-only sale
     entry, large touch targets).
   - Security: authentication, roles, what data is personal, session behaviour.
   - Internationalisation: languages, default, currency and number/date formats, time zone.
   - Browser and device support: named browsers and the smallest supported width.
   - Reliability or data needs only where the product has them (offline tolerance, audit trail).
     The rules files set the floor; cite them rather than repeating, and write only the numbers
     and the product-specific additions.

7. **Scope and exclusions.** Carry the boundary from discovery and sharpen it. Exclusions name
   specific things a reader might expect ("No real payment processing; payments are recorded,
   not charged").

8. **Plan the demo data.** What entities are seeded, roughly how many, over what period, and
   what makes it realistic (a plausible product list, a week of sales with a visible pattern).
   State that names and figures are fictional, how the UI labels it as demo data, and which
   demo accounts exist per role. Data that makes charts and empty states both demonstrable is
   part of the plan.

9. **Open questions.** Each with an owner, the default if unanswered, and what it blocks.

10. **Cut to length.** Three to six pages. Remove background already in discovery (link to
    it), any sentence that restates another, and any requirement nobody could fail. Then walk
    the primary flow and confirm every step is covered by at least one FR.

## Output

`docs/products/<app>/02-prd.md`, starting from `templates/_shared/PRD.template.md`, containing:

```markdown
# <App name> — product requirements

Status: draft | confirmed by user YYYY-MM-DD Discovery: ./01-discovery.md

## Overview <one paragraph: what it is, for whom, the objective>

## Users <roles, one line each; link to discovery>

## Features <table: feature | serves job | priority>

## User stories <story + acceptance criteria, grouped by feature>

## User flows <numbered steps + failure paths>

## Functional requirements <table: ID | requirement | priority | story>

## Non-functional requirements <table: ID | area | requirement with number>

## Scope and exclusions

## Demo data

## Open questions <table: question | default | blocks>
```

At the phase-2 checkpoint the user sees a summary of this file; see `new-application`.

## Quality criteria

- Every feature names the job it serves; every FR names a story.
- Every acceptance criterion and every NFR can be judged pass or fail by observation.
- Each must-have flow lists at least one failure path.
- NFRs cover performance, accessibility, security, i18n and browser support, with numbers.
- "Must" items are fewer than "should" plus "later" combined, or the PRD says why not.
- Exclusions are specific. The demo-data section says the data is fictional and how it is labelled.
- No technology names outside constraints inherited from discovery. No screen layouts.
- No invented metrics, clients or testimonials anywhere, including examples.

## Common mistakes

- Requirements that describe UI ("a blue button in the top right"). State the capability.
- Acceptance criteria that repeat the story in other words.
- Adding authentication, roles and admin screens to a single-user demo by habit.
- Leaving "TBD" in a must-have. Decide with a stated default, or move it to open questions.
