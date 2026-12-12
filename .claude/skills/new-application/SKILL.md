---
name: new-application
description: 'Orchestrates building a new RYDESON portfolio application from a product idea through the eight lifecycle phases, choosing which phases, skills and agents the work needs. Use when the user says "build a new app", "create an application for…", "add a POS / dashboard / marketplace to the portfolio", or gives a product idea with no existing folder in apps/.'
argument-hint: '<product idea>'
---

# New application

## Purpose

Take a product idea to a built, verified, documented and catalogued application without the
user having to restate RYDESON's standards. This skill decides how much process the idea needs,
sequences the phase skills, decides what to delegate, and keeps a visible record of progress.

The phases, their owners, outputs and exit conditions are defined in
`docs/workflows/application-lifecycle.md`. This skill does not repeat them; it runs them.

## When to use

- The idea needs a new folder under `apps/`.
- The user asks for a substantial new module in an existing app and no spec covers it.

Do not use it for:

- A fix, copy change or small feature in an existing app. Read that app's README and
  `docs/products/<app>/`, then go straight to the phase skill that matches the work.
- Planning only ("write a PRD for…"). Use `product-discovery` or
  `product-requirements-document` directly.
- Registering an app that is already built. Use `catalog-registration`.

## Inputs

- The product idea (`$ARGUMENTS`). One line is enough.
- `docs/workflows/application-lifecycle.md`, `docs/products/roadmap.md`,
  `docs/engineering/technology.md`.
- The list of blueprints in `templates/blueprints/`.
- `docs/products/<app>/STATUS.md` if it exists. If it does, this is a resumed build: continue
  from the first unfinished phase instead of starting over.

## Workflow

1. **Name and locate.** Pick a short kebab-case slug for `<app>`. Check `apps/` and
   `docs/products/roadmap.md` for an existing or planned app that already covers the idea. If
   one does, say so and extend it instead of creating a near-duplicate.

2. **Size the effort.** Decide which of three shapes this is, and say which in one sentence
   before doing anything else.

   | Shape                      | Signs                                                                                 | Phases                                                                                                                                                                                                                  |
   | -------------------------- | ------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Full application           | New folder, more than one user role or more than about three screens, persistent data | All eight                                                                                                                                                                                                               |
   | Feature in an existing app | Folder exists, spec exists                                                            | Start where the uncertainty starts. New behaviour: amend 02-prd.md, then 5–6. New screens: also amend 04-ui-plan.md. New tables or integrations: also amend 03-architecture.md. Skip 8 unless the catalog text changes. |
   | Prototype                  | The user says "quick", "spike", "just to see", or wants to test one interaction       | 1 and 2 collapsed into a half-page brief in 01-discovery.md, a visual direction paragraph from phase 4, then 5. Phases 6–8 only if it is kept. Label it "prototype" in STATUS.md and the README.                        |

   When unsure between two shapes, choose the smaller one and state what would promote it.

3. **Pick the blueprint.** Match the idea to one file in `templates/blueprints/`:
   company or product site → `corporate-website.md`; buyers and sellers, listings, checkout →
   `marketplace.md`; counter sales, stock, shifts → `pos.md`; charts over existing data →
   `bi-dashboard.md`; staff records, approvals, back-office CRUD →
   `internal-management-system.md`; scheduled jobs, integrations, scraping, AI workflows →
   `automation-platform.md`. Match on the primary journey, not on the industry: a "restaurant
   app" for taking orders is a POS; one for analysing sales is a BI dashboard. If two fit, take
   the one that owns the primary journey and borrow sections from the other. If none fit, work
   without one and note that in STATUS.md. A blueprint is a starting list of questions and
   typical modules, never a scope to copy.

4. **Create `docs/products/<app>/STATUS.md`** (template below) and update it at every phase
   boundary. It is the hand-off between sessions.

5. **Run phases 1–4 in order**, each with its skill. Do not start coding before the outputs of
   phases 1–4 exist for a new application. The planning documents are short; the cost of
   skipping them is building the wrong thing well.

6. **Checkpoint A — after the PRD.** Stop and present, in the chat, not just as a file path:
   the problem in two sentences; the users; the must-have feature list; what is explicitly
   excluded; every assumption that would change the build if wrong; open questions. Ask for
   confirmation or corrections. Apply corrections to 01 and 02 before phase 3.

7. **Checkpoint B — after the UI plan.** Present: the visual direction statement verbatim; the
   primary journey as steps; the screen list with the layout form chosen for each; the stack
   decision from phase 3 in one line. Ask for confirmation. This is the last cheap moment to
   change direction.

