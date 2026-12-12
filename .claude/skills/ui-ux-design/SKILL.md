---
name: ui-ux-design
description: 'Produces the written UI plan for an application or screen before any interface code (lifecycle phase 4): users and context, primary journey, a specific visual direction, layout forms chosen from the content, type and density, per-screen states and responsive behaviour. Use for "design the UI", "plan the screens", "visual direction", or before building any new interface.'
---

# UI/UX design

## Purpose

Decide what the interface is, on purpose, before it is built. The plan turns the eight-step
design workflow in `docs/design-system/principles.md` into decisions specific enough that two
developers would build recognisably the same product, and that the result can later be judged
against them. Generic interfaces come from skipping these decisions, not from lack of skill
in CSS.

## When to use

- Phase 4 of a new application; a new screen or a redesign in an existing app.
- Any time the next step would otherwise be "start writing components".

Do not use it to build (use `frontend-development`), to audit something built (use
`frontend-quality-review`), or to change tokens (use `design-system-management`).

## Inputs

- `docs/products/<app>/02-prd.md` (roles, flows, FRs) and `03-architecture.md` (stack, API).
- `docs/design-system/principles.md`, `docs/design-system/tokens.md`,
  `docs/brand/brand-guidelines.md`, `.claude/rules/design-system.md`.
- For `apps/website`: `docs/design-system/website-patterns.md`.
- The matching blueprint in `templates/blueprints/`.
- The real content: field names, sample records from the demo-data plan, actual copy lengths.
  A layout planned without the content is a guess.

## Workflow

1. **Characterise each user's context of use.** For every role, one row: where they are
   (counter, desk, phone on site); device and input (touch tablet, keyboard, mouse); how often
   and how long (200 times a day for 20 seconds, or once a month for 20 minutes); what they
   are doing at the same time; what a mistake costs. Then write the consequence for the
   interface in a clause each: "standing, one hand, repeated all day → large targets, no
   scrolling during a sale, no confirmation dialogs on the happy path". If a row has no
   consequence, the characterisation is too vague.

2. **Choose the primary journey.** The one that is performed most often by the primary role,
   or that the product is judged on. Tests: if only one journey could be excellent, which one
   makes the product worth using? Which one would a visitor try first in the demo? Write it
   as steps with a budget (interactions, or seconds). Every other screen is designed after it
   and may not make it slower. The home screen after sign-in is the start of this journey,
   not a dashboard of cards unless the journey is reading a dashboard.

3. **Classify the product** as marketing, operational or analytical ("Density and audience"
   in principles.md). Mixed products are classified per area: a POS has an operational sale
   screen and an analytical report screen. The class sets step 6.

4. **Write the visual direction statement.** Three or four sentences covering character,
   density, how colour is used, the typographic hierarchy, one recognisable thing, and what
   it deliberately does not do. It must be specific enough to be wrong about, and to settle
   an argument between two layouts.

   Bad: "A clean, modern and intuitive interface with a professional look, using the brand
   colours and plenty of white space for a great user experience." Nothing in it could be
   checked or violated.

   Good: "A counter tool, not a website. One screen, no page scroll: the order on the right
   at a fixed width, the product grid filling the rest. White surface with hairline dividers;
   blue appears only on the single action that completes the sale and navy only in the top
   bar. Two type sizes do nearly all the work, with prices in tabular figures at a heavier
   weight than names. Recognisable by the running total, the largest element on screen and
   always in the same place. No cards with shadows, no icons on product tiles, no modal for
   payment."

   Derive each clause from step 1, not from taste. Then test it: could this statement describe
   any other product in the portfolio? If yes, rewrite the recognisable element.

5. **Choose layout forms from the shape of the content.** For each collection or block, look
   at the data first:

   | The content is                                                         | Use                                            | Not                           |
   | ---------------------------------------------------------------------- | ---------------------------------------------- | ----------------------------- |
   | Many items with the same attributes, compared or scanned               | Table (sortable where it helps)                | Cards                         |
   | Items identified mainly by a title plus one or two facts               | List rows with hairlines                       | Cards                         |
   | Items that are visual, or chosen by recognition (products with photos) | Grid of tiles                                  | Table                         |
   | A sequence or process                                                  | Numbered list or stepper                       | Icon cards                    |
   | Attributes of one thing                                                | Definition list or two-column key/value        | Card with icon bullets        |
   | An argument or explanation                                             | Prose at a readable measure, with sub-headings | Feature grid                  |
   | A few key numbers                                                      | A row of figures with labels, set in the grid  | Boxed "stat cards" with icons |
   | One thing to do                                                        | A form or a single action in the content flow  | Hero plus CTA band            |

   A card is justified only when each item is a self-contained object with mixed content and
   its own action. Write the chosen form and the reason per block. If more than one screen in
   the plan is "a grid of cards", go back to this table.

