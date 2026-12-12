---
name: frontend-development
description: 'Implements an interface from its UI plan in vertical slices (lifecycle phase 5): tokens, layout shell, primary journey, states, forms, i18n, responsive behaviour, verified in a real browser as it is built. Use for "build the UI", "implement this screen", "make it responsive", "add a page/component", or any frontend work in apps/, including the Astro website.'
---

# Frontend development

## Purpose

Turn `04-ui-plan.md` into a working interface that matches its visual direction in every
state and at every width. The method is ordered so that the product is viewable from the
first hour and judged by looking at it, not by the build passing.

## When to use

- Phase 5 frontend work for a new application; new screens, components or responsive fixes
  in an existing one.

Do not use it when no UI plan covers the work: write or amend one with `ui-ux-design` first
(for a small change, a few lines added to the plan are enough). Auditing a finished interface
is `frontend-quality-review`. Token changes are `design-system-management`. Server logic is
`backend-development`.

## Inputs

- `docs/products/<app>/04-ui-plan.md` (visual direction, screens, states, breakpoints).
- `docs/products/<app>/02-prd.md` (flows, acceptance criteria) and `03-architecture.md`
  (stack, API contract, build slices).
- `.claude/rules/frontend-conventions.md` and `.claude/rules/design-system.md` — the
  conventions. This skill does not repeat them.
- `docs/design-system/tokens.md`; the app's README; the framework's current documentation.
- A browser you can drive, to view what you build.

## Workflow

1. **Read the plan and restate the slice.** Before writing code, write down which slice from
   the build plan you are doing, the screens it touches, and the visual direction statement.
   Keep that statement in view; every layout decision is checked against it.

2. **Set up tokens first.** Import the token package in the global stylesheet as shown in
   `docs/design-system/tokens.md`, load the typeface, set base text and background from
   semantic tokens, and add any app-level tokens the plan declares under the app's prefix.
   Put up one bare page with a heading, a paragraph, a link and a button, and open it. If
   type and colour are wrong here, they will be wrong everywhere.

3. **Build the layout shell.** Landmarks, navigation, the page grid and the container widths,
   with real navigation labels. Make it correct at 360 px first, then add breakpoints. View it
   at all four widths before adding content. The shell is where the product's archetype from
   the plan (fixed single screen, master-detail, document) is either established or lost.

4. **Build the primary journey end to end**, with real or seeded data, before any secondary
   screen. Happy path first, in plain semantic HTML with minimal styling, until the journey
   works by keyboard. Then style it to the plan. Then add its states. Do not polish a
   secondary screen while the primary journey is unfinished.

5. **Decompose into components as repetition appears, not in advance.** Start with the screen
   as one file. Extract a component when a structure is used twice, when a part has its own
   state, or when the file stops being readable. Name components for what they are in the
   product (`OrderLine`, `StockTable`), not for their look (`Card`, `Box`). Keep data loading
   at the page or route level and pass plain data down.

6. **Place state deliberately.** Follow the ladder in the frontend conventions rule. The
   practical tests: if a reload or a shared link should restore it (filter, tab, page, selected
   record), it belongs in the URL; if the server owns it, fetch it and do not copy it into
   client state; if only one component cares, keep it there. Reach for a store last.

7. **Write semantic HTML before any class.** Choose the element for each part from its
   meaning, lay out the heading outline for the page, and associate every label. Only then
   style. A `div` with a click handler is a defect, not a shortcut.

8. **Make it responsive mobile-first.** Base styles are the 360 px layout. Add a breakpoint
   only where the content breaks, using the behaviour the plan specifies for 768, 1024 and 1440. Technique: fluid grids with `minmax` and wrapping flex before fixed breakpoints;
   `min-width: 0` on flex and grid children that hold long text; tables follow the plan
   (priority columns, contained horizontal scroll, or stacked rows); no fixed heights on
   text containers. After each screen, resize through 360, 768, 1024 and 1440 and also drag
   slowly between them to catch the in-between widths. Check there is no horizontal page
   scroll at 360.

9. **Implement every state the plan lists**, and view each one. Force them: empty the seed
   data, throttle or delay the request, make the API return an error, sign in as a role
   without permission, paste a 120-character name. A state you have not seen rendered is not
   implemented.

