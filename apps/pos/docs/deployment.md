# Takar POS deployment

General principles and the server description: [docs/deployment/README.md](../../../docs/deployment/README.md).
Design of this deployment: [03-architecture.md, section 13](../../../docs/products/pos/03-architecture.md).

## Current deployment

|                  |                                                                                                                                                                 |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL              | https://pos.76-13-22-7.sslip.io (public demo; `noindex`)                                                                                                        |
| Server           | RYDESON preview server — see `docs/deployment/README.md`                                                                                                        |
| Runtime          | Docker Compose project `rydeson-pos`, one container `rydeson-pos`, image `rydeson-pos:0.3.0`, bound to `127.0.0.1:4400`                                         |
| Limits           | 640 MB memory (no swap), 1 CPU, 256 processes; read-only root filesystem; all capabilities dropped; runs as user `node`                                         |
| Data             | SQLite file on the named volume `rydeson-pos_pos-data`. Rebuilt from the seed at every start and every hour, so there is nothing to back up or migrate          |
| TLS and proxy    | The server's existing Caddy. Site block for the host in `/etc/caddy/Caddyfile` (below); certificate from Let's Encrypt                                          |
| Secret           | `SESSION_SECRET` in `/opt/rydeson/pos.env` on the server only (mode 600), generated on the server. It is not in this repository and was never printed or copied |
| Source on server | `/opt/rydeson` (copied from this repository; build log in `/opt/rydeson/build-pos.log`)                                                                         |

## Deploy or update

Run from the repository root on the development machine. `$SSH` is the SSH command for the
server (key and address are not stored in this repository). A release resets the demo data.

```sh
# 1. Check locally first
npm run check --workspace @rydeson/pos && npm run test --workspace @rydeson/pos \
  && npm run build --workspace @rydeson/pos && npm run test:e2e --workspace @rydeson/pos

# 2. Copy the source. Clear the copied directories FIRST: tar overwrites files but never
#    deletes ones a release removed, and a stale file still builds. Revision 2 renamed every
#    route group, and the leftovers from 0.1.0 failed the build with "two parallel pages
#    that resolve to the same path". The secret is at /opt/rydeson/pos.env, outside both.
$SSH 'rm -rf /opt/rydeson/apps/pos /opt/rydeson/packages/design-tokens'
tar -czf - --exclude=node_modules --exclude=.next --exclude=.data --exclude=test-results \
  --exclude=playwright-report --exclude=.env --exclude='*.db' \
  package.json package-lock.json .dockerignore apps/pos apps/website/package.json packages/design-tokens \
  | $SSH 'mkdir -p /opt/rydeson && tar -xzf - -C /opt/rydeson'

# 3. Build the image on the server, in a builder capped at 2 GB so other projects are safe
$SSH 'docker buildx inspect rydeson-capped >/dev/null 2>&1 || docker buildx create \
  --name rydeson-capped --driver docker-container --driver-opt memory=2g,memory-swap=2g'
$SSH 'cd /opt/rydeson && nice -n 10 docker buildx build --builder rydeson-capped --load \
  -f apps/pos/Dockerfile -t rydeson-pos:<version> . > build-pos.log 2>&1'

# 4. First deployment only: create the secret on the server
$SSH '[ -f /opt/rydeson/pos.env ] || ( umask 077; \
  printf "SESSION_SECRET=%s\n" "$(openssl rand -hex 32)" > /opt/rydeson/pos.env )'

# 5. Start or replace the container
$SSH 'cd /opt/rydeson && POS_VERSION=<version> docker compose -f apps/pos/compose.yaml up -d'

# 6. Verify (see "Verification" below)
```

The builder container (`buildx_buildkit_rydeson-capped0`) can be stopped after a build with
`docker stop`; the next build starts it again.

## Caddy site block

Appended to `/etc/caddy/Caddyfile`; never rewrite that file. Back it up, run
`caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile`, then `systemctl reload caddy`.

```
pos.76-13-22-7.sslip.io {
	encode zstd gzip
	request_body {
		max_size 64KB
	}
	reverse_proxy 127.0.0.1:4400
}
```

Two application controls rely on this block: the body limit is the outer guard against large
uploads, and `TRUSTED_PROXY_HOPS=1` assumes exactly this one proxy in front. Security headers
are set by the application, not by Caddy.

## Verification

Before anything else, if you built locally to check the release: **delete `apps/pos/.next` and
build again.** `next build` into a directory left by an earlier or concurrent build can produce a
standalone output that answers 500 on `/masuk` — nobody can sign in — with no build error and no
stack trace (found during the revision 2 security review). The image build is not affected: the
tarball sent to the server excludes `.next` and the container builds from a clean tree.

A deployment counts as done only after these pass on the live URL:

