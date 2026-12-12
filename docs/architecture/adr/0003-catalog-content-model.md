# 0003. Application catalog as schema-validated content files

|        |                |
| ------ | -------------- |
| Status | Accepted       |
| Date   | 2026-11-25     |
| Scope  | `apps/website` |

## Context

The catalog is the most important part of the website and will grow with every application
RYDESON builds. Entries must not be hardcoded into page components, must be honest about status
and demo availability, and must be able to move to a CMS later.

## Decision

- Each application is one YAML file in `apps/website/src/content/projects/`. The file name is
  the slug.
- A Zod schema in `src/content.config.ts` is the contract. The build fails on an invalid entry.
- Visitor-facing text fields are bilingual objects (`{ id, en }`), so both languages are
  required by the schema rather than by convention.
- Categories, project types and statuses are defined once in `src/data/catalog.ts`; the schema
  derives its allowed values from that file.
- Honesty is enforced in the schema: a `demoUrl` requires `demoVerifiedOn`, and the statuses
  `demo-available` and `live` require a `demoUrl`.
- Entries without screenshots render a neutral typographic cover. Mock-ups are never shown as
  screenshots.
- Listing, filtering, detail pages and the homepage selection are all generated from the
  collection.

The field reference and registration procedure are in
[docs/workflows/catalog-registration.md](../../workflows/catalog-registration.md).

## Alternatives considered

| Option                                  | Why it was not chosen                                                                                                            |
| --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Entries as objects in a TypeScript file | Works, but mixes content with code and is harder to hand to a CMS or a non-developer.                                            |
| Markdown with frontmatter               | The entry is structured data in two languages, not a document. One YAML file per app is simpler than two Markdown files per app. |
| One file per language per app           | Lets the languages drift apart; a bilingual field cannot be half-filled.                                                         |
| A database or CMS now                   | No editors and seven entries. The loader can be replaced later without changing pages.                                           |

## Consequences

- Adding an application is adding one file (and optionally screenshots). No page changes.
- The category filter runs in the browser over the rendered list, which is right for tens of
  entries. Past a few hundred, switch to per-category pages or pagination.
- Long-form case studies are not supported by this shape. If needed, add an optional Markdown
  body per entry rather than stretching `description`.
