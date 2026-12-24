# RYDESON

RYDESON Growth Agency — "Building Growth, Creating Trust". A digital growth and technology
solutions agency: software development, data solutions, automation & AI, and IT consulting.
Web: rydeson.tech (apps on subdomains, e.g. pos.rydeson.tech) · Email: rydeson.tech@gmail.com ·
Instagram: @rydeson.id. `rydeson.com` and `rydeson.co` are not ours; never use them (see
`docs/company/identity.md`).

This repository holds the company website, the application portfolio, and the AI development
system (rules, skills, agents) that builds them. A request here is usually a product idea or a
feature description; the standards below are already decided, so do not ask the user to restate them.

## Where things live

| Path                      | Contents                                                                                   |
| ------------------------- | ------------------------------------------------------------------------------------------ |
| `apps/website/`           | Company website (Astro, bilingual ID/EN). Hosts the application catalog.                   |
| `apps/<app>/`             | One folder per portfolio application. Independently buildable and deployable.              |
| `packages/design-tokens/` | Brand and semantic tokens. The only place raw colour values are written.                   |
| `templates/`              | Blueprints and starter files for new applications.                                         |
| `docs/`                   | Knowledge base. Start at `docs/README.md` — it maps each topic to its one source of truth. |
| `.claude/`                | Rules, skills, agents, hooks.                                                              |
| `temp/`                   | Original brand assets supplied by the owner. Read-only; never edit or delete.              |

## Commands

Run from the repository root (npm workspaces):

- `npm run dev` — website dev server
- `npm run build` — website production build
- `npm run check` — type checks across workspaces
- `npm run test` — tests across workspaces
- `npm run format` — Prettier

Each app documents its own commands in its README.

## How work flows

A **new application** follows the eight-phase lifecycle in `docs/workflows/application-lifecycle.md`:
discovery → product spec → architecture → UI/UX plan → implementation → QA → docs & deployment →
catalog registration. Use the `new-application` skill; it sequences the other skills and agents.

A **feature or fix** in an existing app skips to the phases it needs. Read that app's README and
its spec in `docs/products/<app>/` first.

Scale the process to the task. A copy change needs no spec; a new app needs all eight phases.

## Skills and agents

- Skills in `.claude/skills/` hold the method for a recurring activity. Load the matching skill
  before starting that activity instead of improvising a process.
- Agents in `.claude/agents/` are specialists with their own context. Delegate when work is
  separable (a review, a schema design, a parallel build of frontend and backend) or when an
  independent second opinion matters. Do small or tightly coupled work directly.
- Choose agents by need. A typical new app: business-analyst → product-architect → ui-ux-designer →
  frontend-engineer / backend-engineer → qa-engineer. Never run all agents by default.
- Give each agent the spec path, the files in scope, and the definition of done. Agents hand
  results back; the main session integrates and verifies.
- Review agents (code-reviewer, security-reviewer, qa-engineer) report findings with evidence.
  Findings are fixed, not just listed.

## Non-negotiables

1. **No invented facts.** No fabricated clients, team members, history, metrics, testimonials,
   or demo URLs. Unknown means "not yet available", stated plainly. See `docs/company/identity.md`.
2. **Brand is fixed.** Colours, typeface and logo come from `docs/brand/brand-guidelines.md` and
   `packages/design-tokens/`. Never substitute them. Components use tokens, never raw hex.
3. **Design is deliberate.** Follow `docs/design-system/principles.md` before building any
   interface. A successful build does not prove the interface is good — look at it.
4. **Secrets stay out of the repo.** Configuration comes from environment variables, documented
   in each app's `.env.example`.
5. **Demo data is labelled.** Sample data and demo-only behaviour are marked as such in the UI
   and in the README.
6. **Verify before claiming.** "Deployed", "tested" and "works" each mean it was actually
   checked, and the report says how.
7. **Existing files are evidence.** Read before changing; never overwrite or delete without a reason.

## Technology

No stack is mandatory. Choose per product and record the choice in an ADR under
`docs/architecture/adr/`. Defaults when nothing argues otherwise are in
`docs/engineering/technology.md` (TypeScript, Astro for content sites, Next.js or similar for
applications, PostgreSQL, Tailwind CSS v4 with the RYDESON tokens).

Detailed conventions load automatically from `.claude/rules/` when you touch matching files.

## Language

Code, comments, commits and internal docs are in English. Website copy is bilingual: Indonesian
(under `/id/`) and English (the default, unprefixed). User-facing copy in portfolio apps
follows that app's spec.
