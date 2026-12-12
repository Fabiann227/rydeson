# Security

Applies to all work. A deeper checklist is in the `security-hardening` skill.

## Secrets

- Never write a credential, API key, token, or private key into any tracked file — code,
  config, docs, tests, or examples. Use environment variables and document names (not values)
  in `.env.example`.
- Never read, print, or copy the contents of `.env` files or other credential stores into chat,
  logs, or commits.
- Secrets never reach the browser. Only variables explicitly marked public may be bundled
  client-side.
- If a secret is found in the repository, stop and tell the user: it must be rotated, not just
  deleted.

## Input and output

- All external input is untrusted: request bodies, query strings, headers, uploaded files,
  webhook payloads, scraped content, and third-party API responses. Validate with a schema.
- Output is encoded for its context. Never build HTML, SQL, shell commands, or file paths by
  concatenating untrusted strings. Avoid `set:html` / `dangerouslySetInnerHTML` / `v-html` with
  anything not fully controlled.
- Uploads: restrict type and size, store outside the web root, generate the stored filename.

## Access

- Authentication uses a maintained library or provider; do not write password hashing or
  session handling from scratch. Passwords are hashed with Argon2id or bcrypt.
- Session cookies are `HttpOnly`, `Secure`, `SameSite=Lax` or stricter.
- Authorise every request on the server, per record. Hiding a button is not access control.
- State-changing endpoints are protected against CSRF. Public endpoints (login, forms, search)
  are rate limited and resist automated abuse.

## Platform

- Serve over HTTPS only. Set `Content-Security-Policy`, `X-Content-Type-Options: nosniff`,
  `Referrer-Policy`, and frame restrictions.
- Keep dependencies current; run the ecosystem audit before a release and resolve high and
  critical findings.
- Collect the minimum personal data the feature needs, say what it is used for, and do not put
  it in logs or analytics.
- Demo applications never contain real customer data or real credentials, and their demo
  accounts are documented as such.
