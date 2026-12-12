---
paths:
  - 'apps/**/src/pages/api/**'
  - 'apps/**/app/api/**'
  - 'apps/**/src/server/**'
  - 'apps/**/server/**'
  - 'apps/**/src/routes/**'
  - 'apps/**/src/services/**'
  - 'apps/**/src/lib/server/**'
  - 'apps/**/*.py'
---

# Backend conventions

## Layers

- Transport (route handler) → application service → data access. Handlers parse input, call a
  service, and shape the response. Business rules live in services and are testable without HTTP.
- Data access goes through one module per aggregate. No queries scattered through handlers.
- Third-party services sit behind an adapter with a small interface, so they can be faked in
  tests and replaced later.

## API design

- Design the contract before the implementation and document it (OpenAPI for REST, or typed
  procedures). The contract lives next to the code and in the app's `docs/api.md`.
- REST resources are plural nouns; verbs come from HTTP methods. Use correct status codes:
  400 malformed, 401 unauthenticated, 403 forbidden, 404 not found, 409 conflict,
  422 validation failure, 429 rate limited, 5xx server fault.
- One error shape everywhere: `{ "error": { "code": "snake_case_code", "message": "human text",
"fields": { "name": "reason" } } }`. `fields` only for validation failures.
- Collections are paginated from the first version. Filtering and sorting use query parameters.
- Timestamps are ISO 8601 in UTC. Money is an integer in the minor unit plus a currency code;
  never a float.
- Mutations that can be retried are idempotent or accept an idempotency key.

## Input, auth, errors

- Validate every request body, query and path parameter with a schema at the handler boundary.
- Authenticate first, then authorise per resource — check that this user may act on this
  record, not just that they are logged in. Deny by default.
- A record that belongs to someone else is answered with 404, so identifiers cannot be probed.
  403 is for an action the user's role may never perform.
- Never return stack traces, SQL, or internal identifiers that reveal structure. Log them
  server-side with a request ID and return that ID to the client.
- Log structured JSON. Never log secrets, tokens, passwords, or full personal data.

## Configuration and jobs

- Read environment variables once, through a validated config module that fails fast at
  startup when something required is missing. Document each one in `.env.example`.
- Outbound calls have timeouts. Retries use backoff and a limit. Long work runs in a job, not a
  request.
- Scheduled and background jobs are idempotent and record their runs (start, end, outcome).
