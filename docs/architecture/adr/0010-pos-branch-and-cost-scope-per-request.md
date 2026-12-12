# 0010. Branch and cost scope are resolved per request from the database, not from the session cookie

|            |                                                                                                                                                            |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Status     | Accepted                                                                                                                                                   |
| Date       | 2026-11-26                                                                                                                                                 |
| Scope      | `apps/pos`                                                                                                                                                 |
| Relates to | Extends [ADR 0005](0005-pos-stack.md)'s sealed-cookie session; the data half of the multi-branch model is [ADR 0008](0008-pos-branch-scoped-data-model.md) |

## Context

PRD revision 2 makes one access claim the centre of the product: _"A staff session can never reach
cost, margin, profit or another branch's data, by screen, by address, by API or by export. This is
the one claim the product makes about access control."_ (BR-5, and FR-41, NFR-12, NFR-13.) A
reviewer is expected to sign in as staff, try every owner address and endpoint, and find nothing.

The forces:

- Sessions are a sealed, stateless cookie (ADR 0005). Nothing is stored on the server, which is why
  visitors sharing a published account do not disturb each other and why sessions survive the hourly
  reset. A sealed cookie **cannot be revoked**.
- FR-40 requires that moving a staff member to another branch changes what they can read "from the
  next request", and that a deactivated account's existing session is refused at the next request.
  FR-38 requires that a deactivated branch accepts no new record.
- FR-41 requires a request for another branch's record to answer "not found", not "forbidden", so
  staff cannot learn that a record exists elsewhere, while an owner-only route answers "forbidden".
- The deployed build (0.1.0) carries `{ userId, role }` in the cookie and has exactly two accounts,
  one per role, with `UNIQUE (users.role)`. It has no branch anywhere, and `GET /api/v1/catalog`
  ships the whole product list to the browser — so adding a cost field to the product shape would
  put HPP on every staff device (PRD conflict 5).
- Revision 2 has about 30 pages and about 30 endpoints instead of 13 and 13. NFR-12 and NFR-13
  require the isolation and the cost checks to be automated "for every route in the application,
  not sampled".
- The decision is cheap now and expensive once the owner screens exist, which is why the PRD asks
  for it before any of F-11 to F-20 is built.

## Decision

1. **The session cookie keeps `{ userId, role, issuedAt, refreshedAt }` and gains nothing.** The
   branch is **not** sealed into it.
2. **Every request loads the actor from the database**: `loadActor(executor, session)` returns
   `{ userId, role, displayName, branchId, branchName }` from one primary-key read joined to
   `branches`. It throws `session_invalid` (HTTP `401`, pages redirect to sign-in with a reason)
   when the row is missing, when the account is inactive, when a staff member's branch is inactive,
   or when the role differs from the cookie's. The cookie's role is advisory and is used only by
   `proxy.ts`, which Next.js requires to share no module state — and therefore no database
   connection — with render code; it decides redirects and status codes for pages and can grant
   nothing, because the server re-reads the actor behind every page and endpoint.
3. **One scope type, resolved in one place.** `BranchScope = { kind: 'all' } | { kind: 'one'; branchId }`.
   `resolveReadScope(actor, requested)` returns the staff member's own branch whatever the request
   asked for and answers `404` when it asked for another; for the owner it returns the requested
   branch, several, or all. `resolveWriteBranch(actor, requested)` returns the staff member's own
   branch and answers `404` for another; for the owner the named branch is required, must exist and
   must be active.
4. **Rule S, which the tests enforce.** Every repository function that reads or writes a
   branch-owned table takes `scope: BranchScope` (reads) or `branchId: string` (writes) as the
   parameter after the executor and adds the `branch_id` predicate itself. No caller builds that
   predicate.
5. **No staff-reachable response shape has a cost field.** The checkout catalogue carries no HPP
   **for any role**, including the owner, because Kasir has no use for it. Cost, profit and margin
   exist only in owner-only query functions. Only `features/reports` and `features/catalog` may name
   `hpp_amount` or `cost_per_unit_amount`, enforced by a lint rule and a test. No `SELECT *` and no
   row spread into a response.
