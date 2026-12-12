---
name: catalog-registration
description: 'Registers or updates an application in the RYDESON website catalog (lifecycle phase 8): honest category, project type and status, bilingual copy written from the PRD, real screenshots, demo URL verification, schema validation and roadmap update. Use for "add this app to the catalog", "register the project on the website", "update the portfolio entry", "the demo is live, update the listing".'
---

# Catalog registration

## Purpose

Publish a truthful, well-written portfolio entry. The catalog is where RYDESON's work is
shown to prospective clients, and the company has no published track record yet, so every
entry must say exactly what exists and nothing more.

The entry format, field table, rules and file locations are in
`docs/workflows/catalog-registration.md`. This skill does not repeat them; it covers the
judgment in filling them in.

## When to use

- Phase 8 of a new application.
- An application's status changes (demo deployed, development paused, archived), its features
  change materially, or a planned app needs a `planned` entry.

Do not use it to deploy (use `deployment-workflow`) or to change catalog pages, components or
the schema (that is `frontend-development` on `apps/website`).

## Inputs

- `docs/workflows/catalog-registration.md`.
- `apps/website/src/content.config.ts` and `apps/website/src/data/catalog.ts` — the
  authoritative schema and allowed values. Read them; they win over any document.
- `templates/_shared/catalog-entry.template.yaml`.
- `docs/products/<app>/02-prd.md`, `06-qa-report.md`, and `apps/<app>/README.md`.
- `docs/company/identity.md` (voice; what may be claimed).
- One or two existing entries in `apps/website/src/content/projects/` for tone and length.
- The running application, for screenshots and to confirm which features exist.

## Workflow

1. **Establish what is true today.** From the README and QA report, and by running the app,
   list: which PRD features are built and working; whether a deployment exists and was
   verified; what is demo-only or simulated. The entry describes this list, not the PRD's
   ambitions.

2. **Choose the category** by the application's primary journey, not its industry or stack.
   A sales dashboard for a restaurant is `data-analytics`, not `business-management-pos`; a
   stock system with a few charts is `business-management-pos`; a scraper with a results
   page is `automation-ai` if the value is the unattended job, `data-analytics` if the value
   is the analysis. Use `custom-web-apps` only when no other category owns the journey; it is
   not a default. If two fit, pick the one a client looking for this kind of work would
   browse.

3. **Choose the project type honestly.**
   - `concept` — built by RYDESON to demonstrate capability, with fictional data and no real
     organisation using it. Most portfolio apps today. A fictional business in the demo data
     does not make it a client project.
   - `internal-product` — RYDESON itself uses or operates it (the company website, an
     internal tool).
   - `client-project` — commissioned by a real client, and the client has agreed to
     publication. If you cannot point to that agreement, stop and ask the user; do not
     publish.

4. **Choose the status by evidence**, not by intent.

   | Evidence                                                                                                          | Status           |
   | ----------------------------------------------------------------------------------------------------------------- | ---------------- |
   | Spec only, or no code                                                                                             | `planned`        |
   | Code exists; no publicly reachable, verified deployment (including "runs locally" and "deployed but not checked") | `in-development` |
   | Deployed, and step 7 was completed today                                                                          | `demo-available` |
   | Real people use it for real work (not a demo with seed data)                                                      | `live`           |
   | No longer maintained                                                                                              | `archived`       |

   When between two, choose the lower. A finished concept app that is not deployed is
   `in-development`; say in the description that it is complete and runnable locally if that
   is true.

5. **Write the copy from the PRD, in RYDESON's voice** (see the Voice section of
   `docs/company/identity.md`).
   - `summary`: one sentence, what it is and what it does for the business, under about 160
     characters. No adjectives doing the work of facts.
   - `description`: first paragraph, the situation and what the application does about it;
     second, how it works or what distinguishes it. For a concept, say that it is a concept.
   - `problems`: take them from the discovery and PRD problem statements, phrased as the
     business owner would say them ("Stock counts are only known at month end"), not as
     missing features ("No inventory module").
   - `features`: built features only for anything beyond `planned`; each starts with what the
     user can do. Order by importance to the primary journey.
   - Outcomes are written as what the application is designed to do, never as results
     achieved. No numbers that were not measured, no "trusted by", no superlatives.
   - `stack`: plain technology names actually in the app's `package.json` or equivalent.

