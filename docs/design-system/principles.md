# Design principles

The aim is interfaces that look made on purpose, by people who understood the product — not
assembled from defaults.

## The direction for RYDESON's own surfaces

Two directions are in use, and they share the brand, the typeface and the token layer.
**Panggung** carries every page except the home page. **Etalase** carries the home page. The
earlier "precise, calm, structural" direction (navy and white, light headlines, hairlines,
numbered sections) was rejected as flat and applies to nothing; do not restore it.

### Panggung — a stage for real work

The owner chose this direction on 2026-11-30 from four options.

- **Built work is the imagery.** Screens of applications RYDESON has built carry the page:
  fanned in the hero, toured in a frame, set on catalog cards. No stock photographs, no
  illustrations of products that do not exist, no mock-ups posing as screenshots.
- **Light, soft and layered.** A paper ground with slow pastel washes of the brand colours.
  Content sits on white surfaces with large radii and navy-tinted shadows at three heights:
  rest, raised, stage. Frosted glass is for chrome that floats over the page (the navigation,
  small notes), never for content.
- **Titles are heavy and tight.** Nunito Sans at weight 800 with slightly negative tracking;
  body text at regular weight. A small bold kicker may name a section. No uppercase tracked
  labels, no numbered eyebrows.
- **Colour comes in moments.** Navy carries text and the main action. The brand colours run
  together, cyan through blue to purple, in a few named places: the turning word in the home
  headline, number tiles, the service panels, the closing band. Where text sits on the cyan
  end, cyan is deepened first (see [tokens.md](tokens.md)).
- **Motion is part of the identity, and it has rules.** Three kinds are used: ambient (the
  washes, a slow glow), demonstrative (the turning word, the screen tour, the catalog rail,
  the stage) and responsive (hover lift, a band of light across a button, sections rising as
  they scroll in). Every loop stops under `prefers-reduced-motion` and under the pause control
  in the footer; loops that carry content also pause on hover and focus; nothing can be
  reached only through motion.
- **One dark panel per view opens or closes it.** The inner-page header and the closing
  invitation are dark, rounded panels on the light page. There are no full-bleed dark bands.

### Etalase — a shop window you are invited to touch

The owner chose this direction for the landing page on 2026-12-03, from three options, while
keeping Panggung for the catalog and the rest of the site. Where Panggung shows the work,
Etalase hands it over: the page opens by giving the visitor something to use.

- **The miniature is the argument.** A working piece of a built application — the Takar POS
  checkout, in a tablet frame — sits in the hero. Tap a product, the order builds, "Pay"
  confirms a saved sale. It is the one place on the site that carries real client JavaScript,
  and it reads as a plain picture of a cashier screen when that script is absent.
- **Solid blocks, not a gradient stage.** A navy slab runs off the right of the hero (and
  becomes a full-width block with a rounded top on narrow screens); the shelf's lead card and
  the closing invitation are flat navy. The brand gradient belongs to Panggung and is not used
  here.
- **Buttons are objects.** Each sits on a solid bottom edge under a soft drop shadow and
  travels down when pressed, flattening the edge. Three variants: filled blue, white outline,
  and cyan on navy. Corners are softened rectangles; Panggung's pills do not appear.
- **Every card carries its own evidence**, never an icon standing in for it: a real screen
  leaning out of a corner, a week of sales as bars, an automation as three steps ending on
  navy, a consultation as the questions it starts from.
- **Round photographs with thick white rings** overlap the tablet's corners, so the frame
  belongs to a shop rather than to a product page.
- **Numbers are allowed to be huge.** The four process steps sit on one white panel under blue
  numerals large enough to be the landmark of each column.
- **Simulated data says so, in the interface.** The miniature's products, prices and the bar
  chart are the fictional shop "Kopi Sudut Pagi"; the panel is labelled "Simulated data" and
  the chart's caption names its source.

Portfolio applications each get their own direction, chosen for that product's users, while
keeping RYDESON's typeface, neutrals and spacing unless the spec gives the product a distinct
identity. The website's direction is not a template for them.

## What to avoid

