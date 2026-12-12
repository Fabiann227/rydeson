# 0007. English is the website's default language; Indonesian moves under `/id/`

|            |                                                             |
| ---------- | ----------------------------------------------------------- |
| Status     | Accepted                                                    |
| Date       | 2026-11-26                                                  |
| Scope      | `apps/website`                                              |
| Supersedes | The "Languages" clause of [ADR 0002](0002-website-stack.md) |

## Context

ADR 0002 put Indonesian at the root and English under `/en/`, following the owner's answer at
the start of the project. On 2026-11-26 the owner reversed that: English is to be the language
a visitor gets by default, and Indonesian is to be the alternative.

Both languages remain first-class. Only which one is unprefixed changes.

## Decision

- English is served without a prefix: `/`, `/about/`, `/services/`, `/projects/`,
  `/projects/<slug>/`, `/contact/`, `/contact/sent/`.
- Indonesian is served under `/id/`, keeping Indonesian words in the path: `/id/`,
  `/id/tentang/`, `/id/layanan/`, `/id/proyek/`, `/id/proyek/<slug>/`, `/id/kontak/`,
  `/id/kontak/terkirim/`.
- `defaultLocale` is `en` in both `src/i18n/index.ts` and the Astro `i18n` config, and the
  `locales` array lists `en` first.
- `hreflang="x-default"` points at the English page; the per-language `hreflang` links and the
  canonical URL are unchanged in kind.
- The 404 page is rendered in English and links to both homes.
- An inquiry submitted with no language field is treated as English.

Everything else from ADR 0002 stands: one view per page taking a `locale`, thin route files,
strings in `src/i18n/`.

## Alternatives considered

- **Detect the browser language and redirect.** Rejected: the pages are prerendered static
  HTML, so a redirect needs server logic or client JavaScript on every page, it breaks
  caching and sharing, and it takes the choice away from the visitor.
- **Keep Indonesian at the root and only reorder the language switch.** Rejected: it does not
  do what was asked — the first page a visitor lands on would still be Indonesian.
- **Serve both languages under a prefix (`/en/`, `/id/`) and redirect `/`.** Rejected for the
  same reason as the first option, and it leaves the site with no clean root URL.

## Consequences

- Every English URL that existed before this change has moved, and so has every Indonesian
  one. Nothing links to the old paths yet — the site has only been deployed to a preview host
  that is not indexed — so no redirects are set up. If the old paths are ever published,
  redirects become necessary.
- The catalog entry for the website in `src/content/projects/` and the paths quoted in
  `docs/workflows/catalog-registration.md` follow the new shape.
- Indonesian visitors land on English first and switch with one click in the header. If that
  turns out to be the wrong trade for the local market, reversing it is a change to the same
  two files plus the route folders, and would need a new ADR.
