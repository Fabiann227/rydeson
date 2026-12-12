# General engineering

Applies to all code in this repository.

## Approach

- Read the surrounding code and the app's README before changing anything. Match what is there.
- Solve the stated problem with the least machinery that does it properly. No speculative
  abstractions, config options, or dependencies "for later".
- Before adding a dependency, check whether the platform, the framework, or an existing
  dependency already covers it. Record significant additions in the app's README.
- Decisions that are expensive to reverse (framework, database, auth model, hosting) get an ADR
  in `docs/architecture/adr/`. Use `templates/_shared/ADR.template.md`.

## Code

- TypeScript in strict mode for JavaScript-family code. No `any` without a comment explaining why.
- Names say what a thing is or does. No abbreviations beyond common ones (`id`, `url`, `config`).
- Functions do one thing. If a function needs a comment to separate its sections, split it.
- Comments explain why, not what. Delete commented-out code.
- Validate data at every boundary (HTTP input, env vars, file content, third-party responses)
  with a schema; trust it inside the boundary.
- Handle errors where something useful can be done. Never swallow an error silently. Messages
  shown to users say what happened and what to do next; internal detail goes to logs only.
- No dead code, no TODO without an owner or issue reference.

## Structure

- Each app under `apps/` builds, tests and deploys on its own. Apps do not import from each other.
- Shared code lives in `packages/` and is extracted only after two real consumers exist.
- Inside an app, organise by feature first, technical layer second.
- Content and data are separate from presentation: structured files or a database, never
  hardcoded in components.

## Git

- Commit messages: imperative mood, what and why. Conventional prefixes (`feat:`, `fix:`,
  `docs:`, `chore:`, `refactor:`, `test:`) with an optional scope, e.g. `feat(website): ...`.
- One logical change per commit. Never commit generated output, secrets, or `.env` files.
- Commit or push only when the user asks.

## Honesty in output

- Sample data is realistic but clearly fictional, and labelled as demo data.
- Never fabricate company facts, client names, metrics, or URLs. See `docs/company/identity.md`.
- Report what was verified and what was not. A passing build is not a passing review.
