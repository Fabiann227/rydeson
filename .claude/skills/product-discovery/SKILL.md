---
name: product-discovery
description: 'Turns a one-line product idea into a written problem statement with users, business objective, constraints, risks and a scope boundary (lifecycle phase 1). Use for "analyse this idea", "what should this app do", "business requirements for…", "discovery for…", or at the start of any new application before a PRD exists.'
---

# Product discovery

## Purpose

Establish what problem the product solves, for whom, and where it stops, before anyone lists
features. The output is the foundation the PRD is derived from. Discovery is finished when the
remaining unknowns no longer change what would be built.

## When to use

- Phase 1 of a new application (see `docs/workflows/application-lifecycle.md`).
- The user asks for business requirements analysis, or gives an idea that is still a category
  ("a POS", "something for clinics") rather than a product.

Do not use it when a discovery file already exists and is still accurate: go to
`product-requirements-document`. For a feature in an existing app, write a short "Problem and
users" note at the top of the PRD amendment instead of a new discovery file.

## Inputs

Read before writing or asking anything:

- `docs/company/identity.md` — who RYDESON serves and what may be claimed.
- `docs/products/roadmap.md` — whether the idea is already planned and how it was described.
- The matching `templates/blueprints/<type>.md`.
- Any existing app in `apps/` in the same domain: its README and `docs/products/<app>/`.
- Everything the user has said in this conversation about the idea.

## Workflow

1. **Restate the idea as a situation, not a product.** Write one sentence in the form
   "<who> currently <does what, how>, which causes <cost or risk>". If you cannot fill all
   three parts from the inputs, that gap is your first unknown. "A POS for coffee shops" is a
   product; "a two-person coffee kiosk records sales in a notebook, so the owner cannot tell
   which items make money" is a situation.

2. **Sort every statement into known, assumed, unknown.**
   - _Known_: the user said it, or a repo document states it.
   - _Assumed_: you chose it because it is the common case and the build would be similar
     either way. Write the assumption and what it rests on.
   - _Unknown_: you cannot choose without guessing, and the choice changes the build.

3. **Decide what to ask.** Ask a question only if all three are true: the answer is not in
   the inputs; a reasonable default does not exist or two defaults lead to different builds;
   and a wrong guess costs more than a round-trip. Ask at most five, in one message, each
   with the default you will use if unanswered. The questions that usually pass the test:
   - Who is the primary user and on what device do they use it?
   - Is this a portfolio concept with fictional data, an internal product, or for a real client?
   - What is the one thing it must do on day one?
   - Is there an existing system or data source it must work with?
   - Is anything deliberately out (payments, multi-branch, mobile app)?

   Do not ask about stack, colours, hosting, or anything RYDESON has already decided. Do not
   ask when the product is a portfolio concept and the answer is a matter of taste: decide,
   record the assumption, move on. If the user is unavailable, proceed on defaults and mark
   the file "assumptions unconfirmed".

4. **Identify users and their jobs.** List each distinct role (two to four is typical). For
   each: context of use (place, device, frequency, pressure), and the jobs they come to do,
   written as "When <situation>, I want to <motivation>, so I can <outcome>". Mark one role and
   one job as primary. A role that only "views reports" is still a role; an "admin" that
   exists only because apps usually have one is not.

5. **State the business objective and how success would be observed.** One objective, in the
   owner's terms (fewer stock-outs, faster quotes, fewer manual hours). Then two to four
   observable signals: something a person could see or count once the product is in use.
   Signals are targets or observations to make, never results. RYDESON has no track record to
   cite; do not invent baselines or percentages.

6. **List constraints.** Only real ones: users' devices and connectivity, language (Indonesian,
   English or both), currency and locale, regulation that applies (personal data, tax
   invoices), integrations required, whether it is a demo with fictional data, deadline.

7. **Look at reference products.** Name two to four existing products or product categories
   that solve an adjacent problem. For each, one line on what it does well for this user and
   one on why it does not already solve this situation (cost, complexity, language, fit).
   This is from general knowledge unless you actually researched it; say which. Never present
   remembered detail about a named product as verified fact.

8. **Name the risks.** Three to six, each with a response. Cover at least: the riskiest
   assumption about users; the hardest technical part; anything that depends on a third party;
   scope growth. "Users may not adopt it" is not a risk statement; "cashiers will not use it if
   a sale takes longer than the notebook" is.

9. **Draw the scope boundary.** Three lists: in (this version), later (plausible, deferred),
   out (not this product). Put something in "out" for every blueprint module you chose not to
   include, so the omission is visibly deliberate.

10. **Check the exit condition.** Read the file as the person who will write the PRD. If they
    would have to guess a user, a platform, or whether a major capability is in or out,
    discovery is not finished.

## Output

`docs/products/<app>/01-discovery.md`, one to two pages:

```markdown
# <App name> — discovery

Status: draft | assumptions unconfirmed | confirmed by user YYYY-MM-DD
Project type: concept | internal-product | client-project
Blueprint: templates/blueprints/<type>.md | none

## Problem

<The situation sentence, then two or three sentences of consequence.>

## Users and jobs

| Role | Context of use | Jobs | Primary? |

## Business objective

<One objective.>
Signals of success: <2–4 observable signals, phrased as what to look for>

## Known / assumed / unknown

| Statement | Status | Basis or default |

## Constraints

## Reference products

| Product or category | What it does well here | Why it does not solve this |

## Risks

| Risk | Response |

## Scope boundary

**In:** … **Later:** … **Out:** …

## Questions asked and answers
```

## Quality criteria

- The problem section describes a situation and a cost; it names no feature.
- Every row in the known/assumed/unknown table has a basis; no "unknown" remains that would
  change the build, or the status line says so.
- No more than five questions were asked, and each carried a default.
- Exactly one primary role and one primary job are marked.
- Success signals are observable and none is stated as an achieved result or invented number.
- The "out" list is not empty.
- Nothing about clients, metrics or market size is asserted without a source.

## Common mistakes

- Writing a feature list and calling it discovery. Features belong to phase 2.
- Asking the user ten questions to avoid making a decision.
- Copying the blueprint's module list into scope.
- Treating a portfolio concept as if a real client existed. Fictional context is fine; label it.
