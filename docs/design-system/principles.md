# Design principles

The aim is interfaces that look made on purpose, by people who understood the product — not
assembled from defaults.

## The direction for RYDESON's own surfaces

One direction carries the website and Takar POS since 2026-12-25, when the owner replaced the
two light directions ("Panggung" and "Etalase") with the Claude Design canvas "RYDESON website
redesign". The canvas is the reference: its pages "foundation", "chrome", "home", "about",
"services", "projects", "detail" and "contact" show every component and state. Do not restore
the light directions.

- **A dark workshop, lit by one colour.** Pages sit on near-black navy grounds with panels one
  step lighter. Cyan is the only action colour: the primary button, the bar under the current
  page, the focus ring. Everything else is text, hairlines and the screens of built work.
- **A visible frame.** Content lives in a 1200 px column between two hairline edges, and each
  section opens with a hairline across the page. The frame gives long pages a rhythm without
  cards around every block.
- **Built work is the imagery.** Screens of applications RYDESON has built, and simple
  drawings of the systems behind them, carry the page. No stock photographs, no illustrations
  of products that do not exist.
- **Type does the hierarchy.** Instrument Sans at weight 600 with tight tracking for headlines,
  in four steps (86, 64, 58, 30 px); 20 px leads in muted text; 17 px body. No uppercase tracked
  labels, no numbered eyebrows; a number appears only where the content is a sequence.
- **The fold is the motif.** The background pattern is made of right triangles cut at the 45
  degree angle of the logo's fold. It gathers in a corner of a page hero or a closing band and
  fades out; it never sits behind text that must be read.
- **Fictional data says so.** Every screen that shows demo content carries a lilac "Fictional
  data" tag inside the screen itself.
- **Motion is small and stoppable.** A few pulsing triangles, a slow marquee of the kinds of
  system RYDESON builds, a flowing line in a system drawing. Every loop stops under
  `prefers-reduced-motion` and under "Pause animation" in the footer; nothing is reachable only
  through motion.

Portfolio applications each get their own direction, chosen for that product's users. Takar POS
follows this foundation with denser spacing for the counter; Rydesea keeps its own palette on
its dashboard and uses this foundation on its landing page.

## What to avoid

These are the marks of a generated interface. Each has a replacement.

| Avoid                                                                                                     | Do instead                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The standard landing page: centred hero, three feature cards, stats strip, testimonial carousel, CTA band | Let the content decide the sections. Ask what this page must make the reader understand, in what order.                                                 |
| A card grid for every list                                                                                | Choose the form the content has: a table for comparable items, a numbered list for a sequence, prose for an argument, a definition list for attributes. |
| Huge headlines with no hierarchy beneath                                                                  | A clear scale: one dominant element per view, then two or three steps down.                                                                             |
| Icons as bullet decoration; stock illustrations                                                           | An icon only where it labels an action or distinguishes a category. Otherwise none.                                                                     |
| Arbitrary spacing and one-off colours                                                                     | The spacing scale and tokens.                                                                                                                           |
| Placeholder copy, invented numbers, fake testimonials                                                     | Real copy, or an honest "not yet available".                                                                                                            |
| Everything centred                                                                                        | Left-aligned text on a grid; centre only short, isolated statements.                                                                                    |
| Cards around every block                                                                                  | The frame and hairlines carry the structure. A panel only where an object needs a surface: a form, a screen, a menu.                                    |
| Gradients as a wash over everything                                                                       | The brand gradient stays on the logo. Interfaces use flat grounds and one action colour.                                                                |
| Glass, glow and blur on content                                                                           | Flat panels with hairlines. The pattern stays in corners and never carries meaning.                                                                     |
| Motion that cannot be stopped, or that hides content until it runs                                        | Loops that stop under reduced motion and the footer control, and leave everything visible when they are off.                                            |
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
