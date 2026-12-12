---
name: backend-development
description: 'Builds server-side code and APIs for a RYDESON app, contract first, one vertical slice at a time, with per-record authorisation, idempotent mutations and a real-HTTP smoke test. Use when asked to "build the backend", "add an endpoint", "create the API", "implement server logic", "add auth to the API", or when phase 5 implementation of an app with a server begins.'
---

# Backend development

## Purpose

Turn the architecture document into a working, tested server: a written contract, layered code,
and proof from real HTTP calls that it behaves as the contract says. Conventions (status codes,
error shape, layering rules, config rules) are in `.claude/rules/backend-conventions.md` and
`.claude/rules/security.md`. This skill is the order of work and the decisions inside it.

## When to use

- Implementing or extending an API, server actions, background handlers, or service logic in
  `apps/<app>/`.
- Not for schema design: use `database-design` first if tables do not exist yet.
- Not for scheduled jobs, webhooks into other systems or workflow engines: use
  `automation-development`. Not for ingestion pipelines: use `data-engineering`.
- Not for stack or auth-model selection: that is `architecture-design` and belongs in an ADR.

## Inputs

- `docs/products/<app>/02-prd.md` (requirements, roles) and `03-architecture.md` (stack, auth
  model, API style). If the architecture does not say REST vs typed procedures, or which auth
  library, stop and settle it there rather than deciding in code.
- `apps/<app>/docs/database.md` and the migrations.
- The app's README for existing commands, and existing code to match its patterns.
- Current documentation for the framework and auth library actually in use. Check the installed
  version before writing against remembered APIs.

## Workflow

1. **Write the contract before code.** In `apps/<app>/docs/api.md` (or an OpenAPI file next to
   the code, linked from api.md), list every endpoint or procedure the PRD flows need. For each:
   method and path, who may call it (role plus ownership condition), request shape, success
   response, and every error code it can return. Walk each PRD user flow through the list; a
   flow step with no endpoint, or an endpoint no flow uses, is a contract bug. Once the frontend
   starts, the contract changes only by editing this file first.

2. **Build the config module first.** One module parses environment variables with a schema
   (Zod by default, Pydantic in Python) and exports a typed object. Nothing else reads the
   environment. Add each variable to `.env.example` in the same edit. Run the app with a
   required variable missing and confirm it refuses to start with a message naming the variable.

3. **Pick one vertical slice and finish it.** Choose the journey that carries the product
   (marketplace: seller creates a product and a buyer sees it; POS: cashier submits a sale;
   dashboard: one filtered metric query). Build schema access → service → handler → test →
   smoke test for that slice before starting a second. The first slice sets every pattern the
   rest will copy, so spend the care here.

4. **Keep the layers honest.** Decide where each line goes by asking who would need to change it:
   - Handler: parse and validate input, resolve the authenticated actor, call one service
     function, map the result to a response. No queries, no business conditions.
   - Service: rules, calculations, transactions, authorisation decisions. Takes plain typed
     arguments and an actor; knows nothing about HTTP. A rule that the PRD states belongs here.
   - Data access: one module per aggregate, returns domain rows. No rule beyond "how to fetch".
     A quick test: can the service be called from a test and from a background job without faking
     a request object? If not, HTTP has leaked into it.

5. **Authenticate, then authorise the record.** Authentication comes from the chosen library;
   do not write it. Authorisation is the part you write, and it is per record. Worked example,
   "a seller may only edit their own products" (`PATCH /products/:id`):
   - The seller identity comes from the session only. Never accept `seller_id` from the body or
     query, and strip it from the update schema so it cannot be reassigned.
   - Scope the query, not just the check: `UPDATE products SET ... WHERE id = :id AND
seller_id = :actorSellerId`. Zero rows affected means not found or not theirs.
   - Return 404 for a record that exists but belongs to someone else, so IDs cannot be probed.
     Use 403 when the role itself may not perform the action (a buyer calling a seller route).
   - Apply the same scope to list endpoints and to nested resources (`/orders/:id/items`).
   - Write the test with two sellers: seller B attempts A's product and gets 404, and A's row is
     unchanged afterwards. Every ownership rule in the contract gets this two-actor test.

