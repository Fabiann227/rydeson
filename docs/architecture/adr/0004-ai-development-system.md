# 0004. Structure of the AI development system and use of external skills

|        |                                               |
| ------ | --------------------------------------------- |
| Status | Accepted                                      |
| Date   | 2026-11-25                                    |
| Scope  | Repository (`.claude/`, `CLAUDE.md`, `docs/`) |

## Context

The goal is that a future request needs only a product idea: the system already knows how
RYDESON plans, designs, builds, tests, documents and delivers. Claude Code offers several
mechanisms with different loading behaviour, and two external skill packs were suggested for
evaluation.

## Decision

### Where each kind of knowledge lives

| Mechanism         | Holds                                                                                                                         | Loaded                                                                          |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `CLAUDE.md`       | Identity, map of the repo, non-negotiables, how to use skills and agents                                                      | Every session. Kept under 200 lines.                                            |
| `.claude/rules/`  | Conventions that must always hold (engineering, frontend, backend, database, security, testing, documentation, design system) | General rules every session; path-scoped rules when matching files are touched. |
| `.claude/skills/` | The method for a recurring activity                                                                                           | On demand, when the activity starts.                                            |
| `.claude/agents/` | Specialist roles with their own context and tool limits; each preloads its skills                                             | When work is delegated.                                                         |
| `.claude/hooks/`  | Deterministic checks                                                                                                          | Automatically on file writes.                                                   |
| `docs/`           | Facts and reasoning: company, brand, design system, architecture, workflows                                                   | Read when referenced.                                                           |

Rules and docs are the sources of truth; skills and agents link to them and do not restate them.

### Skills: 18 rather than the 23 suggested

Skills with overlapping scope were merged so that each one carries real method and the listing
stays small:

- `product-discovery` includes business requirements analysis.
- `architecture-design` includes technical planning.
- `frontend-development` includes responsive design.
- `frontend-quality-review` includes accessibility review.
- `backend-development` includes API development.
- `automation-development` includes integration development.
- `security-hardening` replaces "security-review", and there is no project "code-review" skill,
  because Claude Code has built-in `/security-review` and `/code-review` commands with those
  names. Code review is done by the `code-reviewer` agent and the built-in command.

Two were added: `new-application`, which runs the eight-phase lifecycle from an idea, and
`catalog-registration` for phase 8.

### Agents: eleven, selected per task

business-analyst, product-architect, ui-ux-designer, frontend-engineer, backend-engineer,
database-engineer, data-engineer, qa-engineer, security-reviewer, devops-engineer, code-reviewer.
The two pure reviewers (security-reviewer, code-reviewer) have no write tools.

### Hooks: three

1. `guard-secrets` (before a write) — blocks content matching credential patterns and asks
   before writing a real `.env` file.
2. `format-on-edit` (after a write) — runs the repository's Prettier on the changed file.
3. `check-design-tokens` (after a write) — reports raw hex colours and arbitrary Tailwind
   values in interface files.

Type checking, linting and tests are not run on every edit: they are slow and belong in the
quality phase and in CI.

### External skills

- **UI UX Pro Max** — not installed. Its searchable UX, accessibility and stack guidance is
  useful, but its design-system generator outputs its own palettes and fonts and writes a
  competing `design-system/` folder. It may be installed by the owner as a reference
  (`/plugin marketplace add nextlevelbuilder/ui-ux-pro-max-skill`); the `ui-ux-design` skill
  states that it may be consulted for patterns only and that RYDESON tokens always win.
- **Addy Osmani's agent-skills** — not installed as a pack, because its 26 lifecycle skills
  overlap RYDESON's own and two would compete on every task. The substance of its
  `frontend-ui-engineering` skill (component structure, state placement, token-only colour,
  WCAG, the list of AI-look defaults to avoid, verification by looking) is incorporated into
  `.claude/rules/frontend-conventions.md`, `docs/design-system/principles.md`, and the
  `frontend-development` and `frontend-quality-review` skills.

Both packs are MIT licensed.

## Consequences

- One vocabulary and one process, with no competing instructions from third-party packs.
- External improvements do not arrive automatically; re-evaluate the two packs from time to time.
- Skills and agents must be kept in step with the docs they link to. Renaming a doc means
  searching `.claude/` for its path.
