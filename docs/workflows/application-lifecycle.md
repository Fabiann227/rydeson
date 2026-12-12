# Application lifecycle

Every new RYDESON application moves through eight phases. Each phase has an owner, an output
that is written down, and an exit condition. The `new-application` skill runs this sequence.

Scale it to the work: a full application uses every phase; a feature in an existing app starts
at whichever phase its uncertainty begins and skips the rest.

Outputs for an app named `<app>` are stored in `docs/products/<app>/` (specs and plans) and
`apps/<app>/` (code and app-level docs). File numbers follow the phase that produces them, so
there is no `05-` or `07-` document: phase 5 produces the code and phase 7 produces the app's
own README and `docs/`. Progress across phases is tracked in `docs/products/<app>/STATUS.md`,
maintained by the main session.

`06-qa-report.md` has one owner: the `testing-strategy` skill defines its template. Other
quality skills (`frontend-quality-review`, `security-hardening`, `performance-optimization`)
add their findings as sections of that same file.

| #   | Phase                        | Skill                                                                                           | Agent (when delegated)                                                | Output                                                    |
| --- | ---------------------------- | ----------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- | --------------------------------------------------------- |
| 1   | Discovery                    | `product-discovery`                                                                             | business-analyst                                                      | `docs/products/<app>/01-discovery.md`                     |
| 2   | Product planning             | `product-requirements-document`                                                                 | business-analyst, product-architect                                   | `docs/products/<app>/02-prd.md`                           |
| 3   | Technical architecture       | `architecture-design`, `database-design`                                                        | product-architect, database-engineer                                  | `docs/products/<app>/03-architecture.md`, ADRs            |
| 4   | UI/UX planning               | `ui-ux-design`                                                                                  | ui-ux-designer                                                        | `docs/products/<app>/04-ui-plan.md`                       |
| 5   | Implementation               | `frontend-development`, `backend-development`, `data-engineering`, `automation-development`     | frontend-engineer, backend-engineer, database-engineer, data-engineer | `apps/<app>/`                                             |
| 6   | Quality assurance            | `testing-strategy`, `frontend-quality-review`, `security-hardening`, `performance-optimization` | qa-engineer, security-reviewer, code-reviewer                         | `docs/products/<app>/06-qa-report.md`, fixes              |
| 7   | Documentation and deployment | `documentation-generation`, `deployment-workflow`                                               | devops-engineer                                                       | README, `.env.example`, API and database docs, deployment |
| 8   | Catalog registration         | `catalog-registration`                                                                          | —                                                                     | Catalog entry in `apps/website/src/content/projects/`     |

## Phase 1 — Discovery

Understand the idea, the business objective, the target users, the problems being solved and the
expected functionality. Read existing context first: `docs/company/identity.md`,
`docs/products/roadmap.md`, the matching blueprint in `templates/blueprints/`, and any related
app already built.

Ask the user only what cannot be found or reasonably assumed, and only when the answer changes
what gets built. State every assumption in the output.

**Exit:** the problem, users, and scope boundary are written down and nothing essential is unknown.

## Phase 2 — Product planning

Write a concise product specification: overview, target users, business requirements, core
features, user stories, user flows, functional and non-functional requirements, scope and
exclusions.

**Exit:** each requirement is testable, and scope and exclusions are explicit. For a new
application, the user has seen the PRD before architecture begins.

## Phase 3 — Technical architecture

Decide stack, application architecture, database design, API structure, authentication and
authorisation, integrations, security requirements and deployment architecture. Start from
`docs/engineering/technology.md` and existing ADRs; choose what the product needs rather than
repeating the last project's stack. Record each significant choice as an ADR.

**Exit:** a developer could start building from the document without making a structural decision.

## Phase 4 — UI/UX planning

Follow the design workflow in `docs/design-system/principles.md`: visual direction, tokens,
page structure, components, states and responsive behaviour.

**Exit:** the UI plan exists and has been checked against the product goal. For a new
application, the user has seen it before implementation.

## Phase 5 — Implementation

Build in thin vertical slices — one working journey end to end before widening. Follow
`.claude/rules/`. Frontend and backend can proceed in parallel once the API contract is fixed.
Keep the app independently buildable. Use realistic, clearly fictional sample data, labelled as
demo data in the UI.

**Exit:** every requirement in scope is implemented; lint, type check and tests pass.

## Phase 6 — Quality assurance

Verify against the PRD: functional requirements, user flows, API behaviour, database
operations, responsive behaviour, accessibility, security, performance, and error handling.
Exercise the running application, not only the test suite.

Issues found are fixed in this phase and re-verified. The QA report lists what was checked, how,
what was found, what was fixed, and anything left open with a reason.

**Exit:** no open defects against in-scope requirements, or each remaining one is accepted by
the user.

## Phase 7 — Documentation and deployment

Produce the README, setup instructions, environment variable documentation, API documentation
where there is an API, database documentation where there is a database, and deployment
instructions. Prepare the app to deploy.

Deploy only when access exists and the user has authorised it. After deploying, open the real
URL and check the primary journey. Never report a deployment as successful without that check.

**Exit:** a new developer can run the app from the README alone; if deployed, the URL was verified.

## Phase 8 — Catalog registration

Add the application to the website catalog with its category, description, screenshots,
technologies, features, project type, status, and demo URL. The format and rules are in
[catalog-registration.md](catalog-registration.md). A demo URL is added only after it was
verified in phase 7; otherwise the entry shows its development status.

**Exit:** the entry validates against the catalog schema and the website builds.

## Checkpoints with the user

For a new application, pause for the user at two points: after the PRD (phase 2) and after the
UI plan (phase 4). These are the cheapest moments to change direction. Elsewhere, proceed
without asking unless an essential fact is missing.
