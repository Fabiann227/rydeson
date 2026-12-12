# Catalog registration

The application catalog on the RYDESON website is generated from structured files. Adding an
application means adding one file; no page or component changes.

- Entries: `apps/website/src/content/projects/<slug>.yaml` — one file per application.
- Schema: `apps/website/src/content.config.ts` (authoritative; the build fails on an invalid entry).
- Categories, project types and statuses: `apps/website/src/data/catalog.ts`.
- Screenshots: `apps/website/src/assets/projects/<slug>/`.
- Starter file: `templates/_shared/catalog-entry.template.yaml`.

The file name is the entry's slug and its URL: `/projects/<slug>/` (English) and
`/id/proyek/<slug>/` (Indonesian).

## Fields

Text shown to visitors is bilingual: `{ id: "…", en: "…" }`.

| Field            | Required       | Notes                                                                                                                                                                                                                                                                                     |
| ---------------- | -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`           | yes            | Application name. Not translated.                                                                                                                                                                                                                                                         |
| `category`       | yes            | One of: `corporate-websites`, `marketplace-ecommerce`, `business-management-pos`, `data-analytics`, `automation-ai`, `custom-web-apps`.                                                                                                                                                   |
| `projectType`    | yes            | `concept`, `internal-product`, or `client-project`.                                                                                                                                                                                                                                       |
| `status`         | yes            | `planned`, `in-development`, `demo-available`, `live`, or `archived`.                                                                                                                                                                                                                     |
| `summary`        | yes            | One sentence, bilingual. Shown on the catalog list.                                                                                                                                                                                                                                       |
| `description`    | yes            | One or two short paragraphs, bilingual.                                                                                                                                                                                                                                                   |
| `problems`       | yes            | Business problems the application addresses. Bilingual list, 2–5 items.                                                                                                                                                                                                                   |
| `features`       | yes            | Key features. Bilingual list, 3–8 items.                                                                                                                                                                                                                                                  |
| `stack`          | yes            | Technologies, as plain names. For `planned` entries this is the intended stack.                                                                                                                                                                                                           |
| `screenshots`    | no             | List of `{ src, alt, label?, caption? }`. `src` is a path relative to the entry file; `alt`, `label` and `caption` are bilingual. Only real screenshots of the application. A screenshot with both a `label` (short name) and a `caption` (one line) can be put on show on the home page. |
| `demoUrl`        | no             | Public URL of the running demo.                                                                                                                                                                                                                                                           |
| `demoVerifiedOn` | with `demoUrl` | Date (`YYYY-MM-DD`) the URL was last opened and checked. Required whenever `demoUrl` is set.                                                                                                                                                                                              |
| `demoNotice`     | no             | Bilingual note about simulated data or demo-only behaviour. Expected for every demo.                                                                                                                                                                                                      |
| `repoUrl`        | no             | Public repository URL, if any.                                                                                                                                                                                                                                                            |
| `featured`       | no             | `true` to show on the homepage. Default `false`.                                                                                                                                                                                                                                          |
| `order`          | no             | Sort position within listings; lower comes first. Default `100`.                                                                                                                                                                                                                          |
| `updated`        | yes            | Date the entry was last changed.                                                                                                                                                                                                                                                          |

## Rules

1. **Status tells the truth.** `planned` — not started. `in-development` — being built, no
   public demo. `demo-available` — a demo is deployed and verified. `live` — in real use.
   `archived` — no longer maintained.
2. **No demo URL without verification.** Set `demoUrl` only after opening the deployed URL and
   completing the primary user journey, and record the date in `demoVerifiedOn`. The schema
   rejects a `demoUrl` without it, and rejects `demo-available` or `live` without a `demoUrl`.
3. **No invented material.** No mock-up images presented as screenshots, no fictional clients
   under `client-project`, no features that are not built for anything beyond `planned`.
   Entries without screenshots show a neutral cover generated from the name and category.
4. **Client projects need permission.** Publish a `client-project` entry only with the client's
   agreement, and say only what they approved.
5. **Both languages, always.** An entry is complete when every bilingual field has `id` and `en`.

## Procedure

1. Copy `templates/_shared/catalog-entry.template.yaml` to
   `apps/website/src/content/projects/<slug>.yaml`.
2. Fill the fields from the application's PRD and README.
3. Capture screenshots from the running application at 1440 × 900 (desktop) and optionally
   390 × 844 (mobile); save as PNG or WebP under `apps/website/src/assets/projects/<slug>/`.
4. Run `npm run build` at the repository root. The schema validates the entry.
5. Open the catalog and the entry's detail page in both languages and check them.
6. Update the status row for the application in `docs/products/roadmap.md`.

## Moving to a CMS later

The schema is the contract. A headless CMS can replace the YAML files by swapping the
collection's loader in `content.config.ts`; pages and components read the same shape either way.
