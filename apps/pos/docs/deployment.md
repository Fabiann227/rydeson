# Takar POS deployment

General principles and the server description: [docs/deployment/README.md](../../../docs/deployment/README.md).
Design of this deployment: [03-architecture.md, section 13](../../../docs/products/pos/03-architecture.md).

## Current deployment

|               |                                                                                                                                                                                                        |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| URL           | https://pos.rydeson.tech (public demo; `noindex`)                                                                                                                                                      |
| Server        | server-b — see `docs/deployment/README.md`                                                                                                                                                             |
| Runtime       | Docker Compose project `rydeson-pos`, one container `rydeson-pos`, image `rydeson-pos:0.5.0` built on server-b, bound to `127.0.0.1:4400`. Compose file on the server: `/opt/rydeson/pos.compose.yaml` |
| Limits        | 640 MB memory (no swap), 1 CPU, 256 processes; read-only root filesystem; all capabilities dropped; runs as user `node`                                                                                |
| Data          | SQLite file on the named volume `rydeson-pos_pos-data`, created empty on server-b. Rebuilt from the seed at every start and every hour, so there is nothing to back up or migrate                      |
| TLS and proxy | Cloudflare proxy (SSL Full strict) in front of the server's Caddy. Site block in `/etc/caddy/Caddyfile`, copied in `deploy/server-b/Caddyfile.rydeson`; Let's Encrypt certificate obtained by Caddy    |
| Configuration | `APP_ORIGIN=https://pos.rydeson.tech`, `COMPANY_SITE_URL=https://rydeson.tech`, `TRUSTED_PROXY_HOPS=2`: the defaults in `apps/pos/compose.yaml`                                                        |
| Secret        | `SESSION_SECRET` in `/opt/rydeson/pos.env` on the server only (mode 600), generated on server-b on 2026-12-24. It is not in this repository and was never printed or copied                            |

**Demo data on the move.** The demo database was not copied from the old server: the application
deletes and rebuilds it from the seed at every start (ADR 0006), so a copy would have been
replaced on first start. The volume on server-b started empty and the first start seeded it.

## Deploy or update

Run from the repository root, on a checkout of the commit to release, with the `server-b` SSH
alias configured (key and address are not stored in this repository). A release resets the demo
data.

```sh
# 1. Check locally first
npm run check --workspace @rydeson/pos && npm run test --workspace @rydeson/pos \
  && npm run build --workspace @rydeson/pos && npm run test:e2e --workspace @rydeson/pos

# 2. Build on server-b from HEAD, start it with Compose, check health and the public URL
deploy/server-b/pos.sh release <version>

# 3. Run the verification below, then add a row to the deployment log
```

