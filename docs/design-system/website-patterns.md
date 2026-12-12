# Website patterns

The patterns used by `apps/website`, with the tokens in [tokens.md](tokens.md). Reuse them
before inventing a new one; add a pattern here when a new one is introduced.

Two directions from [principles.md](principles.md) are in use:

| Direction    | Where                           | Shape and action                                                                  |
| ------------ | ------------------------------- | --------------------------------------------------------------------------------- |
| **Panggung** | Every page except the home page | `rounded-card` / `rounded-panel` surfaces, round pill buttons, the brand gradient |
| **Etalase**  | The home page only              | Navy slabs and blocks, chunky buttons with a solid bottom edge, no gradient       |

Everything below applies to both unless a section says otherwise. The design boards the owner
chose from are kept in `apps/website/docs/design-reference/`.

## Page skeleton

| Region       | Treatment                                                                                                                                                                               |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backdrop     | Paper ground with five pastel washes that drift slowly behind every page. Decorative, hidden from assistive technology. Component: `Backdrop.astro`.                                    |
| Header       | A frosted pill that floats at the top and stays in reach while scrolling: logo, navigation, language switch, one navy action. Below 1024 px the navigation is a native disclosure menu. |
| Page header  | Inner pages open with a dark rounded panel: `h1`, lead, an optional drawing beside it and an optional index under it. Component: `PageHeader.astro`.                                    |
| Body         | Content on the paper ground, or on white surfaces (`rounded-card` or `rounded-panel`, `shadow-rest`) where a block needs to read as one object.                                         |
| Closing band | A dark rounded panel whose gradient moves slowly, with the invitation to get in touch and the Instagram link. Component: `CtaBand.astro`.                                               |
| Footer       | A white panel with the logo, tagline and three link lists. Below it: the copyright line and the control that pauses all animation.                                                      |

Content width is the `shell` utility: 80 rem maximum, 20 px gutters, 40 px from 768 px up.

## Typography in use

| Role                 | Classes                                                  |
| -------------------- | -------------------------------------------------------- |
| Home title (`h1`)    | `title-hero`                                             |
| Page title (`h1`)    | `title-page`                                             |
| Section title (`h2`) | `title-section`                                          |
| Item title (`h3`)    | `text-xl` to `text-3xl`, `font-extrabold tracking-tight` |
| Lead                 | `text-lg` (often `md:text-xl`), `text-ink-muted`         |
| Body                 | Base size, `text-ink-muted` for supporting text          |
| Kicker               | The `label` utility: 14 px, weight 800, sentence case    |

Titles are weight 800 with `tracking-display`; everything else stays at body weight. A kicker
names a section on inner pages; the home page has none.

## Elevation and shape

| Token             | Use                                                |
| ----------------- | -------------------------------------------------- |
| `shadow-rest`     | Surfaces at rest: cards, the header pill, chips    |
| `shadow-raised`   | Hovered cards, menus, floating controls            |
| `shadow-stage`    | Things on show: screens in frames, the dark panels |
| `rounded-control` | Inputs, small rows, and Etalase buttons            |
| `rounded-tile`    | Small surfaces inside the tablet frame (Etalase)   |
| `rounded-card`    | Cards; large panels below 768 px                   |
| `rounded-panel`   | Large panels from 768 px; the tablet frame         |
| `rounded-block`   | The closing navy block on the home page (Etalase)  |
| `rounded-slab`    | The navy slab behind the hero (Etalase)            |
| `rounded-full`    | Panggung buttons, chips, tags, round controls      |

## Home page (Etalase)

| Section        | Pattern                                                                                                                                                                    | Component                    |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Hero           | Headline, lead and two chunky buttons on paper; a navy slab behind the right of the page (`rounded-slab` on its left side) carrying the miniature cashier.                 | `home/EtalaseHero.astro`     |
| Mini cashier   | A tablet frame holding a working piece of the Takar POS checkout: photographed product tiles, an order tray, "Pay" and "New order". Round photographs overlap its corners. | `home/kasir/MiniKasir.astro` |
| Services       | A bento grid: two wide cards (7 of 12 columns) and two narrow ones (5), each with its own visual — a real screen leaning out of the corner, bars, a flow, rotated slips.   | `home/ServiceBento.astro`    |
| Way of working | Four numbered steps (a real sequence) on one white panel, under blue numerals set far larger than the text beside them.                                                    | `home/ProcessPanel.astro`    |
| Project shelf  | A large navy card for the application that can be tried, a smaller white card for the other built one, and a dashed list of the ones that are only planned.                | `home/ProjectShelf.astro`    |
| Closing        | One solid navy block with the page's softest corners (`rounded-block`), a cyan chunky button and the Instagram link.                                                       | `home/ContactBlock.astro`    |

The application put forward is chosen by `getShowcaseProject()` in `src/lib/content.ts`: the
first featured entry with a verified demo and at least two screenshots that carry a `label` and
a `caption`. Its first screen goes on the development card and its last on the shelf. With no
such entry the hero drops its demo button and the shelf shows only the side column.

The miniature's menu, prices and the chart's week come from `src/data/demo-shop.ts`: simulated
data for the fictional shop "Kopi Sudut Pagi", matching the Takar POS demo catalogue. The panel
carries a "Simulated data" chip, the hero's fine print names the shop as fictional, and the
chart's caption names its source.

## Catalog page