1. `GET /api/v1/health` answers `{"status":"ok", …}` with the last reset `succeeded`.
2. `http://` redirects to `https://`; the certificate is valid.
3. `/masuk` carries `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options`.
4. In a browser: sign in as cashier with the button on the sign-in page, add three products,
   pay in cash, see the receipt; switch to owner and find the sale under Penjualan.
5. `docker inspect -f '{{.State.Health.Status}}' rydeson-pos` says `healthy`; the log has no
   line with `"level":"error"`.

## Rollback

Previous images stay on the server. Run step 5 with the previous tag. Nothing in the volume
depends on a version. The Caddy configuration before this site was added is saved as
`/etc/caddy/Caddyfile.bak-before-rydeson-pos`.

## Observability

- Health: Docker health check every 30 s; `GET /api/v1/health` also reports the last reset.
- Logs: `docker logs rydeson-pos` — JSON lines, rotated at 3 × 10 MB. A failed reset is one
  `error` line with event `reset_failed`.
- There is no alerting on this server. A failure is noticed only when someone looks.

## Deployment log

| Date       | Version | What                                                                                                                                                              | Verified how                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ---------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-11 | 0.3.0   | Slices 2 to 6 (central stock and recipes, branch spending and handover, attendance and staff notes, promos, governance) and the Etalase restyle of all 49 screens | From outside the server: certificate valid; HTTP answers 308 to HTTPS; CSP with a nonce, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` and `X-Robots-Tag: noindex` present on `/masuk`; health `ok` with the last reset `succeeded`. In Edge on the live URL at 1440 x 900: signed in as Cabang Dago staff, ordered Americano, Caffe Latte and Cappuccino (Rp 69.000), paid Rp 100.000 cash, change Rp 31.000, receipt `DAG-261211-0047` with the demo notice; signed in as the owner and found that sale under Transaksi; the dashboard read Rp 7.028.932 across 147 transactions. The seven screens slices 2 to 6 added — `/monitor-stok`, `/petty-cash`, `/absensi-karyawan`, `/promo`, `/log-aktivitas`, `/kelola-data`, `/pengaturan/pesan` — each answered 200 with its own heading. The restyle is live: the ground computes to `color(srgb 0.945 0.957 0.980)`. At 360 px `/log-aktivitas` keeps `documentElement.scrollWidth` at 360, `window.scrollTo(500, 0)` moves the page 0 px, and 0 of its 255 cells clip. No console error, page error or failed request anywhere in the run. On the server: container `healthy`, read-only root filesystem, running as `node`, 120 MB of 640 MB in use, no `error` log line |
| 2026-11-29 | 0.2.0   | Revision 2: multi-branch, owner and staff roles                                                                                                                   | From outside the server: certificate valid; HTTP answers 308 to HTTPS; CSP, HSTS, `X-Frame-Options` and `X-Robots-Tag` present on `/masuk`; health `ok` with the last reset `succeeded`. In Chrome on the live URL: signed in as Cabang Dago staff, sold three products, paid Rp 65.000 cash, receipt `DAG-261129-0033` with change Rp 1.000, and the newly added line scrolled into view in the slip; signed in as the owner and found the same sale at the top of the four-branch ledger; the dashboard showed Rp 3.979.380 across 87 transactions. Over HTTP with a staff session: `/transaksi` answered 307 to `/riwayat` (finding S-3), `PATCH /api/v1/settings` answered 403, and the staff catalogue carried no cost token. On the server: container `healthy`, no `error` log line, 87 MB of 640 MB in use                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 2026-11-26 | 0.1.0   | First public deployment                                                                                                                                           | From outside the server: valid certificate; HTTP answers 308 to HTTPS; CSP, HSTS and the other security headers present; health `ok`; a 100 KB POST answers 413; `/_next/image` answers 404. In Chrome on the live URL: cashier sale of three products paid in cash, receipt shown, the same sale number visible to the owner under Penjualan; dashboard, report and the 390 px sale screen opened; no console error, page error or failed request. On the server: container `healthy`, read-only root filesystem, no `error` log line, 71–91 MB of 640 MB in use. The website on the same Caddy still answers 200.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |

Measured on this deployment: image 443 MB on disk; peak builder memory about 950 MB (sampled
every 4 s); boot including seed 0.9 s.

## Known gaps on this deployment

- Rate-limit keying by visitor address (`X-Forwarded-For` through Caddy) was not tested from
  two different addresses.
- Largest Contentful Paint was not measured on the live URL (the QA lab figures straddle the
  2.5 s budget — `docs/products/pos/06-qa-report.md`).
- Memory under load was not measured in the container; only idle and single-visitor figures.
- No alerting, and no automatic image updates for base-image security fixes.
- The demo volume has no size quota; growth is bounded by the per-cycle caps in the application.
