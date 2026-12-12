# Templates

Starting material for new RYDESON applications. Used by the `new-application` skill and the
lifecycle in `docs/workflows/application-lifecycle.md`.

## `blueprints/` — one per application type

A blueprint is domain knowledge for a type of application: typical users, core modules, a data
model starting point, key screens, a recommended stack, demo data plan, and the traps of that
domain. Discovery starts from the matching blueprint instead of a blank page.

| Blueprint                                                                 | For                                                   |
| ------------------------------------------------------------------------- | ----------------------------------------------------- |
| [corporate-website.md](blueprints/corporate-website.md)                   | Company and business websites                         |
| [marketplace.md](blueprints/marketplace.md)                               | Multi-seller marketplaces and e-commerce              |
| [pos.md](blueprints/pos.md)                                               | Point of sale and retail management                   |
| [bi-dashboard.md](blueprints/bi-dashboard.md)                             | Analytics and business intelligence dashboards        |
| [internal-management-system.md](blueprints/internal-management-system.md) | Operational systems with roles, records and approvals |
| [automation-platform.md](blueprints/automation-platform.md)               | Workflow automation and integration platforms         |

A blueprint is a default, never a mandate. Every item is confirmed or changed for the actual
product, and the stack is decided in an ADR.

## `_shared/` — files every application needs

| File                                                               | Copy to                                         | When                          |
| ------------------------------------------------------------------ | ----------------------------------------------- | ----------------------------- |
| [PRD.template.md](_shared/PRD.template.md)                         | `docs/products/<app>/02-prd.md`                 | Phase 2                       |
| [ADR.template.md](_shared/ADR.template.md)                         | `docs/architecture/adr/NNNN-title.md`           | Any significant decision      |
| [README.template.md](_shared/README.template.md)                   | `apps/<app>/README.md`                          | Phase 5, completed in phase 7 |
| [env.example.template](_shared/env.example.template)               | `apps/<app>/.env.example`                       | Phase 5                       |
| [catalog-entry.template.yaml](_shared/catalog-entry.template.yaml) | `apps/website/src/content/projects/<slug>.yaml` | Phase 8                       |

## Why there are no code starters yet

Runnable starter projects are extracted from real applications, not written in advance: a
starter invented before its first use encodes guesses. `apps/website` is the working reference
for an Astro site. When the first Next.js application is built, its foundation (config, auth,
database setup, token wiring, test setup) is extracted to `templates/starters/` and this page is
updated. See `docs/products/roadmap.md`.