8. **Phase 5 — implement.** First slice: project scaffold, tokens, layout shell, and the
   primary journey end to end with seed data. Verify it in a browser before widening.
   Frontend and backend may run in parallel only after the API contract (routes, request and
   response shapes, error shape) is written in 03-architecture.md or `apps/<app>/docs/api.md`.
   Until then, build sequentially. When running in parallel, the frontend works against the
   written contract with typed fixtures; the main session integrates and runs the journey
   against the real backend afterwards.

9. **Phase 6–8** with their skills. Review findings are fixed, then re-verified. Deployment
   happens only with access and the user's authorisation; otherwise prepare it and say so.

10. **Report** using the completion report shape below.

### Direct work or delegation

| Phase | Skill                                                                                           | Delegate to                                                           | Do it directly when                                                                                              |
| ----- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 1     | `product-discovery`                                                                             | business-analyst                                                      | Almost always. The main session needs this context anyway.                                                       |
| 2     | `product-requirements-document`                                                                 | business-analyst                                                      | Usually direct; delegate only for a large multi-role product.                                                    |
| 3     | `architecture-design`, `database-design`                                                        | product-architect, database-engineer                                  | The app has no database or one simple one. Delegate schema design when there are more than about eight entities. |
| 4     | `ui-ux-design`                                                                                  | ui-ux-designer                                                        | Under about five screens.                                                                                        |
| 5     | `frontend-development`, `backend-development`, `data-engineering`, `automation-development`     | frontend-engineer, backend-engineer, database-engineer, data-engineer | The app is small or the layers are tightly coupled (for example server-rendered pages with inline queries).      |
| 6     | `testing-strategy`, `frontend-quality-review`, `security-hardening`, `performance-optimization` | qa-engineer, security-reviewer, code-reviewer                         | Never fully direct: at least one review should come from an agent that did not write the code.                   |
| 7     | `documentation-generation`, `deployment-workflow`                                               | devops-engineer                                                       | No deployment is being performed.                                                                                |
| 8     | `catalog-registration`                                                                          | none                                                                  | Always direct.                                                                                                   |

Delegate when the work is separable and its result can be checked from the outside. Never
launch every agent by default. A prototype normally uses none.

### Briefing a subagent

A subagent knows only what the brief says. Every brief contains:

- **Goal** in one sentence, and the phase it belongs to.
- **Spec paths** to read first: the relevant files in `docs/products/<app>/`, plus the skill
  to load by name.
- **Files in scope** (directories it may create or change) and **out of scope** (everything
  else, named where there is a risk: another agent's directory, `packages/design-tokens/`).
- **Fixed decisions** it must not reopen: stack, API contract, visual direction.
- **Definition of done**: the commands that must pass, the behaviour that must be observable,
  and what to hand back (changed files, what was verified and how, what was not).

After it returns, read the changed files and run the checks yourself. An agent's "done" is a
claim until verified.

## Output

- `docs/products/<app>/01-discovery.md`, `02-prd.md`, `03-architecture.md`, `04-ui-plan.md`,
  `06-qa-report.md`; ADRs in `docs/architecture/adr/`; code in `apps/<app>/`; catalog entry.
- `docs/products/<app>/STATUS.md`:

```markdown
# <App name> — status

Shape: full application | feature | prototype
Blueprint: templates/blueprints/<type>.md | none
Updated: YYYY-MM-DD

| #   | Phase     | State                                               | Output | Notes |
| --- | --------- | --------------------------------------------------- | ------ | ----- |
| 1   | Discovery | done / in progress / skipped (reason) / not started | path   |       |
| …   |           |                                                     |        |       |

## Checkpoints

- A (PRD): pending | confirmed YYYY-MM-DD — changes requested: …
- B (UI plan): pending | confirmed YYYY-MM-DD — changes requested: …

## Open items

- …
```

- Completion report to the user: what was built (one paragraph); how to run it (commands);
  what was verified and how (browser journey, tests, review); what was not verified;
  deployment state (deployed and checked at URL on date / prepared, not deployed); catalog
  status; open items and assumptions still unconfirmed.

## Quality criteria

- The shape and blueprint were stated before phase 1 began.
- No file exists under `apps/<app>/` dated before 01–04 for a full application.
- Both checkpoints are recorded in STATUS.md with a date; neither was skipped silently.
- Parallel frontend and backend work started only after a written API contract.
- Every delegated task had a brief with spec path, scope and definition of done.
- STATUS.md matches reality: every "done" has an output path that exists.
- The completion report separates verified from unverified and contains no "deployed" or
  "tested" claim without the method.
