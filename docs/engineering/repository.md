# Repository and AI development system

## Layout

```
rydeson/
├─ CLAUDE.md                  Always-loaded context for Claude Code
├─ .claude/
│  ├─ settings.json           Hooks and shared project settings
│  ├─ rules/                  Conventions (8 files; some scoped to file paths)
│  ├─ skills/<name>/SKILL.md  Methods for recurring activities (18)
│  ├─ agents/<name>.md        Specialist subagents (11)
│  └─ hooks/                  Hook scripts (Node)
├─ apps/
│  └─ website/                Company website and application catalog
├─ packages/
│  └─ design-tokens/          Brand and semantic tokens (CSS)
├─ templates/
│  ├─ blueprints/             Domain starting points per application type
│  └─ _shared/                PRD, ADR, README, env and catalog-entry templates
├─ docs/                      Knowledge base (see docs/README.md)
└─ temp/                      Original brand assets from the owner — read-only
```

The reasons for this layout are in [ADR 0001](../architecture/adr/0001-monorepo-and-shared-design-tokens.md).

## Adding an application

1. `apps/<app>/` with its own `package.json` named `@rydeson/<app>`. npm workspaces pick it up.
2. Planning documents in `docs/products/<app>/`.
3. Styling imports `@rydeson/design-tokens`.
4. Scripts named `dev`, `build`, `check`, `test` so the root commands work across apps.
5. A README from `templates/_shared/README.template.md` and an `.env.example`.

## The AI development system

How the pieces divide the work is recorded in
[ADR 0004](../architecture/adr/0004-ai-development-system.md).

### Rules — `.claude/rules/`

| File                      | Applies to                                             |
| ------------------------- | ------------------------------------------------------ |
| `general-engineering.md`  | Everything                                             |
| `security.md`             | Everything                                             |
| `frontend-conventions.md` | Interface files in `apps/`                             |
| `design-system.md`        | Interface files, the token package, design-system docs |
| `backend-conventions.md`  | API routes, server code, services                      |
| `database-conventions.md` | Migrations, schema files, SQL                          |
| `testing.md`              | Test files                                             |
| `documentation.md`        | `docs/`, READMEs, templates, `.claude/` Markdown       |

### Skills — `.claude/skills/`

| Phase                | Skills                                                                                                                                          |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Orchestration        | `new-application`                                                                                                                               |
| Product and planning | `product-discovery`, `product-requirements-document`, `architecture-design`                                                                     |
| UI/UX and frontend   | `ui-ux-design`, `design-system-management`, `frontend-development`, `frontend-quality-review`                                                   |
| Backend and data     | `backend-development`, `database-design`, `data-engineering`, `automation-development`                                                          |
| Quality and delivery | `testing-strategy`, `security-hardening`, `performance-optimization`, `deployment-workflow`, `documentation-generation`, `catalog-registration` |

### Agents — `.claude/agents/`

| Agent               | Phase | Writes code                 |
| ------------------- | ----- | --------------------------- |
| `business-analyst`  | 1–2   | No (documents)              |
| `product-architect` | 3     | No (documents)              |
| `ui-ux-designer`    | 4     | No (documents)              |
| `frontend-engineer` | 5     | Yes                         |
| `backend-engineer`  | 5     | Yes                         |
| `database-engineer` | 3, 5  | Yes                         |
| `data-engineer`     | 5     | Yes                         |
| `qa-engineer`       | 6     | Yes (tests and local fixes) |
| `security-reviewer` | 6     | No (read-only)              |
| `devops-engineer`   | 7     | Yes                         |
| `code-reviewer`     | Any   | No (read-only)              |

### Hooks — `.claude/settings.json`

| Hook                      | When                 | Effect                                                                                  |
| ------------------------- | -------------------- | --------------------------------------------------------------------------------------- |
| `guard-secrets.mjs`       | Before Write or Edit | Blocks content that matches credential patterns; asks before writing a real `.env` file |
| `format-on-edit.mjs`      | After Write or Edit  | Formats the changed file with the repository's Prettier                                 |
| `check-design-tokens.mjs` | After Write or Edit  | Reports raw hex colours and arbitrary Tailwind values in interface files under `apps/`  |

Hook scripts are plain Node with no dependencies beyond the repository's Prettier. They exit
quietly when they cannot do their job, so a hook fault never blocks work.

## Maintaining the system

- A convention changes → edit the rule. A method changes → edit the skill. A fact changes →
  edit the doc that owns it (`docs/README.md` lists owners).
- After renaming or moving a doc, search `.claude/` and `docs/` for its old path.
- To check that Claude Code sees the configuration: start a session in the repository and run
  `/context` (loaded memory and rules), `/agents`, and `/hooks`. Skills appear in the skill list
  and can be invoked as `/<skill-name>`. `claude doctor` reports invalid settings.
- Personal overrides go in `.claude/settings.local.json`, which is not committed.
