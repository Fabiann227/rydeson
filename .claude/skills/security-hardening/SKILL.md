---
name: security-hardening
description: 'Runs a security review and hardening pass on a RYDESON app before release - attack surface map, OWASP Top 10 checks, cross-user and cross-role access attempts, headers, secrets scan, dependency audit and demo-specific risks, with findings fixed and re-tested. Use when asked to "harden", "security check before release", "check for IDOR", "is this safe to deploy", or in phase 6.'
---

# Security hardening

## Purpose

Find the ways this application can be misused by actually trying them, fix what is found,
re-test, and record the evidence. Baseline rules every change must follow are in
`.claude/rules/security.md`; this skill is the release-time procedure that checks they hold.

## When to use

- Before first deployment of any app, before a release that changes auth, roles, uploads,
  payments or public forms, and when the user asks for a security pass.
- This covers the whole running app. For a quick review of a diff, the built-in
  `/security-review` command is the lighter tool; neither replaces the other.
- Not for functional testing: use `testing-strategy`.
- Only test apps in this repository, locally or on a deployment RYDESON controls.

## Inputs

- `docs/products/<app>/02-prd.md` (roles), `03-architecture.md` (auth model, integrations),
  `apps/<app>/docs/api.md`, `.env.example`.
- The app running as a production build with seed data, and credentials for at least two users
  per role and two tenants or sellers. Create them if the seed lacks them.

## Workflow

1. **Map the attack surface.** Write four lists before testing anything.
   - Entry points: every route, API endpoint, server action, webhook, upload, and scheduled
     job input. Derive from the route files, not from the docs; undocumented routes matter most.
   - Roles: anonymous, each authenticated role, demo accounts, and what each should reach.
   - Data: what is stored, which of it is personal or financial, and who owns each record.
   - Secrets and third parties: each credential, where it is read, and what it can do.
     From roles × entry points build the access matrix: allowed, denied, or own records only.

2. **Test authorisation by attempting it.** This is where real applications fail most. For
   every "own records only" and "denied" cell, make the request as the wrong actor.

   ```text
   # As seller B, with B's session cookie, against seller A's product:
   GET    /api/products/<A-product-id>          expect 404
   PATCH  /api/products/<A-product-id>  {...}   expect 404, row unchanged
   DELETE /api/products/<A-product-id>          expect 404, row still exists
   GET    /api/orders?seller_id=<A-id>          expect only B's orders
   # As cashier, against an admin-only endpoint:
   POST   /api/users  {...}                     expect 403
   # As anonymous:
   GET    /api/orders                           expect 401
   ```

   Also try: changing an owner or role field in a request body (mass assignment), sequential
   or guessable IDs, nested routes, export and report endpoints, file download URLs, and the
   same action through any second path (bulk endpoint, server action, GraphQL field). Check
   the database after each write attempt; a 4xx response with a changed row is still a finding.

3. **Check authentication and sessions.** Login error does not reveal whether the account
   exists. Rate limit on login and password reset. Session cookie flags as the baseline
   requires; session invalidated on logout and password change; reset tokens single-use and
   expiring. Protected pages are enforced on the server: request them directly without a
   session rather than trusting a client redirect.

4. **Walk the OWASP Top 10 as concrete checks.** Open the current list at owasp.org to confirm
   categories, then for each record what was tested and the result. As a working set:
   broken access control (step 2); cryptographic failures (HTTPS only, no secrets or tokens in
   URLs, password hashing from the auth library); injection (step 5); insecure design (can a
   business rule be skipped by calling steps out of order, such as confirming an unpaid
   order?); misconfiguration (debug mode, default credentials, directory listing, verbose
   errors, open CORS); vulnerable components (step 9); authentication failures (step 3);
   integrity failures (unsigned webhooks, unpinned third-party scripts); logging gaps (are
   failed logins and denied requests logged, without secrets?); server-side request forgery
   (any feature that fetches a user-supplied URL must restrict scheme and host).

5. **Probe input handling.** In every field, query parameter and header the server reads:
   `' OR 1=1--`, `<script>alert(1)</script>`, `"><img src=x onerror=alert(1)>`, `../../etc/passwd`,
   a 1 MB string, wrong types, extra unknown fields. Expect a validation error in the standard
   shape, never a 500. Search the code for string-built SQL, shell calls, and file paths built
   from input.

