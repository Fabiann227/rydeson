---
name: architecture-design
description: 'Produces the technical architecture and build plan for an application (lifecycle phase 3): stack choice with reasons, components, module boundaries, API surface, auth model, integrations, deployment topology and ordered vertical slices, plus ADRs. Use for "design the architecture", "choose the stack", "technical plan", or before a feature that adds a service, integration or data store.'
---

# Architecture design

## Purpose

Make every structural decision once, in writing, so implementation can start without one.
The document is finished when a developer could begin building and the only choices left to
them are local ones.

## When to use

- Phase 3 of a new application, after `02-prd.md` is confirmed.
- A feature that introduces a new integration, background job, data store, auth change or
  deployment unit in an existing app (amend that app's `03-architecture.md`).

Do not use it for table and column design: hand that to the `database-design` skill and link
its output. API implementation detail belongs to `backend-development`; pipelines to
`data-engineering`; deployment steps to `deployment-workflow`.

## Inputs

- `docs/products/<app>/01-discovery.md` and `02-prd.md`.
- `docs/engineering/technology.md` — defaults and how to choose.
- Existing ADRs in `docs/architecture/adr/` — decisions already made that this app inherits.
- `.claude/rules/general-engineering.md`, `backend-conventions.md`, `security.md`.
- `templates/_shared/ADR.template.md`; the matching blueprint in `templates/blueprints/`.

## Workflow

1. **Extract the architectural drivers.** From the PRD, list only the requirements that shape
   structure: number of roles and whether data is per-user or per-organisation; data volume
   and growth; how interactive the UI is (forms and pages, or a live application surface);
   anything real-time, offline, scheduled or long-running; external systems; where it will be
   hosted and by whom maintained; whether it is a demo. Five to ten lines. Every later
   decision must point back to one of these or to a default.

2. **Decide the stack, with reasons.** Start from the defaults table in
   `docs/engineering/technology.md` and go row by row: keep the default unless a driver
   argues against it, and write the driver when you depart. The stack is not forced; it is
   also not a place for preference. Useful tests:
   - Mostly content, few authenticated screens → the content-site default, with islands for
     the interactive parts.
   - Mostly authenticated, stateful screens → the application default.
   - A single-user or self-contained demo → the embedded database option; a server database
     adds a hosting dependency the demo does not need.
   - Heavy data processing or scraping → a separate Python job beside the web app, sharing
     only the database or files.
     Check current versions and documentation of the chosen framework before committing; do not
     rely on remembered APIs.

3. **Draw the system context.** A small text or Mermaid diagram: users by role, the
   application, each external system, and the direction of each data exchange. If the diagram
   has one box and no arrows out, say so and move on; do not invent integrations.

4. **Define components and module boundaries.** Default to one deployable unit: a modular
   monolith organised by feature. For each module: its responsibility in one sentence, what it
   owns (data, routes, jobs), and what it may call. State the dependency direction and one
   rule that keeps it (for example "features import from `lib/`, never from each other").
   Give the planned top-level directory layout of `apps/<app>/`.

5. **Trace the data flow for the primary journey.** Step by step from user action to stored
   state and back, naming where validation, authorisation and each write happen. This is
   where missing pieces show up: a transaction boundary, a calculation with no home.

6. **Fix the API style and surface.** Choose the style that fits the stack (server actions or
   typed procedures for a same-repo frontend; REST when another client or a parallel frontend
   build will consume it). List the surface as a table: operation, method and path or
   procedure name, who may call it, request and response shape in brief, FR covered. This
   table is the contract that lets frontend and backend proceed in parallel, so it must be
   complete for every must-have FR. Conventions come from
   `.claude/rules/backend-conventions.md`.

7. **Set the authn/authz model.** Who signs in and how (or "no sign-in: single-user demo",
   stated explicitly); the library or provider; session mechanism; the role list; and a
   permission matrix of role against operation. Say where the check is enforced. If demo
   accounts exist, say how they are seeded and labelled.

8. **Integrations.** For each: purpose, direction, auth method, failure behaviour, and how it
   is faked in development and in the demo. A demo must run without real third-party
   credentials.

9. **Security requirements specific to this app.** Not the general rules (link
   `.claude/rules/security.md`): the personal data it holds, the endpoints open to the public
   and their abuse controls, file uploads, anything with money.

10. **Deployment topology and observability.** What runs where: static files, a Node server,
    a container, a database, a scheduler. Environment variables by name and purpose. What is
    logged, the health check, and how a failed job or request would be noticed. Hosting is not
    yet decided at RYDESON (see `docs/deployment/README.md`); design for a container host or
    VPS and do not name a provider as chosen unless the user did.

11. **Hand off the schema.** List entities and relationships at the conceptual level only,
    then use the `database-design` skill (or the database-engineer agent) for the schema.

12. **Plan the build as ordered vertical slices.** Each slice is a user-visible journey
    through every layer. Slice 1 is always: scaffold, tokens, layout shell, seed data, and the
    primary journey's happy path. For each slice: what the user can do at the end, FRs
    covered, API operations, tables touched, depends on. Order so that each slice is
    demonstrable and the riskiest technical item appears by slice 2.

13. **Write ADRs** and run the over-engineering check below.

### When to write an ADR

Write one for a decision that is expensive to reverse or that departs from a default:
framework, database, auth model, hosting, a major dependency, a departure from
`technology.md`. Do not write one for choices any developer could change in an afternoon.
One decision per ADR. File: `docs/architecture/adr/NNNN-title.md`, next free number, from
`templates/_shared/ADR.template.md`. It must contain the context (the drivers, not the
history), the decision in one sentence, at least two real alternatives with why each lost,
and the consequences including what gets harder. Accepted ADRs are not edited; supersede them.
An app that takes every default needs one short ADR recording the stack, nothing more.

### Over-engineering check

Remove each of these unless a named FR, NFR or driver requires it: more than one deployable
service; a message queue or event bus; a cache layer; a separate API gateway; a search
engine; WebSockets; multi-tenancy; a plugin system; a state-management library; container
orchestration. For each one kept, the document names the requirement. "It will scale better"
is not a requirement.

## Output

`docs/products/<app>/03-architecture.md`:

```markdown
# <App name> — architecture

Status: draft | accepted YYYY-MM-DD PRD: ./02-prd.md ADRs: NNNN, NNNN

## Drivers

## Stack <table: concern | choice | default? | reason>

## System context <diagram>

## Components and modules <table + directory layout + dependency rule>

## Data flow: primary journey

## API <style, then the surface table>

## Authentication and authorisation <model + permission matrix>

## Data model (conceptual) <entities, relationships; link to database design>

## Integrations

## Security requirements

## Deployment and observability <topology, env var names, logging, health>

## Build plan <table: slice | outcome | FRs | depends on>

## Risks and open decisions
```

Plus one or more ADRs.

## Quality criteria

- Every stack row is either marked as the default or has a driver as its reason.
- Every must-have FR appears in the API surface table and in exactly one slice.
- The permission matrix covers every role in the PRD, or sign-in is explicitly absent.
- Nothing on the over-engineering list is present without a named requirement.
- Slice 1 ends with the primary journey working end to end.
- An ADR exists for each irreversible decision, with alternatives and consequences.
- The demo can run with no real third-party credentials.
- No table definitions are in this file; they are in the database design.
