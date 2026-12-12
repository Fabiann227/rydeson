# Blueprint: Corporate Website

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

A company needs an online profile that explains what it does, looks credible, loads fast on a
mid-range phone, and gives a prospective customer one clear way to get in touch. Staff must be
able to update services and company information without a developer rewriting pages.

A RYDESON demo of this type must prove four things a client can check for themselves: the
quality of the layout and typography, measured speed, accessibility, and that changing a
service or a paragraph is an edit to one content file. It is built for a fictional company and
labelled as such.

## Typical users and their jobs

| User                                             | Context of use                                                                                 | Main jobs                                                                                       |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Prospective customer                             | Phone, often on mobile data, arriving from search or a shared link; one visit of a few minutes | Understand what the company does and where it operates; decide whether it fits; send an inquiry |
| Returning contact (supplier, applicant, partner) | Desktop or phone, looking for one fact                                                         | Find the address, service area, contact channel or a specific service page                      |
| Content editor at the company                    | Desktop, occasional, not technical                                                             | Add or change a service, update company text, correct contact details                           |
| Owner or manager                                 | Phone, checks rarely                                                                           | See that the site represents the company correctly; receive inquiries                           |

## Primary journey

A prospective customer arrives on a phone and sends an inquiry.

1. Lands on the home page (or directly on a service page from search).
2. Understands within the first screen what the company does and for whom.
3. Opens the services overview and reads one service in detail.
4. Opens contact from the service page, with the service already selected in the form.
5. Fills in name, contact, and message; submits.
6. Sees a confirmation page that says what happens next.

Secondary journeys:

- A visitor checks the about page to judge whether the company is real and established.
- An editor adds a new service by creating one content file and sees it appear in the
  navigation, the overview and its own page.
- A visitor switches language and stays on the equivalent page.

## Core modules

| Module                        | What it does                                                               | Must-have for a first version? |
| ----------------------------- | -------------------------------------------------------------------------- | ------------------------------ |
| Home                          | States the offer, routes to services and contact                           | yes                            |
| About                         | Company profile, how it works, service area                                | yes                            |
| Services                      | Overview plus one detail page per service, generated from content          | yes                            |
| Contact                       | Contact channels and an inquiry form with server-side validation           | yes                            |
| Structured content            | Typed content collections for services, company facts, navigation          | yes                            |
| SEO basics                    | Titles, descriptions, canonical URLs, sitemap, Open Graph, structured data | yes                            |
| Localisation (ID/EN)          | Parallel routes and translated content                                     | later (confirm in discovery)   |
| News or articles              | Dated posts with a list and detail page                                    | later                          |
| Careers, FAQ, locations       | Extra collections on the same pattern                                      | later                          |
| Visual editing (headless CMS) | A browser-based editor on top of the content                               | later                          |

## Data model starting point

There is usually no database. Content is files validated by a schema at build time.

| Entity                | Key fields                                                                                        | Notes                                                                                     |
| --------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `site` (single)       | company name, tagline, contact channels, address (city and province), opening hours, social links | One file. Every page reads from it; nothing is repeated in components.                    |
| `services`            | slug, title, summary, body, order, who it is for, what is included                                | One file per service. Drives nav, overview, detail pages and the form's service selector. |
| `pages`               | slug, title, description, body sections                                                           | For about and other prose pages.                                                          |
| `navigation`          | label, target, order                                                                              | Or derived from collections.                                                              |
| `inquiry` (transient) | name, email or phone, service, message, consent, submitted_at                                     | Validated on the server. Not stored by default; see below.                                |

Traps specific to this domain:

- **Translated content drifts.** If bilingual, keep both languages in the same entry (or paired
  files with a shared key) so a missing translation fails the build instead of shipping blank.
- **Contact details hardcoded in three places.** One source (`site`), referenced everywhere,
  including structured data and the footer.
- **Slugs are URLs.** Changing a service slug breaks links; plan redirects or treat slugs as
  permanent.
- **Inquiries are personal data.** Decide where they go (email, a table, nowhere in the demo)
  and collect only what the reply needs. See `.claude/rules/security.md`.
- **Opening hours and "today" logic** need the company's timezone (WIB, WITA or WIT), not the
  visitor's or the build server's.

## Key screens

- **Home** — make the offer understood and route onward — prose-led sections in an order the
  content decides; a short list of services as rows, not a card grid. Phone first, generous
  rhythm.
- **Services overview** — compare what is offered — list rows with title, one-line summary and
  who it is for. Phone and desktop.
- **Service detail** — answer "is this for me and what do I get" — long-form prose at a
  readable measure with a definition list for what is included; contact action in the flow.
- **About** — establish credibility — prose with a small fact table (founded, location, service
  area) taken from `site`. No invented team or history beyond the fictional profile.
- **Contact** — send an inquiry — a single-column form beside (desktop) or below (phone) the
  contact channels as a definition list.
