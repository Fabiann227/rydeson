# Deployment

## Status

| Application             | URL                                              | Server   | Since      | Live version                  |
| ----------------------- | ------------------------------------------------ | -------- | ---------- | ----------------------------- |
| Company website         | https://rydeson.tech (`www.rydeson.tech` → apex) | server-b | 2026-12-24 | 0.4.1, rebuilt for the domain |
| Takar POS (public demo) | https://pos.rydeson.tech                         | server-b | 2026-12-24 | 0.3.0, rebuilt on server-b    |

The website still marks every page `noindex`: it is a preview until `productionHost` in
`apps/website/src/config/site.ts` reads `rydeson.tech` and the site is rebuilt.

The former preview addresses, `https://rydeson.76-13-22-7.sslip.io` and
`https://pos.76-13-22-7.sslip.io`, answer with a permanent redirect (308) to the new ones, path
and query kept. Their server is retired; see [server-c](#server-c-retired-preview-server).

Deployment is always an explicit, authorised action. The procedure is in the
`deployment-workflow` skill. A deployment is reported as successful only after the deployed URL
was opened and the primary journey checked. Per-app records:
[website](../../apps/website/docs/deployment.md), [Takar POS](../../apps/pos/docs/deployment.md).

SSH keys, the registrar login and the Cloudflare account are not stored in this repository.

## Domain: rydeson.tech

Registered at Hostinger. DNS is on Cloudflare: zone `rydeson.tech`, Free plan.

- **SSL/TLS mode Full (strict).** Cloudflare connects to the origin over HTTPS and requires a
  valid certificate there. Caddy on server-b obtains it from Let's Encrypt over the HTTP-01
  challenge, which passes through the proxy.
- **"Always Use HTTPS" is off** on purpose. Plain HTTP reaches Caddy, which answers 308 to HTTPS
  and serves the HTTP-01 challenges.
- All records are proxied `A` records to server-b, `82.29.59.45`:

| Name               | Serves                                                      | Added      |
| ------------------ | ----------------------------------------------------------- | ---------- |
| `rydeson.tech`     | Company website                                             | 2026-12-24 |
| `www.rydeson.tech` | 308 redirect to `https://rydeson.tech`, path and query kept | 2026-12-24 |
| `pos.rydeson.tech` | Takar POS demo                                              | 2026-12-24 |
| `sea.rydeson.tech` | Rydesea, maintained outside this repository. Leave alone.   | before     |

Because every request passes through Cloudflare, the origin sees a Cloudflare address as the
peer. The POS site block trusts Cloudflare's published ranges, so the visitor's address reaches
the application as the second `X-Forwarded-For` entry from the right (`TRUSTED_PROXY_HOPS=2`).
The website block does not, because the website does not use the forwarded address yet (known
gap in its record). When Cloudflare changes its ranges (https://www.cloudflare.com/ips/), update
the POS block.

Cloudflare's **Email Address Obfuscation** is on for the zone (its default). It rewrites e-mail
addresses in HTML and injects a decoder script, which broke the POS sign-in page (the app's CSP
blocks the script). The POS block opts out by appending `no-transform` to `Cache-Control`, which
Cloudflare honours. The website shows no e-mail address today; if one is added, give its block
the same line, or switch the feature off for the zone (that also affects `sea`).

`rydeson.com` and `rydeson.co`, named in earlier documents, are not used by these deployments.

A new demo gets its own subdomain: a proxied `A` record to `82.29.59.45`, a site block on
server-b, and a port from the reserved range below.

## server-b (production host)

`82.29.59.45`, SSH alias `server-b`. A Hostinger VPS: Ubuntu 26.04, x86_64, 1 vCPU, 3.8 GB RAM
plus 2 GB swap, 48 GB disk (32 GB free on 2026-12-24). Docker 29 with Compose v5 and Buildx.
A system Caddy 2.6 terminates HTTPS for every site on the host.

The server is **shared**. Rules:

- Never touch the `br_cars_api` container (another project, public port 8000). Never restart
  Docker or its daemon.
- Never change `/var/www/sea` or `/var/www/maptiles` (Rydesea).
- In `/etc/caddy/Caddyfile`, change only the section between `# BEGIN RYDESON` and
  `# END RYDESON`, and only by editing
  [`deploy/server-b/Caddyfile.rydeson`](../../deploy/server-b/Caddyfile.rydeson), committing, and
  running `deploy/server-b/caddy.sh diff`, then `deploy/server-b/caddy.sh apply`. The script
  backs the file up, leaves every other line byte for byte, runs `caddy validate`, then reloads.
  Never edit the `sea.rydeson.tech` block. The file as it was before RYDESON was added is
  `/etc/caddy/Caddyfile.bak-before-rydeson-tech`.

| Port (localhost) | Used by                                       |
| ---------------- | --------------------------------------------- |
| 4321             | `rydeson-website`                             |
| 4400             | `rydeson-pos` (Takar POS)                     |
| 4401–4409        | Reserved for further RYDESON portfolio demos  |
| 8000 (public)    | `br_cars_api`: another project, not RYDESON's |

| On the server                        | What it is                                                                                |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `/opt/rydeson/website.env`           | Website runtime settings, mode 600, root only. Holds no setting yet (no inquiry delivery) |
| `/opt/rydeson/pos.env`               | Takar POS `SESSION_SECRET`, mode 600, generated on server-b on 2026-12-24, never printed  |
| `/opt/rydeson/pos.compose.yaml`      | Copy of `apps/pos/compose.yaml`, written by every POS release                             |
| `/opt/rydeson/src/{website,pos}`     | Source of the last build of each app                                                      |
| `/opt/rydeson/build-<app>-<ver>.log` | Build logs                                                                                |

**Memory.** The RYDESON containers have hard limits and cannot swap: website 384 MB, Takar POS
640 MB. `br_cars_api` is capped at 512 MB by its own configuration. Images are built on the server in the BuildKit container
`buildx_buildkit_rydeson-capped0`, capped at 2 GB, given a low CPU weight, and stopped after each
build. Measured on 2026-12-24: the website image built in 4 min 36 s and the Takar POS image in
4 min 51 s, upload included. Server memory in use peaked at 1.3 GB and 1.8 GB of 3.9 GB (builder
about 0.65 GB and 1.1 GB) and swap was never touched. Idle afterwards: website 31 MB, Takar POS
115 MB, 3.0 GB available. Images and build cache took about 4 GB of disk (28 GB free after).

## Releasing on server-b

Run from a checkout of the commit to release (normally `main` after merging), on a machine with
the `server-b` SSH alias. First run the app's local checks (step 1 of its record), then:

```sh
deploy/server-b/website.sh release <version>   # https://rydeson.tech
deploy/server-b/pos.sh release <version>       # https://pos.rydeson.tech; resets the demo data
```

A release:

1. stops if any file the image ships has uncommitted changes (the image is built from `HEAD`),
   or if the image tag already exists on the server;
2. sends `git archive HEAD` of those files to `/opt/rydeson/src/<app>`, emptied first so that a
   file a release removed cannot linger and still build;
3. builds the image on server-b in the capped builder, labelled with the commit. The website is
   built with `SITE_URL=https://rydeson.tech`;
4. replaces the container: the website with `docker run` and its limits, Takar POS with Compose;
5. waits for Docker's health check, then requests the public URL. On a failure it prints the
   rollback command.

Then run the app's smoke test from its record, and add a row to its deployment log. A release
is not live until that smoke test has passed.

The Caddy site blocks are released the same way, from the committed copy:
`deploy/server-b/caddy.sh diff`, then `deploy/server-b/caddy.sh apply`.

Other commands: `build <version>` builds without touching the live app; `run <version>` starts an
image already on the server; `status` shows the container and the images kept.
`SSH_HOST=<alias>` targets another host; `PUBLIC_CHECK=0` skips the public URL checks;
`CURL_OPTIONS='--doh-url https://1.1.1.1/dns-query'` makes those checks resolve through
Cloudflare when the local resolver has not caught up with a new record. That happened on
2026-12-24: the development machine's system resolver returned no IPv4 address for the new names
for at least half an hour after the records were added, while public resolvers answered.

**Rollback:** `deploy/server-b/<app>.sh run <previous version>`, under a minute. Old images
stay on the server. Remove old ones by hand when disk runs short (`docker image rm
rydeson-website:<version>`), always keeping the live version and the one before it.

The upload from a development machine can be slow (36 KB/s was measured on 2026-12-24). That is
why releases send source, a few megabytes, and build on the server, instead of moving images of
450 to 800 MB.

## server-c (retired preview server)

`76.13.22.7`, SSH alias `server-c`: Ubuntu 24.04, 2 vCPU, 8 GB RAM, no swap, Docker, a system
Caddy. It served the website from 2026-11-25 and Takar POS from 2026-11-26, at `sslip.io`
addresses because there was no domain, until 2026-12-24. It is shared with other projects
(`waha` and other site blocks): never touch those.

State since 2026-12-24:

- The two RYDESON site blocks in `/etc/caddy/Caddyfile` are 308 redirects:
  `rydeson.76-13-22-7.sslip.io` to `https://rydeson.tech{uri}` and `pos.76-13-22-7.sslip.io` to
  `https://pos.rydeson.tech{uri}`. The file before that change is
  `/etc/caddy/Caddyfile.bak-before-rydeson-tech-redirect`; it holds the original blocks.
- Containers `rydeson-website` (`rydeson-website:0.4.1`) and `rydeson-pos` (`rydeson-pos:0.3.0`)
  are stopped with restart policy `no`. Their images, the volume `rydeson-pos_pos-data`,
  `/opt/rydeson` (source and `pos.env`) and the `rydeson-capped` builder are kept for rollback.

**Rollback to server-c** (only if server-b cannot serve; about five minutes, and it brings back
the `sslip.io` addresses, not the domain):

1. On server-c, back up `/etc/caddy/Caddyfile`, then put back the two original blocks from
   `/etc/caddy/Caddyfile.bak-before-rydeson-tech-redirect` in place of the redirect blocks. Do not
   restore the whole backup: other projects may have changed their blocks since.
   `caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`, then `systemctl reload caddy`.
2. `docker update --restart unless-stopped rydeson-website rydeson-pos && docker start rydeson-website rydeson-pos`
3. Check `https://rydeson.76-13-22-7.sslip.io/` and `https://pos.76-13-22-7.sslip.io/api/v1/health`.

The domain itself can only move by pointing the three Cloudflare records elsewhere and serving
`rydeson.tech` from that host.

A second server (`76.13.21.186`) was assessed earlier and **not used**: its ports 80 and 443
belong to another application's proxy, and it has 1 vCPU with about 2 GB free.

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

### Before the website is indexed on rydeson.tech

The domain, HTTPS, the `www` redirect and the proxy headers are live (record:
`apps/website/docs/deployment.md`). Still open:

- [ ] Set `productionHost` to `rydeson.tech` in `apps/website/src/config/site.ts` and release.
      Until then every page carries `noindex`.
- [ ] Set one inquiry delivery option (`INQUIRY_WEBHOOK_URL`, or the three Resend variables) in
      `/opt/rydeson/website.env` on server-b, rerun `deploy/server-b/website.sh run <version>`,
      and send one real test inquiry agreed with the owner.
- [ ] Add a `Content-Security-Policy` (the other security headers are set by Caddy).
- [ ] Make the inquiry rate limiter key on the visitor. The website sees only the proxy's
      address: Astro reads `X-Forwarded-For` only when `security.allowedDomains` matches the
      host, and then takes its first entry, which a visitor can forge through Cloudflare. Needs
      an application change.
- [ ] Fill in real contact details in `apps/website/src/config/site.ts`.
- [ ] Have the owner review the About page copy (vision, mission, principles).
- [ ] Check every page in both languages on the live URL, on a phone and a desktop.
- [ ] Add a privacy notice page if analytics or any tracking is introduced.
- [ ] Update the catalog entries' `demoUrl` (`rydeson-website`, `point-of-sale`) to the new
      addresses; the old ones redirect meanwhile.

## Portfolio applications

Each application's architecture document names its deployment target, and its
`docs/deployment.md` holds the instructions and the deployment record. Demo deployments also need:

- a labelled demo mode and demo accounts that cannot damage anything shared;
- a way to reset demo data (scheduled or manual);
- no real customer data and no real credentials.

Each demo runs on its own subdomain of `rydeson.tech` (Takar POS: `pos.rydeson.tech`), which keeps
demos independent of the main site. How to add one is under
[Domain: rydeson.tech](#domain-rydesontech).