These are the marks of a generated interface. Each has a replacement. The first seven rows hold
for every RYDESON surface; the last six describe how the website's two directions stay
deliberate.

| Avoid                                                                                                     | Do instead                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The standard landing page: centred hero, three feature cards, stats strip, testimonial carousel, CTA band | Let the content decide the sections. Ask what this page must make the reader understand, in what order.                                                 |
| A card grid for every list                                                                                | Choose the form the content has: a table for comparable items, a numbered list for a sequence, prose for an argument, a definition list for attributes. |
| Huge headlines with no hierarchy beneath                                                                  | A clear scale: one dominant element per view, then two or three steps down.                                                                             |
| Icons as bullet decoration; stock illustrations                                                           | An icon only where it labels an action or distinguishes a category. Otherwise none.                                                                     |
| Arbitrary spacing and one-off colours                                                                     | The spacing scale and tokens.                                                                                                                           |
| Placeholder copy, invented numbers, fake testimonials                                                     | Real copy, or an honest "not yet available".                                                                                                            |
| Everything centred                                                                                        | Left-aligned text on a grid; centre only short, isolated statements.                                                                                    |
| Flat pages carried by type alone; hairline rows where an object would read better                         | Real screens, depth and surfaces. Hairlines only inside a surface, to separate rows of one list.                                                        |
| Gradients as a wash over everything                                                                       | The brand gradient in the named moments only, with the cyan end deepened under text. Etalase uses no gradient at all.                                   |
| Mixing the two website directions in one block: a pill button on the home page, a chunky edge elsewhere   | Pick the direction from the page, not from the component shelf. A block that needs the other look probably belongs on the other page.                   |
| Glass, glow and blur on content                                                                           | Glass for floating chrome only. Washes stay behind the content and never carry meaning.                                                                 |
| Motion that cannot be stopped, or that hides content until it runs                                        | Loops that pause on hover and focus, stop under reduced motion and the footer control, and leave everything visible when they are off.                  |
| Uppercase tracked labels and numbered eyebrows above every heading                                        | A heading that says the thing. A number only where the content is a real sequence.                                                                      |

## The design workflow

Follow this before building any interface. Steps 1–6 produce a short written UI plan; nothing is
implemented until it exists.

1. **Understand the product and its users.** Who uses this, where, how often, with what goal,
   under what pressure? A cashier at a counter and an owner reading a monthly report need
   different interfaces.
2. **Identify the primary journey.** The one path that must be effortless. Design that first;
   everything else is secondary.
3. **Review the design system.** Read this file, [tokens.md](tokens.md), and
   [../brand/brand-guidelines.md](../brand/brand-guidelines.md). For the website, also
   [website-patterns.md](website-patterns.md).
4. **Define the visual direction.** Three or four sentences: the character, the density, how
   colour is used, what the typographic hierarchy is, and one thing that makes this product
   recognisable. Name what it deliberately does not do.
5. **Establish page structure and component hierarchy.** For each screen: its purpose, the
   content in priority order, the layout at mobile and desktop, and the components it needs.
   List every state (loading, empty, error, success, permission).
6. **Review the plan** against the product goal and the "avoid" table before writing code.
   For a new application, show it to the user.
7. **Implement.**
8. **Evaluate the result** against the direction from step 4 — by looking at it, at mobile and
   desktop widths, in every state. Compiling is not evidence of quality.

## Density and audience

- **Marketing and content pages** — generous vertical rhythm, long-form readable measure,
  few elements per view.
- **Operational tools** (POS, internal systems) — dense, fast, keyboard-friendly; large touch
  targets where used on tablets; information visible without scrolling.
- **Analytical tools** (dashboards) — data first. Chart colours come from a defined sequence,
  numbers are tabular, and every chart answers a stated question.

## Accessibility is part of the design

WCAG 2.2 AA is the floor, checked during design: contrast, focus order, target size, text that
survives 200% zoom, and no meaning carried by colour alone. Rules are in
`.claude/rules/frontend-conventions.md`.

## External references

Two external skill packs were evaluated (see ADR 0004). Their useful guidance is folded into
RYDESON's own skills and rules. Where any external recommendation conflicts with this document
or the brand guidelines, this document wins.
