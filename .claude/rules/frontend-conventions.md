---
paths:
  - 'apps/**/*.{astro,tsx,jsx,vue,svelte,html}'
  - 'apps/**/src/components/**'
  - 'apps/**/src/pages/**'
  - 'apps/**/src/layouts/**'
  - 'apps/**/app/**'
---

# Frontend conventions

## Components

- One component, one job. Split when a file passes roughly 200 lines or mixes data loading with
  presentation.
- Compose with children and slots rather than adding boolean props for every variation.
- Props are typed. Required props have no defaults; optional props do.
- Keep state as local as possible: component state → lifted to the nearest shared parent →
  URL parameters for filters, tabs and pagination → a server-state library → a global store only
  when the others do not fit.
- Ship no client JavaScript that a server render or plain HTML/CSS can replace.

## HTML and accessibility (WCAG 2.2 AA is the floor)

- Use the element that means the thing: `<button>` for actions, `<a href>` for navigation,
  `<nav>`, `<main>`, `<header>`, `<footer>`, lists for lists, tables for tabular data.
- One `<h1>` per page. Heading levels never skip. Do not pick a heading level for its size.
- Every interactive element is reachable and operable by keyboard, with a visible focus
  indicator. Never remove an outline without replacing it.
- Every input has a `<label>`. Icon-only controls have an accessible name. Decorative images
  have `alt=""`; informative images describe their content.
- Text contrast is at least 4.5:1 (3:1 for text 24px and larger, and for UI boundaries).
  Never signal state by colour alone.
- Custom widgets (menus, dialogs, tabs, comboboxes) follow the WAI-ARIA Authoring Practices
  pattern exactly, or use the native element instead.
- Honour `prefers-reduced-motion`. Touch targets are at least 44×44 CSS pixels.

## Styling

- Colours, fonts, radii and motion come from `@rydeson/design-tokens`. No raw hex, no arbitrary
  values such as `text-[13px]` or `mt-[7px]`; if the scale lacks a value, the design is off or
  the token set needs a deliberate addition.
- Mobile first. Write the small-screen layout, then add breakpoints where the content needs
  them. Verify at 360, 768, 1024 and 1440 pixels wide.
- Long text wraps; nothing overflows the viewport horizontally. Line length for body copy stays
  near 45–75 characters.

## States and content

- Every data-driven view handles loading, empty, error and success. An empty state says what
  belongs there and how to add it.
- Forms validate on the server and report errors next to the field, in words. Keep the user's
  input on error.
- No lorem ipsum or placeholder copy in anything presented as finished.
- All user-facing strings go through the app's localisation mechanism when the app is
  multilingual. In `apps/website`, strings live in `src/i18n/` and content collections — never
  inline one language in a shared component.

## Performance

- Images have explicit dimensions, modern formats, and lazy loading below the fold.
- Fonts are self-hosted with `font-display: swap`. Load only the weights in use.
- Measure before optimising. Targets: LCP under 2.5 s, CLS under 0.1, INP under 200 ms.