- **Inquiry sent** — confirm and set expectation — one short statement and a way back.
- **404** — recover — short message and links to home and services.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`). `apps/website` is the in-repo example of this stack; read its
README and structure before scaffolding, but do not import from it.

| Concern      | Default                                                               | Why                                                                                | Consider instead when                                                                      |
| ------------ | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Framework    | Astro, static output                                                  | Content-led pages ship as HTML with almost no JavaScript, which is the speed proof | Most of the site sits behind sign-in → an application framework                            |
| Language     | TypeScript (strict)                                                   | Typed content and config                                                           | —                                                                                          |
| Content      | Astro content collections with Zod schemas, Markdown or YAML files    | Editing is one file; a bad entry fails the build                                   | Editors will not touch files → a headless or Git-based CMS writing to the same collections |
| Styling      | Tailwind CSS v4 with `@rydeson/design-tokens`                         | Shared tokens, no raw values                                                       | The spec declares a fictional client brand → app-level tokens on top                       |
| Contact form | One server endpoint, Zod validation, rate limit, honeypot             | The only dynamic part                                                              | The host is static-only → a form service behind an adapter, or a `mailto`/WhatsApp link    |
| Database     | None                                                                  | Nothing to store                                                                   | Inquiries must be listed in an admin view → PostgreSQL                                     |
| Tests        | Vitest for content and form logic; Playwright for the inquiry journey | Covers the one path that can break                                                 | —                                                                                          |
| Deployment   | Static files plus a small Node server for the form                    | Fits a VPS or container host                                                       | Fully static if the form is external                                                       |

## Roles and permissions

| Role                 | Can                                                             | Cannot                                       |
| -------------------- | --------------------------------------------------------------- | -------------------------------------------- |
| Visitor (no sign-in) | Read every page, switch language, submit the inquiry form       | See other inquiries; reach any admin surface |
| Content editor       | Change content files through the repository (or a CMS if added) | Change layout, components or tokens          |
| Developer            | Everything in the app folder                                    | —                                            |

Demo account plan: none. The site has no sign-in. If a CMS is added later, it gets one editor
demo account with fictional content and a documented reset.

## Demo data plan

- **Fictional business:** "PT Samudra Contoh Logistik (Demo)", a regional freight forwarder
  based in Surabaya serving East Java and eastern Indonesia. Chosen because it has distinct
  services, a service area and a reason for people to inquire.
- **Volume:** four to six services (for example sea freight between islands, trucking in Java,
  warehousing, customs documentation), one about page, one company profile. No news archive.
- **Realism:** service descriptions in plain business Indonesian; city and province only for
  the address; opening hours in WIB; any indicative rates in rupiah marked as examples.
- **Labelling:** a persistent line in the header or footer on every page ("Demonstration site
  by RYDESON. The company shown is fictional."), and the same in page metadata and the README.
- **Simulated:** inquiry delivery (the form validates and confirms, but sends nothing outside
  the demo; say so on the confirmation page), email addresses at `example.com`, phone numbers
  in an obviously non-dialable pattern, no map pin on a real street address.
- **Not included:** client logos, testimonials, team photos, certifications, statistics.
  Fictional or not, these read as claims; leave them out or show the section as an honest
  empty state.
- **Reset:** content is in the repository, so a rebuild is the reset. Nothing accumulates.

## Design direction notes

The reader is a busy person on a phone deciding in under a minute whether to keep reading. That
implies a first screen that says what the company does in words, a comfortable body size, a
long-form measure, few elements per view, and a contact action that is always one step away
without being a sticky banner.

What makes this type look generic: the centred hero with a stock photo, three icon cards, a
statistics strip, a testimonial carousel and a call-to-action band. See the "What to avoid"
table in `docs/design-system/principles.md`. Let the fictional company's actual content decide
the sections: a route table for a forwarder says more than three feature cards.

Staying on RYDESON tokens with its own character: keep the typeface, neutrals and spacing; take
identity from the layout archetype (document-like pages, visible structure) and one signature
element tied to the business, such as a service-area table. It must not be mistaken for
`apps/website`. A distinct palette or typeface is allowed only if the PRD states the demo
carries a fictional client brand (`.claude/rules/design-system.md`).

## Risks and traps

- **The demo looks like the RYDESON site with the name changed.** Decide the difference in the
  UI plan before building.
- **Invented credibility.** Fake clients, years in business and numbers undermine the point of
  the demo and breach `docs/company/identity.md` in spirit.
- **Speed lost to images and fonts.** Unsized images, too many font weights and a client-side
  framework for a menu are the usual causes. Measure against the targets in
  `.claude/rules/frontend-conventions.md`.
- **Form abuse.** An open form without rate limiting, server validation and a bot check becomes
  a spam relay the moment it sends email.
- **"Easy to update" claimed but not shown.** If adding a service needs a component change, the
  claim is false. Test it by adding one.
- **Half-translated pages** when bilingual scope is added late.
- **Accessibility treated as a final check** rather than part of the design: heading order,
  focus, contrast, form errors in words.

## Scope for a first demonstrable version

In scope:

- Home, about, services overview, service detail pages, contact, inquiry-sent, 404.
- Services and company facts as validated content files.
- Inquiry form with server-side validation and a simulated send.
- Responsive at 360, 768, 1024 and 1440; SEO basics; sitemap.
- Demo labelling on every page.

Explicitly out of scope:

- CMS with a browser editor, user accounts, admin area.
- Blog or news, careers, multi-location pages.
- Real email delivery, analytics, chat widgets, maps embedding.
- A second language, unless discovery makes it a requirement.

## Questions to settle in discovery

1. Which fictional industry and company profile? It decides the content, and the content
   decides the sections.
2. Indonesian only, or Indonesian and English from the start?
3. Does the demo carry a fictional client brand (own accent, possibly own typeface), or stay
   fully on RYDESON tokens?
4. What should the inquiry form do in the demo: confirm only, or store submissions somewhere
   visible to show the full path?
5. Is "easy content updates" shown through files in the repository, or does the demo need a
   browser-based editor?
6. Static-only hosting, or is a small server for the form acceptable?
7. Are news or articles needed to make the demo convincing, or is that a later version?
