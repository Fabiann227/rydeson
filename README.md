# RYDESON

**RYDESON Growth Agency** — Building Growth, Creating Trust.

This repository contains the company website, the application portfolio, and the AI development
system that RYDESON uses to plan, design, build, test, document and deliver software with
Claude Code.

## What is here

| Path                                               | Contents                                                                                        |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| [apps/website/](apps/website/)                     | Company website and application catalog (Astro, bilingual)                                      |
| [packages/design-tokens/](packages/design-tokens/) | Brand and semantic design tokens                                                                |
| [templates/](templates/)                           | Application blueprints and shared document templates                                            |
| [docs/](docs/)                                     | Knowledge base: company, brand, design system, engineering, architecture, workflows, deployment |
| [.claude/](.claude/)                               | Rules, skills, agents and hooks for Claude Code                                                 |
| [CLAUDE.md](CLAUDE.md)                             | The context Claude Code loads in every session                                                  |
| [temp/](temp/)                                     | Original brand assets, kept unmodified                                                          |

## Quick start

```sh
npm install
npm run dev      # website at http://localhost:4321
```

Other commands: `npm run build`, `npm run check`, `npm run format`.

Requires Node.js 22. See [apps/website/README.md](apps/website/README.md) for details.

## Building a new application

Open Claude Code in this repository and describe the product, for example:

> Build the Point of Sale application from the roadmap.

The `new-application` skill runs the eight-phase lifecycle
([docs/workflows/application-lifecycle.md](docs/workflows/application-lifecycle.md)) and pauses
for your review after the product specification and after the UI plan. The planned portfolio
and its recommended order are in [docs/products/roadmap.md](docs/products/roadmap.md).

## Where to read more

- How the repository and AI system are organised: [docs/engineering/repository.md](docs/engineering/repository.md)
- Every topic and its source of truth: [docs/README.md](docs/README.md)
- Decisions made so far: [docs/architecture/adr/](docs/architecture/adr/)
- Deployment status and options: [docs/deployment/README.md](docs/deployment/README.md)
