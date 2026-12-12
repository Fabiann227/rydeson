# Deployment

## Status

| Application               | URL                                 | Server         | Since      | Live version       |
| ------------------------- | ----------------------------------- | -------------- | ---------- | ------------------ |
| Company website (preview) | https://rydeson.76-13-22-7.sslip.io | Preview server | 2026-11-25 | 0.4.1 (2026-12-11) |
| Takar POS (public demo)   | https://pos.76-13-22-7.sslip.io     | Preview server | 2026-11-26 | 0.3.0 (2026-12-11) |

**Preview server.** `76.13.22.7` — Ubuntu 24.04, 2 vCPU, 8 GB RAM (about 4 GB free at the
time of the first deployment), no swap, Docker, and a system Caddy that terminates HTTPS for
`*.76-13-22-7.sslip.io` hosts with automatic Let's Encrypt certificates. The server is shared
with other projects: add a site block to `/etc/caddy/Caddyfile`, never rewrite the file, and
always `caddy validate` before `systemctl reload caddy`. Applications run as Docker containers
bound to `127.0.0.1` on their own port.

| Port (localhost) | Used by                                                   |
| ---------------- | --------------------------------------------------------- |
| 4321             | `rydeson-website`                                         |
| 4400             | `rydeson-pos` (Takar POS) — `apps/pos/docs/deployment.md` |
| 4401–4409        | Reserved for further RYDESON portfolio demos              |

A second server (`76.13.21.186`) was assessed and **not used**: its ports 80 and 443 belong to
another application's proxy, and it has 1 vCPU with about 2 GB free.

SSH keys and credentials are not stored in this repository.

`rydeson.com` and `rydeson.co` are named as the company's domains; their DNS and registrar
access have not been provided, so the real domain is not live yet.

Deployment is always an explicit, authorised action. The procedure is in the
`deployment-workflow` skill. A deployment is reported as successful only after the deployed URL
was opened and the primary journey checked.

## Principles

- Every application deploys on its own. One image or one static bundle per app.
- Configuration comes from the host's environment. Each app's `.env.example` lists the
  variables. Secrets are never committed.
- Production builds are made and tested locally before deploying.
- Database migrations run as a separate, explicit step, ordered relative to the code release.
- A rollback path is decided before deploying.
- Each deployment is recorded in the app's `docs/deployment.md`: URL, date, version, how it was
  verified.

## Company website (`apps/website`)

The site is static HTML plus one Node endpoint (`/api/inquiry/`).

### Option A — container on a VPS or container host

```sh
# from the repository root
docker build -f apps/website/Dockerfile -t rydeson-website .
docker run -d --name rydeson-website -p 4321:4321 \
  -e INQUIRY_WEBHOOK_URL=... \
  rydeson-website
```

Put a reverse proxy (Caddy, Nginx, or the host's) in front for HTTPS and the domain. Suits any
VPS and container platforms such as Fly.io, Railway, Render, or Cloud Run.

### Option B — Node process without a container

```sh
npm ci
npm run build
HOST=0.0.0.0 PORT=4321 node apps/website/dist/server/entry.mjs
```

Requires Node.js 22.23.4 or newer on the server. Run it under a process manager (systemd, PM2).

### Option C — a platform adapter

Replace `@astrojs/node` in `apps/website/astro.config.mjs` with the Vercel, Netlify or
Cloudflare adapter. Pages stay static; the endpoint becomes a serverless function. The
in-memory rate limiter then needs a shared store or the platform's own rate limiting.

### Before going live on rydeson.com

The preview is deployed (record: `apps/website/docs/deployment.md`). Still open:

- [ ] Set one inquiry delivery option (`INQUIRY_WEBHOOK_URL`, or the three Resend variables)
      and send a real test inquiry.
- [ ] Point `rydeson.com` at the host; redirect `rydeson.co` and `www` to it.
- [ ] Confirm HTTPS, and set security headers at the proxy (`Content-Security-Policy`,
      `X-Content-Type-Options`, `Referrer-Policy`, `Strict-Transport-Security`).
- [ ] Ensure the proxy passes the client address (`X-Forwarded-For`), which the rate limiter uses.
- [ ] Fill in real contact details in `apps/website/src/config/site.ts`.
- [ ] Have the owner review the About page copy (vision, mission, principles).
- [ ] Check every page in both languages on the live URL, on a phone and a desktop.
- [ ] Add a privacy notice page if analytics or any tracking is introduced.
- [ ] Update the `rydeson-website` catalog entry: `status`, `demoUrl`, `demoVerifiedOn`.

## Portfolio applications

Each application's architecture document names its deployment target, and its
`docs/deployment.md` holds the instructions and the deployment record. Demo deployments also need:

- a labelled demo mode and demo accounts that cannot damage anything shared;
- a way to reset demo data (scheduled or manual);
- no real customer data and no real credentials.

A subdomain per demo (for example `pos.rydeson.com`) keeps demos independent of the main site.
This is a suggestion; no subdomains exist yet.