| Section | Pattern                                                                                                                                                                 | Component                    |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Stage   | One application faces the visitor and the others stand turned at its sides. Arrows, dots, the side cards and the arrow keys move through them.                          | `catalog/CatalogStage.astro` |
| Card    | Status, name, summary, classification, actions, then the first real screenshot. A planned entry says it is not built; a built entry without screenshots shows the mark. | `catalog/StageCard.astro`    |
| List    | A table of every entry (name, status, demo, category, project type) with the category filter above it.                                                                  | `ProjectsView.astro`         |
| Legend  | Two definition lists on one white surface.                                                                                                                              | `ProjectsView.astro`         |

## Forms of content

| Content                         | Form                                                     | Where                |
| ------------------------------- | -------------------------------------------------------- | -------------------- |
| Service detail                  | White panel: problems and outcomes left, offerings right | Services             |
| Principles, legends, logo notes | Definition lists                                         | About, Projects      |
| Project facts                   | Definition list on a white card, sticky on wide screens  | Project detail       |
| Screenshots                     | Each in a white frame with `shadow-stage`                | Project detail, home |
| After sending a message         | Three numbered steps (a real sequence)                   | Contact              |

Hairlines separate rows inside one list. They do not divide the page.

## Components

| Component                      | Purpose                                                            |
| ------------------------------ | ------------------------------------------------------------------ |
| `Backdrop.astro`               | The drifting washes behind every page                              |
| `Logo.astro`                   | Mark image plus live-text wordmark                                 |
| `Header.astro`, `Footer.astro` | Site chrome; the footer holds the pause control                    |
| `PageHeader.astro`             | Inner-page opening panel (Panggung)                                |
| `CtaBand.astro`                | Closing invitation on every page but the home page (Panggung)      |
| `ProcessSteps.astro`           | The four-step way of working, Panggung form (services page)        |
| `home/ProcessPanel.astro`      | The same four steps, Etalase form (home page)                      |
| `home/kasir/*`                 | The miniature cashier: frame, product board, order tray            |
| `home/bento/*`                 | The service cards' own visuals: bars, flow, slips                  |
| `ProjectActions.astro`         | "View details" and "Live demo"; states plainly when no demo exists |
| `StatusTag.astro`              | Development status; label always shown, colour only reinforces     |
| `InquiryForm.astro`            | Contact form with inline errors and announced outcome              |
| `FloatingActions.astro`        | Back to top, and the contact channels                              |

## Actions

| Class                             | Direction | Use                                                            |
| --------------------------------- | --------- | -------------------------------------------------------------- |
| `btn btn-primary`                 | Panggung  | Main action on light surfaces (navy pill)                      |
| `btn btn-outline`                 | Panggung  | Secondary action on light surfaces (white pill, with shadow)   |
| `btn btn-inverse`                 | Panggung  | Main action on a dark panel (white pill)                       |
| `btn btn-chunky btn-chunky-blue`  | Etalase   | Main action on light surfaces                                  |
| `btn btn-chunky btn-chunky-white` | Etalase   | Secondary action on light surfaces                             |
| `btn btn-chunky btn-chunky-cyan`  | Etalase   | Main action on a navy block. Cyan never carries text on white. |
| `btn-lg`                          | Both      | Added to a button that leads a section                         |
| `link-strong`                     | Both      | Onward text link, bold and underlined                          |

One primary action per view. Minimum target height 44 px. A chunky button's bottom edge is
`--web-edge-width` of a darker shade of its own colour; pressing translates it down by exactly
that height and removes the edge.

## Motion

| Motion                                  | Kind       | Stops when                                                                  |
| --------------------------------------- | ---------- | --------------------------------------------------------------------------- |
| Backdrop washes, panel glows, band      | Ambient    | Reduced motion; the pause control                                           |
| Sections rising on scroll (`reveal`)    | Responsive | Reduced motion; the pause control; browsers without scroll-driven animation |
| Hover lift, button light, stage turning | Responsive | Reduced motion shortens them to nothing                                     |
| Chunky button press (Etalase)           | Responsive | Reduced motion shortens it to nothing; the button still works               |

The pause control is the button in the footer. It sets `data-motion="off"` on `<html>` and
remembers the choice in `localStorage` under `rydeson:motion`. Content is complete with motion
off: every heading and section is laid out in place, the catalog stage shows its front card,
and the miniature cashier stays fully usable.

## States

- **Catalog filter** — buttons with `aria-pressed`; the result count is a live region; the
  filter is reflected in the URL (`?category=`). Without JavaScript, all entries are listed and
  the filter is hidden.
- **Catalog stage** — without JavaScript, or below 960 px, the cards form a row that scrolls
  sideways and the controls are hidden. On the stage only the front card can be read and used.
- **Mini cashier** — server-rendered with an opening order, so the panel is a readable picture
  of a checkout screen before its script runs. The script lays a button over each product tile,
  reveals "Pay", "Clear" and the tap hint, and turns the order tray into an `aria-live` region;
  with no script none of those appear and a note says the panel is a static view. Pressing
  "Pay" replaces the tray with the saved-sale message and moves focus to "New order"; emptying
  the order returns focus to the first tile. One tile accepts at most nine.
- **Form** — field errors appear under the field and focus moves to the first invalid field;
  delivery errors appear in an alert below the form; success replaces the form with a status
  message that receives focus.
- **No demo** — plain text "Demo not yet available", never a disabled button.
- **No screenshots** — a sentence saying they will be added once the application is built.

## Languages

Every string comes from `src/i18n/` or a bilingual content field. Paths are translated
(`routes` in `src/i18n/index.ts`). The language switch links to the same page in the other
language.
