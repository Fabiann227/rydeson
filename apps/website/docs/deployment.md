# Website deployment

General principles and options: [docs/deployment/README.md](../../../docs/deployment/README.md).

## Current deployment

|                  |                                                                                                                                                    |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| URL              | https://rydeson.76-13-22-7.sslip.io (preview; not indexed by search engines)                                                                       |
| Server           | RYDESON preview server — see the server table in `docs/deployment/README.md`                                                                       |
| Runtime          | Docker container `rydeson-website`, image `rydeson-website:0.4.1`, bound to `127.0.0.1:4321`, memory limit 384 MB, restart policy `unless-stopped` |
| TLS and proxy    | The server's existing Caddy. Site block for the host in `/etc/caddy/Caddyfile`; certificate issued automatically by Let's Encrypt                  |
| Source on server | `/opt/rydeson` (copied from this repository; build log in `/opt/rydeson/build.log`)                                                                |
| Inquiry delivery | **Not configured.** The form answers "cannot accept messages" until a delivery variable is set                                                     |

`apps/website/package.json` is **not** the deployment version: it still reads `0.1.0`, while the
deployed version is the image tag in the log below. Takar POS keeps the two in step; this app
never has.

## Deploy or update

Run from the repository root on the development machine. `$SSH` is the SSH command for the
server (key and address are not stored in this repository).

```sh
# 1. Check locally first
npm run check && npm run build

# 2. Copy the source. Clear the copied directory FIRST: tar overwrites files but never deletes
#    ones a release removed, and a stale component still builds. The 0.4.0 release retired four
#    home-page components; the same hazard is why apps/pos/docs/deployment.md does this.
$SSH 'rm -rf /opt/rydeson/apps/website'
tar -czf - --exclude=node_modules --exclude=dist --exclude=.astro --exclude=.data --exclude=.env \
  package.json package-lock.json .dockerignore apps/website apps/pos/package.json packages/design-tokens \
  | $SSH 'mkdir -p /opt/rydeson && tar -xzf - -C /opt/rydeson'

# 3. Build the image on the server (tag with the new version)
$SSH 'cd /opt/rydeson && nice -n 10 docker build -f apps/website/Dockerfile \
  --build-arg SITE_URL=https://rydeson.76-13-22-7.sslip.io -t rydeson-website:<version> .'

# 4. Replace the container
$SSH 'docker rm -f rydeson-website; docker run -d --name rydeson-website \
  --restart unless-stopped --memory 384m -p 127.0.0.1:4321:4321 \
  rydeson-website:<version>'
```

To enable inquiry delivery, add `-e INQUIRY_WEBHOOK_URL=…` (or the three Resend variables) to
`docker run`, or use `--env-file` with a file kept on the server only.

`SITE_URL` sets the canonical origin at build time. Any origin other than `rydeson.com` is
treated as a preview and gets a `noindex` tag.

Every workspace manifest (`apps/pos/package.json` included) must be present for the lockfile to
resolve; the image installs only the website workspace.

## Rollback

Previous images stay on the server. Re-run step 4 with the previous tag. The Caddy
configuration before this site was added is saved as `/etc/caddy/Caddyfile.bak-before-rydeson`.

## Moving to rydeson.com

1. Point the domain's DNS at the server.
2. Add `rydeson.com` (and a redirect from `www` and `rydeson.co`) to the Caddy site block;
   validate with `caddy validate`, then `systemctl reload caddy`.
3. Rebuild without `--build-arg SITE_URL` so the canonical origin is `https://rydeson.com`.
4. Work through "Before going live" in `docs/deployment/README.md`.

## Deployment log