6. **Two whole-application test suites, written in the first slice**, before any owner screen
   exists. The route registry in `lib/route-policy.ts` already fails the build for a page or
   handler it does not list; it gains a fixture kind per route, and then:
   - _Access isolation (NFR-12)_: every page and endpoint is driven with a staff session of branch A
     against a record of branch B (expect `404`, and no branch-B data in the body) and with a staff
     session against every owner-only route (expect `403` or a redirect, and no owner data).
   - _Cost confidentiality (NFR-13)_: every staff-reachable page, endpoint, print output and export,
     in both languages, contains no entry of a `COST_TOKENS` constant (the cost property names and
     their catalogue label keys) and none of the seeded HPP values that are not also a selling price.

## Alternatives considered

| Option                                                                   | Why it was not chosen                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Seal the branch into the session cookie                                  | One read cheaper per request, but the cookie cannot be revoked: a staff member moved to another branch would keep reading the old branch until the seal expired (up to four hours), and a deactivated account would keep working. That is a direct failure of FR-40 and of BR-5, traded for a primary-key read on a local synchronous database. |
| Seal the branch and add a server-side revocation list                    | It reintroduces server-side session state, which is the thing ADR 0005 chose against, and the list would have to survive the hourly reset while the sessions it revokes do. A per-request read is simpler and always correct.                                                                                                                   |
| Adopt a full authentication framework with database sessions             | ADR 0005 rejected it for this product: on shared public accounts its account-management endpoints each let one visitor lock out or deface every other. Nothing about branches changes that reasoning, and revision 2 adds owner-driven account management of its own, with no self-service path.                                                |
| Decide the branch in the proxy (middleware) for pages                    | Next.js 16 requires the proxy to share no modules or globals with render code, so it must not open the database connection. Keeping it to cookie-only decisions is what makes it safe; the authority stays in server code.                                                                                                                      |
| Answer `403` for another branch's record                                 | It tells a staff session that the record exists. FR-41 asks for `404`.                                                                                                                                                                                                                                                                          |
| One product shape with `hppAmount` omitted at serialisation time by role | The field would exist on the type, so a new screen, a log line, an error message or a `JSON.stringify` of the row would leak it, and the only thing standing between HPP and a staff device would be a conditional. Separate shapes make a leak a type error.                                                                                   |
| Rely on review and sampled tests for isolation and cost                  | Thirty pages and thirty endpoints, two languages, and one claim the product makes about itself. NFR-12 and NFR-13 ask for complete automation, and a route registry already exists to drive it.                                                                                                                                                 |
| A generic row-level-security layer in the data access code               | Machinery with no requirement behind it. One scope parameter and three tests give the same guarantee and can be read in an afternoon.                                                                                                                                                                                                           |

## Consequences

- One extra indexed read per request. On a synchronous local SQLite file this is the same order as
  unsealing the cookie; the measured sale p95 in revision 1 was 41 ms against a 500 ms budget, so
  the margin is wide. If it ever matters, the actor is cached per request (never across requests).
- A deactivated account or branch takes effect at the next request, and a staff member moved
  between branches sees the new branch immediately — both observable behaviours the PRD asks for.
- Cost confidentiality becomes a property of the types and of two tests rather than of care. Adding
  a cost figure to a staff screen requires changing a type that owner code does not share, and the
  test fails on the property name and on the value.
- Every route must be registered before it can ship, which also keeps the permission matrix and the
  isolation tests complete. A developer who adds a route and forgets the registry gets a failing
  test, not a quiet hole.
- The two whole-application suites are new work in the first slice, before the screens they protect
  exist. That ordering is deliberate: retrofitting them after 29 owner pages exist is the expensive
  version of the same work.
- What becomes harder: a staff account that belongs to more than one branch, which would turn
  `branchId` into a set and `resolveWriteBranch` into a choice the request has to make. The PRD
  settles one branch per account; this ADR would need superseding to change it.
- Revisit when: a third role appears, a staff account must cover several branches, or real accounts
  replace the published demo ones — at which point ADR 0005's session choice is revisited with it.
