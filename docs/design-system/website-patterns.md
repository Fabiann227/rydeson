# Website patterns

The patterns used by `apps/website`, with the tokens in [tokens.md](tokens.md) and the reasoning
in [principles.md](principles.md). Reuse them before inventing a new one; add a pattern here
when a new one is introduced.

> **Revision, 2026-12-25.** One dark foundation replaces the two light directions ("Panggung"
> on inner pages, "Etalase" on the home page) and every pattern they had: the drifting
> backdrop, the floating header pill, the gradient panels, chunky buttons and the catalog
> stage. The reference is the Claude Design canvas "RYDESON website redesign" (pages
> foundation, chrome, home, about, services, projects, detail, contact). The boards of the
> retired directions stay in `apps/website/docs/design-reference/` as history.

## Page skeleton

| Region       | Treatment                                                                                                                                                                                                                                                                            | Component          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------ |
| Skip link    | First focusable element; hidden above the page until it receives focus, then shown as a primary button.                                                                                                                                                                              | `Base.astro`       |
| Header       | A panel bar with a bottom hairline, 55 px tall, 71 px from 1024 px: logo, navigation, language link, one primary action. The current page has a 3 px cyan bar under it. Below 1024 px the navigation is a native disclosure ("Menu" / "Close") that opens a sheet; Escape closes it. | `Header.astro`     |
| Page header  | Inner pages open on the ground with the triangle pattern gathered in the top right: `h1.h-page` and a lead.                                                                                                                                                                          | `PageHeader.astro` |
| Bands        | Each section is a `band`: a hairline across the page and content inside the `frame`.                                                                                                                                                                                                 | `global.css`       |
| Closing band | Centred invitation over the closing pattern, a large primary button to the contact page, and the Instagram and email links.                                                                                                                                                          | `CtaBand.astro`    |
| Footer       | `ground-deep`: logo, description and tagline, then the page list, the services and the channels (four columns from 1024 px, three under the brand block at 768 px). The legal row holds the copyright, the motion control and "Back to top".                                         | `Footer.astro`     |

The `frame` is a 1200 px column (`--container-frame`) with 20 px gutters, 40 px from 768 px, and
a hairline on each side from 768 px. Content never crosses those edges; the pattern and the
section hairlines do.

## Typography in use

| Role                 | Class             | Size (desktop / phone) |
| -------------------- | ----------------- | ---------------------- |
| Home title (`h1`)    | `h-display`       | up to 86 / 43 px       |
| Page title (`h1`)    | `h-page`          | 64 / 38 px             |
| Section title (`h2`) | `h-section`       | 58 / 31 px             |
| Item title (`h3`)    | `h-item`          | 30 / 25 px             |
| Lead                 | `lead`            | 20 px, `ink-muted`     |
| Body                 | base              | 17 px                  |
| Small and captions   | `text-small`      | 15 px                  |
| Wordmark             | `Logo.astro` only | Nunito Sans 300        |

Headings are Instrument Sans 600 with tight tracking and balanced wrapping. The home headline is
capped at 74 px so it fits its column. There are no uppercase labels or eyebrows above
headings; a number appears only where the content is a sequence (the four project steps).

## Surfaces and shape

| Surface      | Token                    | Use                                                         |
| ------------ | ------------------------ | ----------------------------------------------------------- |
| Ground       | `ground`                 | The page                                                    |
| Deep ground  | `ground-deep`            | The footer, quiet blocks (values, logo meaning)             |
| Panel        | `panel` / `panel-raised` | The header, cards, the console, framed screens              |
| Hover        | `panel-hover`            | Rows and cards under the pointer                            |
| Hairline     | `line` / `line-strong`   | Section edges, the frame, rows inside one list              |
| Control edge | `line-control`           | Inputs and secondary buttons (3:1 or more against `ground`) |