6. **Check XSS and unsafe HTML.** Store the script payloads through every input that is later
   displayed (product names, notes, profile fields, CSV imports) and view them as another user
   and as an admin. Search for `dangerouslySetInnerHTML`, `set:html`, `v-html`, and
   `innerHTML`; each use needs a controlled or sanitised source. Check values placed in
   `href` for `javascript:` URLs.

7. **Check CSRF, uploads and rate limits.** CSRF: send a state-changing request without the
   token or with a foreign `Origin` header; it must fail, and no GET changes state. Uploads:
   try an oversized file, a wrong type with a renamed extension, an SVG or HTML file
   containing script, and a filename with path segments; stored names are generated and files
   are never served as inline HTML from the app origin. Rate limits: script 30 rapid requests
   at login, contact forms, search and any endpoint that sends email or calls a paid API;
   expect 429.

8. **Check headers and transport.** Fetch the response headers (`curl.exe -I <url>` on
   Windows) and confirm the baseline set. Read the CSP rather than noting it exists:
   `unsafe-inline` for scripts or a wildcard source defeats it. HTTP redirects to HTTPS on the
   deployed host. Cookies carry their flags in the real response.

9. **Scan for secrets and audit dependencies.**
   - Working tree: search for key patterns (`sk_`, `AKIA`, `-----BEGIN`, `password=`,
     `secret`, `token`) and for tracked `.env` files. Do not print values found.
   - History: `git log --all --diff-filter=A --name-only -- "*.env*"` and
     `git log -p --all -S "<pattern>"`. A secret in history means rotation; tell the user.
   - Client bundle: search the built output for server variable names and values.
   - Dependencies: `npm audit --omit=dev` (Node), `pip-audit` (Python), or the ecosystem's
     equivalent. Resolve high and critical; for the rest record why it is not reachable.

10. **Check leakage and privacy.** Trigger errors (bad ID, malformed JSON, forced failure) and
    read the response for stack traces, SQL, paths, versions. Read the logs produced during
    testing for passwords, tokens and personal data. List each personal field collected and
    the feature that needs it; remove those without one. Check API responses for fields the
    UI does not show (password hashes, other users' emails, cost prices).

11. **Check demo-specific risks.** Public demo accounts cannot change their own password or
    email, create admin users, send real email or messages, upload files that persist publicly,
    or reach any real integration. Visitor-entered content is not shown to other visitors
    unmoderated, or the data resets on a schedule; the reset job exists and was run. The demo
    database holds only seed data. Demo credentials grant nothing on any other system.

12. **Fix, re-test, then report.** Fix each finding at its cause (the missing scope clause,
    not the one endpoint). Repeat the exact request that demonstrated it and record the new
    result. Add a regression test for every access-control finding. Only then write the report.

## Severity rubric

| Severity | Meaning                                                                                                      | Examples                                                |
| -------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------- |
| Critical | Unauthenticated or any-user access to others' data or admin functions; secret exposed; remote code execution | IDOR on orders; SQL injection; live key in repo         |
| High     | Authenticated user exceeds their role; stored XSS; auth bypass under conditions                              | Cashier reaches admin endpoint; no rate limit on login  |
| Medium   | Needs unlikely conditions or has limited impact                                                              | Missing CSP; reflected XSS behind login; verbose errors |
| Low      | Hardening gap with no direct exploit                                                                         | Missing `Referrer-Policy`; version disclosure           |

Critical and high block release. Medium is fixed or accepted by the user. Low is fixed or listed.

## Output

The `## Security` section of `docs/products/<app>/06-qa-report.md` (create the file from the
template in the `testing-strategy` skill if absent):

```markdown
## Security

Scope and build tested: · Date: · Accounts used: (roles only, no passwords)
Attack surface: N entry points, roles, personal data held, third parties
Access matrix: | Entry point | Anonymous | <role> | <role> | Tested |
Checks performed: | Area | What was tried | Result |
Findings:

### S-01 <title> — <severity> — fixed | open | accepted

Where: endpoint or file
Evidence: the request made and the response observed (secrets redacted)
Impact: what an attacker gains
Fix: what was changed
Re-test: the same request and its result after the fix
Dependency audit: command, date, counts by severity, unresolved items and reason
Not tested: what and why
```

## Quality criteria

- The entry-point list was derived from code and every "own records only" cell was attempted
  with a second account.
- Each finding has a reproducible request as evidence, a severity from the rubric, and a
  re-test result.
- No critical or high finding is open; each accepted medium names who accepted it.
- The secrets scan covered working tree, git history and the client bundle.
- The audit command and its date are recorded.
- The report lists what was not tested; it does not claim the app is "secure".
- No secret value, password or personal data appears in the report.