6. **Make retried mutations idempotent.** Any mutation a client may resend after a timeout
   needs it: POS sale submission, checkout, payment callbacks. Method:
   - Client generates a UUID per attempt of the business action and sends it as
     `Idempotency-Key`; the same key is reused on retry.
   - Store the key with a unique constraint scoped to the actor (for example `store_id + key`),
     a hash of the request body, and the response. Insert it in the same transaction as the sale.
   - Same key and same body: return the stored response with the original status. Same key and
     different body: 409. A unique violation from a concurrent duplicate: read and return the
     stored result rather than surfacing an error.
   - Test by sending the identical request twice and asserting one sale row and one set of stock
     movements.

7. **Design lists deliberately.** Offset pagination is acceptable for admin tables where users
   jump to page numbers and rows stay in the low thousands. Use keyset pagination on
   `(sort_column, id)` for anything that grows without bound, is synced, or is exported. Always:
   a maximum page size enforced server-side, a whitelist of sortable and filterable fields, `id`
   as the final tiebreaker so pages are stable, and one response envelope used by every
   collection. Every filter you expose must map to an index; if it cannot, do not expose it.

8. **Map errors in one place.** Services throw typed domain errors (`InsufficientStock`,
   `NotFound`). A single mapper turns them into the error shape and status. Unknown errors
   become a generic 500 carrying the request ID. Validation errors from the schema library map
   to `fields`. No handler builds an error response by hand.

9. **Wrap third parties in adapters.** Define the small interface the app needs (`sendReceipt`,
   `createPayment`), implement it for the real provider, and implement a fake for tests and
   demos. A demo adapter must be labelled as simulated in the UI and README. Set a timeout on
   every outbound call.

10. **Log with a request ID.** Generate or accept an ID at the edge, attach it to every log line
    for that request, and return it in the error body and a response header. Log the actor ID
    and outcome of each mutation; never bodies containing credentials or personal data.

11. **Integration-test against a real database.** A disposable database, migrated from the real
    migrations, reset between tests. Cover per endpoint: the success case, each validation
    boundary, unauthenticated, wrong role, wrong owner, and each domain error in the contract.

12. **Smoke-test over real HTTP.** Start the built server and call it with an HTTP client. In
    Windows PowerShell use `curl.exe` (plain `curl` is an alias for a different command). Run
    the primary journey in order, then one request each for 401, 403/404 ownership, 422 and a
    repeated idempotent mutation. Compare each response to api.md field by field. Mismatches
    are fixed in code or in the contract, never left.

## Output

- Code under `apps/<app>/` in the three layers, plus tests.
- `apps/<app>/docs/api.md`, one block per endpoint:

```markdown
### PATCH /products/:id

Auth: seller, own products only
Request: { "name"?: string, "price_amount"?: integer, "stock"?: integer }
200: Product
Errors: 401 unauthenticated · 404 product_not_found · 422 validation_failed
Notes: other sellers' products return 404
```

- `.env.example` updated for every variable the config module reads.
- A short handoff note listing: slices built, tests run and their result, the smoke-test
  requests made and what each returned, anything in the contract not yet implemented.

## Quality criteria

- Every endpoint in api.md exists, and every route in the code is in api.md.
- No handler contains a query or a business rule; no service imports an HTTP type.
- Every ownership rule has a two-actor test that fails if the scope clause is removed.
- Sending a retried mutation twice produces one effect.
- Every collection endpoint enforces a maximum page size.
- Starting with a required variable missing fails immediately and names the variable.
- No error response contains a stack trace, SQL, or a path; each carries a request ID.
- The handoff note states which HTTP calls were actually made against the running server.

## Common mistakes

- Checking ownership in the UI or only on the read endpoint, leaving the update open.
- Returning the ORM row directly, leaking columns such as password hashes or cost price. Shape
  responses through an explicit output schema.
- Calling a third-party API inside a database transaction, holding locks during a slow call.
- Marking the work done on green tests alone; the test client often bypasses middleware that
  real requests pass through (auth, CORS, body limits).