What the script does, and why the image is built on the server, is in
[docs/deployment/README.md](../../../docs/deployment/README.md#releasing-on-server-b). It
creates `/opt/rydeson/pos.env` with a fresh secret on the first run only, and copies the
committed `apps/pos/compose.yaml` to the server on every run.

## Caddy site block

In the RYDESON section of `/etc/caddy/Caddyfile` on server-b. Edit the repository copy,
[`deploy/server-b/Caddyfile.rydeson`](../../../deploy/server-b/Caddyfile.rydeson), commit, and
apply it with `deploy/server-b/caddy.sh diff`, then `deploy/server-b/caddy.sh apply`. In short:

```
pos.rydeson.tech {
	encode zstd gzip
	request_body {
		max_size 64KB
	}
	reverse_proxy 127.0.0.1:4400 {
		trusted_proxies <Cloudflare's IPv4 and IPv6 ranges>
		header_down Cache-Control "$" ", no-transform"
	}
}
```

Two application controls rely on this block. The body limit is the outer guard against large
uploads. `TRUSTED_PROXY_HOPS=2` assumes exactly two proxies that append to `X-Forwarded-For`:
Cloudflare, then Caddy. Caddy keeps Cloudflare's header only from Cloudflare's ranges, so the
visitor's address is the second entry from the right and cannot be forged by going around
Cloudflare. A request that does go around it gets the shared `unknown` rate-limit key. Security
headers are set by the application, not by Caddy.

The `header_down` line appends `no-transform` to the application's `Cache-Control`, so that
Cloudflare passes pages through unmodified. Without it, Cloudflare's Email Address Obfuscation
hides the demo login names on the sign-in page and injects a script the CSP blocks.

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
   pay in cash, see the receipt; switch to owner and find the sale under Transaksi.
5. The sign-in page lists the demo login names (`…@example.com`), not "[email protected]", and
   the browser console shows no error. If not, Cloudflare is rewriting the page again: see the
   `no-transform` line in the Caddy block.
6. `docker inspect -f '{{.State.Health.Status}}' rydeson-pos` says `healthy`; the log has no
   line with `"level":"error"`.

After a change to the Caddy block or to Cloudflare, also check what reaches the application, on
server-b: `timeout 20 tcpdump -i lo -A -c 20 'tcp dst port 4400' | grep -i x-forwarded-for` while
requesting the site from outside. Through Cloudflare it shows `<visitor>, <Cloudflare edge>`.

## Rollback

Previous images stay on the server (`deploy/server-b/pos.sh status`). Start the previous one with
`deploy/server-b/pos.sh run <previous version>`; it takes about a minute, including the reseed.
Nothing in the volume depends on a version. The Caddyfile as it was before RYDESON was added is
`/etc/caddy/Caddyfile.bak-before-rydeson-tech`.

Going back to the retired preview server is described in
[docs/deployment/README.md](../../../docs/deployment/README.md#server-c-retired-preview-server).

## Observability

- Health: Docker health check every 30 s; `GET /api/v1/health` also reports the last reset.
- Logs: `docker logs rydeson-pos` — JSON lines, rotated at 3 × 10 MB. A failed reset is one
  `error` line with event `reset_failed`.
- There is no alerting on server-b. A failure is noticed only when someone looks.

## Deployment log

| Date       | Version | What                                                                                                                                                                                                                                                                                                                                                                   | Verified how                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-25 | 0.5.0   | Every screen, the product page and the receipt restyled to the RYDESON dark foundation (`packages/design-tokens`), replacing Etalase; no route, wording, query or behaviour changed. Built on server-b with `deploy/server-b/pos.sh` from `45a824f` on branch `redesign/dark-foundation`, not yet merged into `main`. The release reset the demo data                  | Before release, on `45a824f`: `npm run check`, `npm run test` (1,602 passed), a clean `npm run build` (`.next` deleted first) and `npm run test:e2e` against that production build (59 passed, including the staff-sale-to-owner journey). Live: the release script's checks; health `ok` with the boot reset `succeeded` (1.6 s, 121 MB resident); `http://` answers 308 to `https://`; certificate valid until 2027-03-23; `/masuk` carries CSP with a nonce, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` and `X-Robots-Tag: noindex, nofollow`; the sign-in page lists the five demo login names, not "[email protected]"; in the built-in browser at 390 px the product page and the sign-in page render dark with no broken image, no overflow and no console error; `docker inspect` says `healthy` and the log has no `error` line. The signed-in sale journey was not repeated on the live host for this release                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 2026-12-24 | 0.4.0   | Public product page at `/` (what the app does, a sale-to-dashboard simulation, roles, demo data, "Coba demo" to `/masuk`); app routes unchanged. Built on server-b with `deploy/server-b/pos.sh` from `8846136`. The release reset the demo data                                                                                                                       | Before release, in the feature session: check, unit tests and the end-to-end suite against a production build, including the staff-sale-to-owner journey started from the product page. On the merged tree: `npm run check` and `npm run test` (1,602 passed). Live: the release script's checks (`/masuk` and `/api/v1/health` 200, health `ok`); the product page loads in the built-in browser in Indonesian with no console error and its "Coba demo" links go to `/masuk`; `?lang=en` answers 200; CSP with nonce, HSTS, `X-Frame-Options: DENY`, `Cache-Control: no-store, no-transform` and `X-Robots-Tag: noindex, nofollow` present; the old address redirects to `/masuk` on the new host. The signed-in sale journey was not repeated on the live host for this release                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-12-24 | 0.3.0   | Moved from the preview server to server-b, https://pos.rydeson.tech, behind Cloudflare. Image rebuilt on server-b with `deploy/server-b/pos.sh` from commit `ad310bf`, whose application files are identical to `main` (`e8b5847`) and to the 0.3.0 release; demo database seeded fresh; new `SESSION_SECRET`; `TRUSTED_PROXY_HOPS=2`. The old address redirects (308) | From outside: certificate valid at the edge, and the origin's Let's Encrypt certificate checked directly; `http://` answers 308 to `https://`; CSP with a nonce, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` and `X-Robots-Tag: noindex, nofollow` on `/masuk`; health `ok` with the last reset `succeeded`; a 100 KB sign-in POST answers 413; `/_next/image` answers 404; the sign-in page links to `https://rydeson.tech`. **Found and fixed during the check:** Cloudflare's Email Address Obfuscation replaced the demo login names with "[email protected]", and that page load logged a CSP violation and React hydration error #418; after `no-transform` was added to the Caddy block the page arrived unmodified and neither error recurred. In the app's built-in browser at 1024 px: signed in as Cabang Dago staff with the button, sold Americano, Caffe Latte and Cappuccino (Rp 69.000), paid Rp 100.000 cash, change Rp 31.000, receipt `DAG-261224-0062`; switched role, signed in as the owner and found that sale at the top of Transaksi; the dashboard read Rp 7.454.760 across 154 transactions; signed out, and `/transaksi` then redirected to `/masuk`; no failed or third-party request. Packet capture on the server: through Cloudflare the app receives `X-Forwarded-For: <visitor>, <Cloudflare edge>`, and a forged entry is dropped when Cloudflare is bypassed. On the server: container `healthy`, read-only root filesystem, user `node`, all capabilities dropped, 640 MB limit without swap, no `error` log line, 115 MB in use |
| 2026-12-11 | 0.3.0   | Slices 2 to 6 (central stock and recipes, branch spending and handover, attendance and staff notes, promos, governance) and the Etalase restyle of all 49 screens                                                                                                                                                                                                      | From outside the server: certificate valid; HTTP answers 308 to HTTPS; CSP with a nonce, HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options`, `Referrer-Policy` and `X-Robots-Tag: noindex` present on `/masuk`; health `ok` with the last reset `succeeded`. In Edge on the live URL at 1440 x 900: signed in as Cabang Dago staff, ordered Americano, Caffe Latte and Cappuccino (Rp 69.000), paid Rp 100.000 cash, change Rp 31.000, receipt `DAG-261211-0047` with the demo notice; signed in as the owner and found that sale under Transaksi; the dashboard read Rp 7.028.932 across 147 transactions. The seven screens slices 2 to 6 added — `/monitor-stok`, `/petty-cash`, `/absensi-karyawan`, `/promo`, `/log-aktivitas`, `/kelola-data`, `/pengaturan/pesan` — each answered 200 with its own heading. The restyle is live: the ground computes to `color(srgb 0.945 0.957 0.980)`. At 360 px `/log-aktivitas` keeps `documentElement.scrollWidth` at 360, `window.scrollTo(500, 0)` moves the page 0 px, and 0 of its 255 cells clip. No console error, page error or failed request anywhere in the run. On the server: container `healthy`, read-only root filesystem, running as `node`, 120 MB of 640 MB in use, no `error` log line                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-29 | 0.2.0   | Revision 2: multi-branch, owner and staff roles                                                                                                                                                                                                                                                                                                                        | From outside the server: certificate valid; HTTP answers 308 to HTTPS; CSP, HSTS, `X-Frame-Options` and `X-Robots-Tag` present on `/masuk`; health `ok` with the last reset `succeeded`. In Chrome on the live URL: signed in as Cabang Dago staff, sold three products, paid Rp 65.000 cash, receipt `DAG-261129-0033` with change Rp 1.000, and the newly added line scrolled into view in the slip; signed in as the owner and found the same sale at the top of the four-branch ledger; the dashboard showed Rp 3.979.380 across 87 transactions. Over HTTP with a staff session: `/transaksi` answered 307 to `/riwayat` (finding S-3), `PATCH /api/v1/settings` answered 403, and the staff catalogue carried no cost token. On the server: container `healthy`, no `error` log line, 87 MB of 640 MB in use                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 2026-11-26 | 0.1.0   | First public deployment                                                                                                                                                                                                                                                                                                                                                | From outside the server: valid certificate; HTTP answers 308 to HTTPS; CSP, HSTS and the other security headers present; health `ok`; a 100 KB POST answers 413; `/_next/image` answers 404. In Chrome on the live URL: cashier sale of three products paid in cash, receipt shown, the same sale number visible to the owner under Penjualan; dashboard, report and the 390 px sale screen opened; no console error, page error or failed request. On the server: container `healthy`, read-only root filesystem, no `error` log line, 71–91 MB of 640 MB in use. The website on the same Caddy still answers 200.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

Measured on server-b (2026-12-24): image 458 MB; build 4 min 51 s including the upload; peak
builder memory about 1.1 GB (sampled every 15 s), server memory in use 1.8 GB of 3.9 GB, no swap;
boot including the seed 1.9 s (`reset_succeeded`, `durationMs` 1856); 115 MB in use at idle. The
first scheduled reset, at 16:00 UTC, succeeded in 1.9 s with 178 MB resident.
On the preview server the same image booted in 0.9 s and built with a peak of about 950 MB.

## Known gaps on this deployment

- Rate-limit keying: the `X-Forwarded-For` that reaches the application was checked by packet
  capture on 2026-12-24 (through Cloudflare the visitor is second from the right; a forged entry
  is dropped when Cloudflare is bypassed), but the limiter itself was not exercised from two
  different addresses.
- The origin answers anyone who connects to `82.29.59.45` with the right server name, not only
  Cloudflare. Such requests share the `unknown` rate-limit key. Restricting ports 80 and 443 to
  Cloudflare's ranges would be a firewall change on a shared server; not done.
- Largest Contentful Paint was not measured on the live URL (the QA lab figures straddle the
  2.5 s budget — `docs/products/pos/06-qa-report.md`).
- Memory under load was not measured in the container; only idle and single-visitor figures.
- No alerting, and no automatic image updates for base-image security fixes.
- The demo volume has no size quota; growth is bounded by the per-cycle caps in the application.