Radii: `rounded-md` (10 px) on buttons and inputs, `rounded-lg` (14 px) on cards and framed
screens, `rounded-xl` (18 px) on large panels such as the console, the industries block, the
service cards and drawing stages. Surfaces carry no drop shadows; a surface is set apart by its
own colour and a hairline. Glows appear only inside drawings, such as the lit layer of the
system stack.

## Actions

| Class               | Use                                                                   |
| ------------------- | --------------------------------------------------------------------- |
| `btn btn-primary`   | The main action of a view: cyan with `on-accent` text                 |
| `btn btn-secondary` | A second action: transparent with a `line-control` edge               |
| `btn-lg` / `btn-sm` | 54 px for the closing band and the form; 44 px for the header action  |
| `link-action`       | An onward text link in `link` cyan, underlined                        |
| `link-plain`        | A link inside running text or a list that reads as text until hovered |

Buttons are 48 px tall by default, with a 10 px radius. One primary action per view. Focus is a
3 px cyan outline 3 px outside the element, everywhere.

## Home page

| Section            | Pattern                                                                                                                                                                   | Component                              |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- |
| Hero               | Headline whose second half is set in cyan, lead, primary and secondary buttons. Beside it from 1200 px (below it on smaller screens) the system stack on a lattice floor. | `home/HomeHero`, `home/HeroLattice`    |
| System stack       | One system drawn as four layers (website, web app, automation, data). One layer is lit at a time; the buttons choose it and a sentence says what happens there.           | `home/SystemStack`                     |
| Marquee            | A slow line of the kinds of system RYDESON builds. Not client logos.                                                                                                      | `home/SystemMarquee`                   |
| Build console      | "See how we build it": pick an example request and follow it from plan to wireframe to result while the four project steps tick off. Every example is fictional.          | `home/BuildConsole`, `home/drawings/*` |
| What changes       | Four pairs of "today" and "after", as a list.                                                                                                                             | `home/ChangesTable`                    |
| Services           | The four services from the YAML collection, wide and narrow cards alternating, each with a framed real screenshot or a drawing.                                           | `home/ServiceCards`                    |
| Industries         | Four kinds of business as tabs: the situation, what RYDESON builds, the aim, and a framed screen. Shared with the services page.                                          | `UseCases.astro`                       |
| How a project runs | The four steps, numbered, each with what the client receives.                                                                                                             | `home/ProjectSteps`                    |
| Common questions   | Native disclosures, the first one open.                                                                                                                                   | `home/HomeFaq`                         |
| Closing            | The shared closing band.                                                                                                                                                  | `CtaBand.astro`                        |

## Inner pages

| Page           | Sections                                                                                                                                                                                               | Components                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------- |
| About          | Page header; three philosophy statements; vision and mission; values as a definition list beside the meaning of the logo; the portfolio and its statuses, linking to each project.                     | `AboutView`, `about/LogoMeaning`, `about/PortfolioStatus` |
| Services       | Page header with an index of the four services; one section per service (summary, outcomes, sub-services as disclosures, a drawing); the industries block; the four steps with "You receive"; closing. | `ServicesView`, `services/*`, `UseCases.astro`            |
| Catalog        | Page header with the count from the collection; the built-applications browser; the full list with filters; the legend.                                                                                | `ProjectsView`, `catalog/*`                               |
| Project detail | Status and category, framed screenshots, an overview card (sticky on wide screens, first on phones), the actions; the miniature cashier on the Takar POS page.                                         | `ProjectDetailView`, `catalog/*`, `cashier/*`             |
| Contact        | Page header; the form beside what happens after sending (a numbered list) and the channels from `site.ts`.                                                                                             | `ContactView`, `InquiryForm`, `contact/*`                 |
| Messages       | Sent, not sent and 404 share one layout: pattern, title, body, one action, optional channels.                                                                                                          | `MessageView`                                             |

## Screens and drawings

- Every screen of an application sits in a frame with a title bar naming the screen and the
  lilac "Fictional data" tag (`catalog/ScreenFrame`, `home/ScreenPanel`). The website's own
  entry uses the neutral note instead, because it shows no demo data.
