# 0002. Company website on Astro, bilingual, static pages with one server endpoint

|        |                |
| ------ | -------------- |
| Status | Accepted       |
| Date   | 2026-11-25     |
| Scope  | `apps/website` |

## Context

The website is content-led: five page types, a catalog generated from structured data, and one
interactive feature (the inquiry form). It must be fast, accessible, bilingual (Indonesian
default, English), easy to extend with catalog entries, and hostable anywhere because hosting
is not yet decided.

## Decision

- **Astro 7** with TypeScript (strict). Pages are prerendered to static HTML and ship almost no
  JavaScript: a few lines for the catalog filter, the mobile menu, and the form.
- **Tailwind CSS v4** through its Vite plugin, themed entirely from `@rydeson/design-tokens`.
- **Content collections** (`src/content.config.ts`) with a Zod schema for services and
  projects. See [ADR 0003](0003-catalog-content-model.md).
- **Languages**: Indonesian at the root, English under `/en/`, with translated paths
  (`/layanan/` ↔ `/en/services/`). Route files in `src/pages/` are thin; each page is written
  once as a view in `src/views/` that takes a `locale`. UI strings live in `src/i18n/`.
- **Inquiry form**: one on-demand route, `/api/inquiry/`, served by the `@astrojs/node` adapter
  in standalone mode. It validates on the server, rate-limits, uses a honeypot, and delivers to
  a webhook or to email through Resend, chosen by environment variables. With no delivery
  channel configured it returns an explicit error instead of silently dropping the message.
- **Fonts**: Nunito Sans variable, self-hosted from the `@fontsource-variable` package.

## Alternatives considered

| Option                                            | Why it was not chosen                                                                                                                                                                                                      |
| ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Next.js                                           | Built for applications. For a content site it ships a client runtime the pages do not need.                                                                                                                                |
| Fully static site with a third-party form service | Simplest hosting, but adds an external dependency and account before any are chosen, and gives less control over validation and spam handling. Still possible later: remove the adapter and point the form at the service. |
| A headless CMS from the start                     | No content editors yet. Files in git are reviewable and free. The schema keeps the door open.                                                                                                                              |
| Astro's built-in Fonts API                        | Downloads fonts at build time, which needs network access during builds. The fontsource package is already local.                                                                                                          |

## Consequences

- Deployment needs a Node process (or container) rather than only a static file host. The
  adapter can be swapped for Vercel, Netlify or Cloudflare without touching pages.
- Astro 7 requires Node.js 22.23.4 or newer. The repository pins a compatible Node as a dev
  dependency (`node` package) so npm scripts work on machines with an older system Node; remove
  it once every environment runs a new enough Node.
- The rate limiter is in memory, which is correct for one instance only.
- Adding a language means adding a dictionary, a locale in `src/i18n/index.ts`, and route files.
