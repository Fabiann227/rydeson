# Portfolio roadmap

The applications RYDESON builds to demonstrate its capabilities. Each is developed through the
lifecycle in [../workflows/application-lifecycle.md](../workflows/application-lifecycle.md), is
independently deployable, and is registered in the website catalog.

Status here must match the entry's `status` in `apps/website/src/content/projects/`.

## Current state

| #   | Application                     | Catalog entry                | Blueprint                                                                              | Status                                               | Spec                                                  |
| --- | ------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------- |
| 0   | RYDESON Company Website         | `rydeson-website`            | —                                                                                      | Preview deployed (2026-11-25)                        | [ADR 0002](../architecture/adr/0002-website-stack.md) |
| 1   | Point of Sale                   | `point-of-sale`              | [pos](../../templates/blueprints/pos.md)                                               | Demo available (2026-11-26)                          | [docs/products/pos](pos/STATUS.md)                    |
| 2   | Business Intelligence Dashboard | `bi-dashboard`               | [bi-dashboard](../../templates/blueprints/bi-dashboard.md)                             | Planned                                              | —                                                     |
| 3   | Marketplace                     | `marketplace`                | [marketplace](../../templates/blueprints/marketplace.md)                               | Planned                                              | —                                                     |
| 4   | Corporate Website (demo)        | `corporate-website`          | [corporate-website](../../templates/blueprints/corporate-website.md)                   | Planned                                              | —                                                     |
| 5   | Internal Management System      | `internal-management-system` | [internal-management-system](../../templates/blueprints/internal-management-system.md) | Planned                                              | —                                                     |
| 6   | Automation Platform             | `automation-platform`        | [automation-platform](../../templates/blueprints/automation-platform.md)               | Planned                                              | —                                                     |
| 7   | Rydesea                         | `rydesea`                    | —                                                                                      | In development; prototype demo verified (2026-12-24) | Separate repository (`maritime intelligence`)         |

Application names are working titles. Each gets a product name during discovery.

## Recommended order, and why

1. **Point of Sale.** The most recognisable need for the small and medium businesses RYDESON
   addresses, and it exercises the full range in one product: fast transactional UI, inventory
   logic, authentication and roles, reporting. Building it first also produces the Next.js and
   PostgreSQL foundation that later applications reuse.
2. **Business Intelligence Dashboard.** Demonstrates the Data Solutions service. It can use the
   POS's simulated sales data as its source, so the two demos tell one story: operate the
   business, then understand it.
3. **Marketplace.** The largest build (two-sided, checkout, seller area). It benefits from the
   auth, database and UI foundations established by the first two.
4. **Corporate Website (demo).** Small, and the stack is already proven by `apps/website`. A
   good candidate to run in parallel with a larger build.
5. **Internal Management System.** Reuses roles, records and workflow patterns from the POS and
   marketplace.
6. **Automation Platform.** Demonstrates the Automation & AI service. Most convincing when it
   automates something visible in the other demos (for example, a low-stock alert from the POS).

The order is a recommendation. A real client need changes it.

## Foundations to extract along the way

| After building           | Extract to `templates/starters/`                                                                                                                         |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Point of Sale            | Next.js application starter: config module, database and migrations setup, auth, token wiring, test setup, Dockerfile, demo-mode banner and seed pattern |
| BI Dashboard             | Chart theme on RYDESON tokens, simulated-dataset generator pattern                                                                                       |
| Corporate Website (demo) | Astro content-site starter, derived from `apps/website`                                                                                                  |

## Before the first application

- Decide hosting (see [../deployment/README.md](../deployment/README.md)) so demos can be
  deployed and their links published.
- Deploy the company website and configure inquiry delivery.

## Starting an application

Give Claude the idea, for example: "Build the Point of Sale application." The
`new-application` skill takes it from there, pausing for review after the product specification
and after the UI plan.