- Real catalog screenshots are used wherever RYDESON has built that kind of system. Where the
  work is a process, a drawing of an example stands in, framed and tagged the same way. No
  stock photographs.
- The menu, prices and shop name in the miniature cashier and the drawings come from
  `src/data/demo-shop.ts`: the fictional "Kopi Sudut Pagi", matching the Takar POS demo
  catalogue.

## Components

| Component                      | Purpose                                                                  |
| ------------------------------ | ------------------------------------------------------------------------ |
| `Logo.astro`                   | Upright mark image plus the live-text wordmark                           |
| `Header.astro`, `Footer.astro` | Site chrome; the footer holds the motion control                         |
| `Pattern.astro`                | The triangle pattern, `hero` or `closing`, from a seed                   |
| `PageHeader.astro`             | Inner-page opening                                                       |
| `CtaBand.astro`                | Closing invitation on every page                                         |
| `UseCases.astro`               | Industries tabs, on the home and services pages                          |
| `StatusTag.astro`              | Development status: a shape per status plus the label, never colour only |
| `ProjectActions.astro`         | "View details" and "Live demo"; says plainly when no demo exists         |
| `InquiryForm.astro`            | Contact form, with `contact/FormField` and `contact/inquiry-form.ts`     |
| `cashier/*`                    | The miniature cashier: frame, product board, order tray                  |
| `catalog/*`                    | App browser, list and filters, legend, screen frame, overview card       |
| `home/*`                       | The home page sections and the drawings of example screens               |
| `services/*`                   | Service index, sections, drawings, process list                          |

## Motion

| Motion                               | Kind       | Stops when                                                     |
| ------------------------------------ | ---------- | -------------------------------------------------------------- |
| Pulsing triangles in the pattern     | Ambient    | Reduced motion; the pause control                              |
| Marquee                              | Ambient    | Reduced motion; the pause control. It then wraps in place      |
| System stack stepping through layers | Ambient    | Reduced motion; the pause control; pointer or focus on it; use |
| Console build                        | Responsive | Reduced motion and the pause control jump it to the result     |
| Flowing and scanning lines           | Ambient    | Reduced motion; the pause control                              |

The pause control in the footer sets `data-motion="off"` on `<html>` and remembers the choice in
`localStorage` under `rydeson:motion`; its label switches between "Pause animation" and "Play
animation". Content is complete with motion off.

## States

- **Header menu**: a native `<details>`. The sheet marks the current page with a short cyan bar.
- **Catalog filters**: buttons with `aria-pressed`, grouped by category, type and status; the
  result count is a live region and the filters are kept in the URL
  (`?category=&type=&status=`). With nothing matching, an empty state offers to show every
  application. Without JavaScript all entries are listed and the filters are hidden.
- **App browser**: toggle buttons pick the application and the screen. Without JavaScript every
  application is shown in turn with its first screen.
- **Industries tabs**: without JavaScript all four panels follow one another, each under its own
  heading, and the tab buttons stay hidden.
- **Console**: without JavaScript the first example shows finished and the controls stay hidden.
- **Miniature cashier**: server-rendered with an opening order. The script turns the tiles into
  buttons and the tray into a live region. "Pay" shows the saved sale and moves focus to "New
  order"; emptying the order returns focus to the first tile. One tile accepts at most nine.
- **Form**: browser validation without JavaScript; with it, errors under each field plus a
  summary above the form, and focus on the first invalid field. Sending disables the button. A
  failed delivery keeps what was typed and offers the other channels. Without JavaScript a
  successful post goes to the sent page, and a rate limit or delivery failure to the not-sent
  page (`routes.contactNotSent`).
- **No demo**: plain text "Demo not yet available", never a disabled button.
- **No screenshots**: a sentence saying so; for planned entries, that they follow once the
  application is built.

## Languages

Every string comes from `src/i18n/` or a bilingual content field; `en.ts` and `id.ts` carry the
same keys. Paths are translated (`routes` in `src/i18n/index.ts`). The language link goes to the
same page in the other language.