6. **Set type hierarchy and density.** Pick about five sizes from the scale in tokens.md and
   assign them roles. Name the single dominant element of each screen. Then by class:
   - _Marketing_: a large step between display and body, light display weight, long measure,
     big vertical steps, few elements per view.
   - _Operational_: small steps between sizes, hierarchy from weight and position rather than
     size, compact rows, labels always visible, everything for the task above the fold.
   - _Analytical_: numbers are the display type; chart titles state the question answered;
     tabular figures; a defined chart colour sequence; text quieter than data.
     Give row height, control height and section spacing as scale steps so density is a
     decision, not an accident.

7. **Give a portfolio app its own identity on RYDESON tokens.** Typeface, neutrals, spacing
   and radii stay. Identity comes from, in order of preference: the layout archetype (single
   fixed screen, master-detail, document, canvas); the density; which surface dominates (navy
   or white); the role of the accent; one signature element tied to the product's job. Only
   if those are not enough, add app-level tokens under the app's own prefix (a product accent,
   a chart palette) as tokens.md allows, with contrast checked. Never redefine `--rds-*`. A
   distinct brand (other typeface or palette) is allowed only when the PRD says the app
   demonstrates a fictional client brand. Compare with the plans of existing apps in
   `docs/products/*/04-ui-plan.md` and make sure this one would not be mistaken for them.

8. **Plan each screen.** Purpose in one sentence; content in priority order; layout form per
   block; components needed (reused or new); the primary action. Then list every state with
   what is shown: loading (skeleton of the real layout, or nothing under about 300 ms),
   empty (what belongs here and the action to add it), error (what happened, what to do),
   partial (some data failed), success/confirmation, permission denied, and the awkward-data
   cases (very long name, 0 items, 1 item, 1 000 items, missing image).

9. **Define responsive behaviour per breakpoint.** For each screen at 360, 768, 1024 and
   1440: what reflows, what collapses, what is hidden or moved, and what happens to tables
   (priority columns, horizontal scroll inside a container, or a stacked row). Decide by the
   context from step 1: a tool used only on a counter tablet needs a good 1024 layout and a
   usable, not equal, 360 layout; say so explicitly.

10. **Plan accessibility in the design.** Focus order for the primary journey; keyboard
    shortcuts if operational; which meanings use colour and what else carries them; target
    sizes; contrast of every text/background token pair used (pairs are listed in
    brand-guidelines.md).

11. **Self-review before implementation.** Go through the "What to avoid" table in
    principles.md row by row and write, for each row, either "not present" or what was
    changed. Then: does the primary journey meet its budget on paper? Does every screen have
    one dominant element? Does every FR with a UI have a screen? Record the result in the plan.

External pattern references (for example the UI UX Pro Max skill, if the user has installed
it) may be consulted for UX and accessibility patterns only: interaction patterns, form
behaviour, chart selection. Never take palettes, fonts or style presets from them. Brand
tokens and principles.md always win.

## Output

`docs/products/<app>/04-ui-plan.md`:

```markdown
# <App name> — UI plan

Status: draft | confirmed by user YYYY-MM-DD PRD: ./02-prd.md

## Users and context of use <table: role | where | device | frequency | pressure | consequence>

## Primary journey <numbered steps + budget>

## Visual direction <3–4 sentences, including what it does not do>

## Identity <what distinguishes this app; app-level tokens if any>

## Type and density <size roles, weights, row/control heights, spacing steps>

## Colour use <which token does which job; chart sequence if any>

## Screens

### <Screen name>

- Purpose / primary action
- Content in priority order, with layout form and reason
- Components
- States: loading, empty, error, partial, success, permission, awkward data
- Responsive: 360 / 768 / 1024 / 1440

## Shared components <name | purpose | variants>

## Accessibility notes <focus order, shortcuts, non-colour cues, contrast pairs>

## Self-review <avoid-table result row by row; journey budget check>
```

## Quality criteria

- The visual direction could not describe another product, and names something it avoids.
- Every collection has a stated layout form with a reason taken from the content.
- At most one screen uses a card grid, and that use is justified.
- Each screen names one dominant element and lists all states, including awkward data.
- Responsive behaviour is written for all four widths, including what happens to tables.
- Only tokens from tokens.md or declared app-level tokens are referenced; no hex values.
- The self-review section addresses every row of the avoid table.
- Every FR with a user-facing part maps to a screen.