10. **Forms.** The server validates and is the authority; client checks are a convenience.
    Show each error beside its field in words, move focus to the first invalid field or to an
    error summary, keep everything the user typed, disable or guard against double submit,
    and confirm success visibly. Use the right input types and `autocomplete` values. Test by
    submitting empty, invalid and valid.

11. **Internationalisation.** If the app is multilingual, no user-facing string is written
    inline: add it to the app's localisation mechanism in every language at the same time.
    Format dates, numbers and currency with the locale, not by hand. Check the longer
    language in the tightest layout. Set `lang` correctly.

12. **Keep client JavaScript minimal.** Default to server-rendered HTML. Add a script or an
    interactive island only for behaviour HTML and CSS cannot give (and note why). Prefer
    native elements (`details`, `dialog`, form submission, links) over scripted equivalents.

13. **Verify in a real browser as you go.** After each meaningful change: run the dev server,
    open the page, look at it, and read the console. Walk the journey with the keyboard. A
    passing type check and build show that it compiles; they say nothing about overlap,
    hierarchy, wrapping or a broken state. Take a screenshot at 360 and 1440 when a screen is
    finished and compare it with the visual direction: is the dominant element dominant, is
    colour used only where the plan says?

14. **When the plan turns out wrong, change the plan.** Real content often breaks a planned
    layout. Decide the better design, edit `04-ui-plan.md` (the screen entry, and the
    direction statement if it is affected) with a one-line reason, then implement. For a
    change to the primary journey or the direction of a new app, tell the user. Never
    diverge silently: the quality review compares the build to the plan.

15. **Finish the slice.** Run the app's lint, type check and tests; re-view the screens;
    update the README if commands or environment variables changed. Then use
    `frontend-quality-review`.

### Astro specifics (`apps/website`)

Read `apps/website/README.md` first; it documents the commands and structure.

- **Content collections.** Page content (services, projects) lives in `src/content/` and is
  validated by the schema in `src/content.config.ts`. Add or change content there, not in
  components. A schema error fails the build; read it, it names the field.
- **i18n.** Interface strings live in `src/i18n/` and bilingual content fields carry both
  languages. English is the default; Indonesian is under `/id/`. A shared component never
  contains a hard-coded string in one language. When adding a page, add both language routes.
- **Scoped styles.** Use Tailwind utilities with the token mapping for most styling and
  Astro's scoped `<style>` for what utilities express poorly. Do not write global CSS from a
  component.
- **Client scripts.** Astro ships no JavaScript by default. Keep it that way unless a
  behaviour needs it; prefer a small inline script over a framework island.
- Site-wide facts (contact channels, social links) come from `src/config/site.ts`; missing
  values stay missing rather than being filled with placeholders.
- **Views and routes.** A page is written once in `src/views/` and takes a `locale`. Files in
  `src/pages/` are thin wrappers, one per language, and paths come from `routes` in
  `src/i18n/index.ts`. Never build a URL by hand; use `path()` and `projectPath()`.
- **Traps met in this codebase.** Astro 7 collapses whitespace between inline elements, so
  two adjacent expressions or an expression followed by an element render glued together:
  join them in one template string or insert `{' '}`. `trailingSlash` is `always`, so every
  internal URL, including the API endpoint (`/api/inquiry/`), ends with a slash. Unclosed or
  wrongly nested tags are build errors, not warnings.

## Output

- Code under `apps/<app>/` for the slice, with every planned state implemented.
- `docs/products/<app>/04-ui-plan.md` updated wherever the build departs from it.
- A short hand-back: screens built; widths and states actually viewed; commands run and their
  results; console status; plan changes made and why; anything not verified.

## Quality criteria

- The primary journey works end to end by keyboard before secondary screens were polished.
- Every screen was viewed at 360, 768, 1024 and 1440; no horizontal page scroll at 360.
- Every state in the plan has been rendered and seen, including awkward data.
- No raw colour values or arbitrary sizes; no inline single-language strings in a
  multilingual app.
- Forms keep input on error, show errors by the field, and are validated on the server.
- The browser console is free of errors and warnings introduced by the work.
- The build and the plan agree; differences are recorded in the plan with a reason.
- The hand-back says what was verified by looking and what was not.
