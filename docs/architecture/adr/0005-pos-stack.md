# 0005. Point of Sale demo on Next.js with JSON route handlers and sealed-cookie sessions

|        |            |
| ------ | ---------- |
| Status | Accepted   |
| Date   | 2026-11-25 |
| Scope  | `apps/pos` |

## Context

RYDESON Kasir Demo (`docs/products/pos/02-prd.md`) is a public demonstration point of sale.
The forces that shape its stack:

- The checkout is a live application surface: cart, search and totals must respond without a
  server round trip (FR-4, FR-5). Every other screen is a form, a table or a read-only page.
- A sale is one atomic, idempotent write with exact integer arithmetic (FR-10 to FR-17).
- There are exactly two accounts, shared by every visitor, with published passwords. No
  registration, password change or user management may exist (FR-1). Several visitors use the
  same account at once and must not affect each other's sessions (FR-3).
- It runs as one container on a shared server with 700 MB for everything, and its image is
  built on that server within about 2 GB.
- Fixed beforehand: npm workspace `@rydeson/pos`, Tailwind CSS v4 with
  `@rydeson/design-tokens`, Indonesian only with one message catalogue.

The database choice and the reset mechanism are recorded separately in
[ADR 0006](0006-pos-embedded-database-and-reset.md).

## Decision

We build `apps/pos` as a single Next.js 16 (App Router) application in strict TypeScript 5.9
on Node.js 22, and:

- **Rendering.** Every page is a Server Component rendered per request that calls the
  feature's query functions directly. The checkout is one client component with a local
  reducer. `cacheComponents` stays off; no page is prerendered.
- **API.** All mutations are JSON route handlers under `/api/v1` with the repository's single
  error shape and conventional status codes. Server Functions are not used.
- **Sessions.** iron-session 9 seals the session into one `HttpOnly`, `Secure`,
  `SameSite=Lax`, `__Host-` cookie; nothing is stored on the server. Passwords of the two
  seeded accounts are stored as bcrypt hashes (bcryptjs). Sign-in is one route handler that
  looks up the account and compares the hash.
- **CSRF.** Every non-GET handler requires an `Origin` equal to the configured application
  origin, a `Sec-Fetch-Site` of `same-origin` when present, and a JSON content type.
- **Validation.** Zod 4 schemas shared by forms and handlers.
- **Components.** Built in the app on native elements (`<dialog>`, `<select>`), no component
  or chart library; the two bar charts are server-rendered SVG.
- **Rate limiting.** rate-limiter-flexible with its in-memory store, keyed by the client
  address taken from the `X-Forwarded-For` entry set by Caddy.
- **Tests.** Vitest for domain, service and handler tests against a real SQLite file;
  Playwright for the journeys.
- **Packaging.** `output: 'standalone'`; the runtime image contains only the traced output and
  starts with `node server.js`. The workspace install in the image is scoped to
  `@rydeson/pos`, so the Node binary that the repository root pins as an npm development
  dependency is neither installed nor used there.

Exact versions and the commands and pages used to check them on 2026-11-25 are in
`docs/products/pos/03-architecture.md`, sections 2 and 16.

## Alternatives considered

| Option                                                        | Why it was not chosen                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Astro with islands, as `apps/website`                         | The product is almost entirely authenticated, stateful screens. `technology.md` reserves Astro for content-led sites; the checkout, the forms and the role-gated pages are what Next.js is the default for.                                                                                                                                                                                                                                                                             |
| A client-rendered single-page app with a separate API service | Two deployable units and a second memory budget for no requirement. Server-rendered owner pages need no client data layer.                                                                                                                                                                                                                                                                                                                                                              |
| Server Functions for mutations                                | They give framework CSRF checks and less boilerplate, but they return values rather than HTTP responses. The contract needs 409, 422 and 429 with `Retry-After`, a documented idempotency key, parallel frontend and backend work against a fixed surface, and a test that fires 20 simultaneous requests at a known URL.                                                                                                                                                               |
| Better Auth (or Auth.js) with database sessions               | A complete authentication framework exposes endpoints to change a password, update a profile, list and revoke sessions. On two public, shared accounts each of those lets one visitor lock out or deface every other, so each would have to be found and disabled, and re-checked on every upgrade. It also adds four tables that the hourly reset must step around. iron-session and bcryptjs are both maintained libraries; no hashing or session cryptography is written in the app. |
| Argon2id through `@node-rs/argon2`                            | Preferable in general. It would add a second native binary to trace into the standalone image for two hashes of passwords that are published on the login page. bcrypt is allowed by the security rules.                                                                                                                                                                                                                                                                                |
| TypeScript 7.0 (current `latest`)                             | typescript-eslint 8.74 declares `typescript <6.1.0`. 5.9 is also what `apps/website` uses.                                                                                                                                                                                                                                                                                                                                                                                              |
| Recharts or ECharts                                           | Two bar series of at most 60 values do not justify a client-side chart bundle against the LCP target on a phone.                                                                                                                                                                                                                                                                                                                                                                        |
| Radix UI primitives                                           | The widgets needed (one confirmation dialog, selects, tabs made of buttons) exist natively. Some primitives render inline `style` attributes, which the strict CSP forbids.                                                                                                                                                                                                                                                                                                             |

## Consequences

- One process, one image, one port. Frontend and backend share types and the Zod schemas.
- The CSRF defence is application code (a short, tested Origin check) instead of a framework
  feature. It must be applied by the shared handler wrapper, and a test must prove every
  non-GET handler uses it.
- Sessions cannot be revoked from the server: a cookie copied before sign-out stays valid
  until its four-hour seal expires. Accepted because the credentials are public. If real
  accounts are ever added, this ADR must be superseded and a real authentication library
  with server-side sessions adopted.
- Rate-limit state and the reset timer live in the process; this is correct for exactly one
  instance.
- Next.js 16 specifics the team must follow: `proxy.ts` (not `middleware.ts`) and it shares no
  module state with the rest of the app; request APIs are asynchronous; `next lint` no longer
  exists, so `check` runs ESLint and `tsc` directly; the nonce-based CSP requires every page
  to be rendered per request.
- The stable Drizzle line (0.45) is used while its website documents 1.0-rc. API details are
  taken from the installed package. Moving to 1.0 after its release is a routine upgrade.
- Revisit when: a second language is added (adopt an i18n library), a design needs a widget
  with no native equivalent (add one primitive and re-check the CSP), or charts become
  interactive.