6. **Write Indonesian as Indonesian.** Write the `id` text first, from the meaning, in a
   professional and warm register using "Anda"; then write `en` to say the same thing, not
   the same words. Checks for the Indonesian: read it aloud, and it should sound like a local
   business publication, not a translated manual; sentences are not English word order with
   Indonesian words; passive `di-` forms are used where natural; terms common in Indonesian
   business usage stay in English (website, dashboard, database, stok/stock by actual usage)
   and are not force-translated; no stiff calques such as "memberdayakan" for "empower". The
   two languages carry the same facts and the same list lengths.

7. **Verify the demo URL before writing it.** Only if a deployment exists:
   1. Open the public URL in a browser from outside the development environment (not
      `localhost`, not a preview that needs your login).
   2. Confirm it is served over HTTPS and loads without console errors.
   3. Complete the primary user journey from the PRD, using the documented demo account if
      there is one.
   4. Confirm the demo-data notice is visible in the UI.
   5. Only then set `demoUrl`, set `demoVerifiedOn` to today's date, and write `demoNotice`
      in both languages describing what is simulated.
      If any step fails or cannot be performed, leave `demoUrl` unset, keep the status at
      `in-development`, and report what failed. When updating an older entry, repeat the check
      and refresh the date; if the URL no longer works, remove it and lower the status.

8. **Capture real screenshots** from the running application at the sizes given in the
   catalog document.
   - Run after the frontend quality review, so they show the finished interface.
   - Use the seeded demo data, in a state that shows the primary journey mid-task (an order
     with items, a dashboard with a full period), not an empty screen or a login page.
   - Three to five images: the primary journey first, then one per distinct area. One mobile
     capture if the app is meant for phones.
   - No browser chrome, devtools, personal bookmarks, real names, emails or tokens in frame.
   - No mock-ups, design files, edited or generated images. If the app cannot be run, the
     entry has no screenshots.
   - `alt` text in both languages describes what the screen shows, not "screenshot of app".

9. **Validate.** Run `npm run build` at the repository root. A schema failure names the field;
   fix the entry, never the schema, to get it through. The usual causes: a bilingual field
   missing one language, a status that requires `demoUrl`, a `demoUrl` without
   `demoVerifiedOn`, a list outside its allowed length, a screenshot path that does not
   resolve.

10. **Check the rendered entry in both languages.** Start the site and open the catalog list
    and the entry's detail page in Indonesian and in English (routes are given in the catalog
    document). Look for: the summary truncating badly on the list; category, type and status
    labels correct; screenshots sharp and in order; the demo link and notice present or
    absent as intended; nothing overflowing at 360 px; no text in the wrong language.

11. **Update `docs/products/roadmap.md`**: the application's status row, matching the entry
    exactly. Update STATUS.md in `docs/products/<app>/` if the app has one.

## Output

- `apps/website/src/content/projects/<slug>.yaml` (new or updated, `updated` set to today).
- Screenshots under `apps/website/src/assets/projects/<slug>/`.
- `docs/products/roadmap.md` status row updated.
- A report stating: category, project type and status with the evidence for each; whether a
  demo URL was set and how it was verified (or why not); the number of screenshots and how
  they were captured; the build result; that both language pages were viewed.

## Quality criteria

- Status and project type are each backed by a stated piece of evidence.
- Every listed feature exists in the running application (unless the entry is `planned`).
- No client name, metric, testimonial or outcome appears that is not recorded in
  `docs/company/identity.md`.
- `demoUrl` is present only with a same-day verification of the primary journey on the public
  URL, and `demoNotice` accompanies it.
- Every bilingual field has both languages; the Indonesian reads naturally and carries the
  same facts as the English.
- Screenshots are real captures of this application with demo data and no private information.
- `npm run build` passed, and the list and detail pages were viewed in both languages.
- The roadmap row matches the entry.