| Date       | Version | What                                                                                                                                                                                                                                                                                                                                                                  | Verified how                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 2026-11-25 | 0.1.0   | First preview deployment                                                                                                                                                                                                                                                                                                                                              | From outside the server: valid Let's Encrypt certificate; HTTP redirects to HTTPS; security headers present; 13 pages return 200 in both languages; unknown path returns 404; form validation returns 422; form submission returns the expected "delivery not configured" 503 and the page shows the matching message; catalog page and contact page opened in Chrome with no console errors. The three other sites on the same Caddy still respond.                                                                                                                                                                                                                                                                                                                                                                                             |
| 2026-11-25 | 0.1.1   | Catalog entry for the website now shows status and demo link                                                                                                                                                                                                                                                                                                          | Detail page on the live URL shows "Demo Tersedia" and the demo link; container running                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-26 | 0.2.1   | Takar POS registered in the catalog as demo-available with three screenshots; the Dockerfile installs only the website workspace; the gallery no longer repeats the cover                                                                                                                                                                                             | Built in the memory-capped builder on the server. From outside: home, catalog, both POS detail pages (id and en), the website detail page and /en/ answer 200; the POS detail page shows "Demo Tersedia", the demo link and all three screenshots (image files answer 200); opened in Chrome with no console errors; container healthy                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2026-11-26 | 0.2.2   | Owner feedback: wider channel between the two content columns; the construction lines and frame behind the hero mark removed and the mark given a slow sway; floating back-to-top (left) and contact channels (right) on every page                                                                                                                                   | In Chrome on the live URL at 1440 and 390 px: the channel on a service section measures 80 px (was 48); the mark animates and stops under prefers-reduced-motion; the back-to-top button appears past 600 px of scroll, returns the page to the top and sends focus to the skip link; the contact panel opens on hover, on focus and on tap, closes on Escape, and lists only Instagram and the contact page; six pages answer 200 in both languages; no console errors                                                                                                                                                                                                                                                                                                                                                                          |
| 2026-11-26 | 0.2.3   | Owner feedback: the skip link no longer appears when the back-to-top button is used with a mouse; the contact dock no longer repeats the header call to action; an isometric drawing (`IsoGrowth.astro`) opens the About page                                                                                                                                         | In Chrome on the live URL: the drawing renders on both language versions; after a mouse click on back-to-top the skip link stays at 1 px and focus lands on `main`, while the first keyboard Tab still reveals it at 210 px; the contact dock lists Instagram only; seven pages answer 200; no horizontal overflow at 390 px; no console errors                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 2026-11-26 | 0.3.0   | English becomes the default language and Indonesian moves under `/id/` ([ADR 0007](../../../docs/architecture/adr/0007-website-default-language-english.md)); drawings added to the Services and Contact headers; the mark now also shows on phones                                                                                                                   | In Chrome on the live URL: all 14 routes answer 200 and carry the right `lang`; `/` is English and `/id/` Indonesian; `hreflang="x-default"` points at `/`; the old `/en/` is gone (404, as intended, nothing links to it); each of the three headers renders its own drawing; the mark appears at 88 px on a 390 px screen with no horizontal overflow; no console errors                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2026-12-11 | 0.4.1   | Home page rebuilt in the **Etalase** direction the owner chose on 2026-12-03 (navy slab with a working miniature cashier, bento of services, numbered process panel, project shelf); the four Panggung home components retired. Takar POS catalog entry recaptured from the restyled live demo: three new screenshots, `demoVerifiedOn` and `updated` both 2026-12-11 | From outside the server: HTTP answers 308 to HTTPS; HSTS, `X-Frame-Options: DENY`, `X-Content-Type-Options` and `Referrer-Policy` present; `noindex` on the preview origin; `/`, `/id/`, `/projects/`, `/projects/point-of-sale/`, `/id/proyek/point-of-sale/`, `/services/`, `/contact/` and `/about/` answer 200, an unknown address 404. In Edge on the live URL: the home page is the Etalase one (`Try it first. Then we can talk.` / `Coba dulu. Baru kita bicara.`), five sections, ten images, none broken, and **no horizontal overflow at either 1440 or 390 px**; the POS project page renders all five images unbroken, links to the demo, and reads "Demo last verified on 11 December 2026" and "Updated 11 December 2026". No console error, page error or failed request. The Takar POS site on the same Caddy still answers 200 |
| 2026-11-29 | 0.3.1   | Catalog entry for Takar POS updated to revision 2: multi-branch wording, the owner/staff roles, and three screenshots recaptured from the live demo at 1440 x 900                                                                                                                                                                                                     | In Chrome on the live URL: the project page renders the new sale-screen, receipt and dashboard images and the revision 2 copy; `/projects/`, `/projects/point-of-sale/` and `/id/proyek/point-of-sale/` answer 200; the page states the demo was verified 2026-11-29                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |

## Known gaps on this deployment

- Inquiry delivery is not configured, so the form cannot receive messages yet.
- The rate limiter sees the proxy's address rather than each visitor's, so its limit is shared
  by all visitors. Acceptable for a preview; fix before real traffic.
- No `Content-Security-Policy` header yet.
- The image is about 770 MB; it can be slimmed by pruning dependencies in the runtime stage.
