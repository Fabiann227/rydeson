# Technology

No stack is mandatory at RYDESON. Each product gets the stack its requirements call for, and the
choice is recorded in an ADR. This page gives the defaults — what to use when nothing argues
for something else — and how to decide.

## How to choose

1. Start from the product's needs: who uses it, how much data, how interactive, what
   integrations, who will maintain it, and where it will be hosted.
2. Prefer what RYDESON already runs, when it fits. Shared knowledge and shared tokens are worth
   more than a marginally better tool.
3. Prefer boring, well-documented technology with long-term support.
4. A different choice is welcome when a requirement justifies it. Write the reason in the ADR.
5. Check the current version and documentation before starting. Frameworks move; do not rely on
   remembered APIs.

## Defaults

| Concern                                        | Default                                                                        | Reach for something else when                                   |
| ---------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Language                                       | TypeScript (strict)                                                            | Data and ML work → Python.                                      |
| Content-led site (company site, landing pages) | Astro                                                                          | The site is mostly an authenticated app.                        |
| Interactive web application                    | Next.js (App Router) with React                                                | The team or client has a strong reason for another framework.   |
| Styling                                        | Tailwind CSS v4 with `@rydeson/design-tokens`                                  | A client design system mandates otherwise.                      |
| Components                                     | Built in-app on accessible primitives (Radix UI or the framework's equivalent) | —                                                               |
| Database                                       | PostgreSQL                                                                     | A single-user or embedded demo → SQLite.                        |
| Data access                                    | Drizzle ORM, SQL migrations under version control                              | The team prefers Prisma; analytical workloads use SQL directly. |
| Validation                                     | Zod, at every boundary                                                         | Python → Pydantic.                                              |
| Authentication                                 | A maintained library or provider (Auth.js, Better Auth, or the host's)         | Never hand-rolled.                                              |
| Charts                                         | Apache ECharts or Recharts                                                     | Bespoke visualisation → D3.                                     |
| Data pipelines, scraping                       | Python (httpx, Playwright, pandas or Polars), scheduled jobs                   | Small tasks inside a TypeScript app can stay in TypeScript.     |
| Workflow automation                            | A job queue in the app (pg-boss, BullMQ) or n8n for integration-heavy flows    | —                                                               |
| Unit and integration tests                     | Vitest                                                                         | Python → pytest.                                                |
| End-to-end tests                               | Playwright                                                                     | —                                                               |
| Formatting and linting                         | Prettier, ESLint, `tsc --noEmit`                                               | Python → Ruff.                                                  |
| Package manager                                | npm workspaces                                                                 | —                                                               |
| Containers                                     | Docker, one image per app                                                      | Static sites deploy as files.                                   |

## Versions in use

| Tool                    | Version | Where                                            |
| ----------------------- | ------- | ------------------------------------------------ |
| Node.js                 | 22 LTS  | All JavaScript apps                              |
| Astro                   | 7       | `apps/website`                                   |
| Tailwind CSS            | 4       | `apps/website`, `apps/pos`                       |
| Next.js                 | 16      | `apps/pos`                                       |
| SQLite (better-sqlite3) | 13      | `apps/pos` — see ADR 0006 for why not PostgreSQL |

Update this table when an app adopts a new major version.

## Hosting

Not yet decided for RYDESON. Each app is built so it can run on a container host or a VPS
(Node server or static files). See `docs/deployment/README.md`.
