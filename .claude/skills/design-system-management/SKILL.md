---
name: design-system-management
description: 'Adds, changes or deprecates RYDESON design tokens, shared component patterns and brand assets, keeping tokens.css, the Tailwind mapping and the docs in step and contrast verified. Use for "add a token", "change the colour/spacing/radius", "new shared component pattern", "update the design system", "new logo file", or when a design needs a value the token set lacks.'
---

# Design system management

## Purpose

Change the shared visual foundation deliberately. A token or pattern added here is inherited
by every application, so the method is mostly about deciding whether the change belongs here
at all, and then making it completely.

## When to use

- A design needs a value the scale or palette does not have.
- A pattern has appeared in two places and should be documented as shared.
- The owner supplies new or updated brand assets.
- A token is unused, misleading or duplicated and should be removed.

Do not use it to design a screen (`ui-ux-design`) or to apply existing tokens in code
(`frontend-development`).

## Inputs

- `packages/design-tokens/tokens.css` and `packages/design-tokens/tailwind.css` (read both).
- `docs/design-system/tokens.md`, `docs/design-system/principles.md`,
  `docs/design-system/website-patterns.md`, `docs/brand/brand-guidelines.md`,
  `.claude/rules/design-system.md`.
- The concrete need: which screen, which element, what was tried with existing tokens.

## Workflow

1. **Decide where the change belongs.** Ask in order and stop at the first yes:
   1. _Can an existing token do it?_ A need for "a slightly lighter border" or "13 px text" is
      nearly always a design that drifted. Fix the design. Outcome: no change.
   2. _Is it specific to one product?_ A product accent, a chart palette, a density setting.
      It goes in that app's stylesheet under the app's own prefix (`--<app>-*`), never in the
      shared package. Record it in that app's `04-ui-plan.md`.
   3. _Would at least two apps, or the website and one app, use it for the same purpose?_
      Then it is a shared token. Continue below.
   4. Otherwise: nowhere. Do not add tokens for a hypothetical future use.

2. **Classify the value: brand or derived.** Brand values are the five palette colours, the
   typeface and the logo, read from the brand guide. They change only when the owner changes
   the guide; if a request would alter one, stop and confirm with the user, then update
   `docs/brand/brand-guidelines.md` first. Everything else is derived and may be tuned by an
   engineering decision. Put the token in the matching commented section of `tokens.css`.

3. **Name it.** All shared custom properties are `--rds-<name>`.
   - _Primitive_ tokens name what the value is: `--rds-slate-400`, `--rds-blue-700`. Steps
     follow the existing numeric pattern (higher is darker). Add a step only between existing
     ones, and only with a stated use.
   - _Semantic_ tokens name the job: surface, text, border, accent, focus, with the `inverse-`
     group for navy surfaces. A semantic token always points at a primitive with `var()`,
     never at a raw value.
   - Components use semantic tokens. If a component needs a primitive directly, either it is a
     deliberate brand moment or a semantic token is missing.
   - The Tailwind utility name is set in `tailwind.css` and need not equal the variable name;
     check the existing mapping and follow its vocabulary. Do not create a second name for an
     existing job.
   - Never name a token after a component or a page (`--rds-hero-bg`).

4. **Check contrast for any colour that will carry text, icons or a UI boundary.** Compute
   it; do not estimate by eye.
   - Formula: for each sRGB channel `c` in 0–1, `c <= 0.04045 ? c/12.92 :
((c+0.055)/1.055)^2.4`; luminance `L = 0.2126R + 0.7152G + 0.0722B`; ratio
     `(L_lighter + 0.05) / (L_darker + 0.05)`.
   - Tooling: run a short Node script in the scratchpad that takes the hex pairs and prints
     the ratios, or use the browser devtools contrast readout on the rendered element. Do not
     add a dependency for this.
   - Required ratios are in `.claude/rules/frontend-conventions.md`; existing verified pairs
     are in `docs/brand/brand-guidelines.md`.
   - Test every pair the token will actually be used in: on `surface`, on `surface-muted`, on
     navy, and against its own hover shade if state is shown by the change. A status colour
     must pass as text on white and, if used as a fill, with its text colour on top.
   - If a brand colour fails in a wanted use, the use is wrong, not the colour. Record the
     restriction instead of adjusting the value.

5. **Change the three files together**, in this order:
   1. `packages/design-tokens/tokens.css` — the value, in the right section, with a short
      comment giving its use. This is the only file where a raw value is written.
   2. `packages/design-tokens/tailwind.css` — map it inside `@theme inline` by `var()`
      reference. No values here.
   3. `docs/design-system/tokens.md` — purpose and usage. That page explains; the CSS is
      authoritative for values, so do not add a second copy of derived values to it.
      If the change affects a rule in `.claude/rules/design-system.md` or a verified pair in
      `brand-guidelines.md`, update the owner file in the same change.

6. **Verify in use.** Search `apps/` for the token and for the raw value it replaces. Run the
   website build (`npm run build`) and look at a page that uses the token at mobile and
   desktop widths. A token that compiles but that nothing renders has not been verified.

7. **Add a shared component pattern** when the same structure with the same purpose exists in
   two places (or one place and a confirmed second). Document it in
   `docs/design-system/website-patterns.md` with: name; purpose and when not to use it;
   anatomy (parts in order); tokens used; variants; states; responsive behaviour;
   accessibility notes (element, name, keyboard); and the path of the reference
   implementation. Document what exists; do not specify patterns nobody has built. Code moves
   to `packages/` only after two real consumers exist
   (`.claude/rules/general-engineering.md`).

8. **Deprecate a token** in two steps. First: search all usages, migrate them, mark the token
   `/* deprecated: use --rds-x */` in `tokens.css`, and move it to a "Deprecated" list in
   `tokens.md` with its replacement. Second, in a later change once nothing references it:
   remove it from `tokens.css`, `tailwind.css` and `tokens.md`. Never rename in place: a
   rename is an add plus a deprecation. Never repurpose a name for a different value.

9. **Handle new brand assets.**
   - Files in `temp/` are the owner's originals: read-only. Never edit, rename, optimise or
     delete them.
   - Derive working copies (cropped, resized, converted) into `docs/brand/assets/`, and
     app-specific sizes into the app's own asset folder.
   - Do not redraw, recolour or "clean up" artwork. If the supplied file is unsuitable (raster
     only, low resolution), record the gap and ask for the source file.
   - Add every new file, original and derived, to the asset inventory table in
     `docs/brand/brand-guidelines.md` with what it is and how it was produced.
   - If the asset changes a confirmed brand fact, update the "Confirmed" section and cite the
     source file and page.

10. **Write the change entry** (see Output).

## Output

- The changed files: `tokens.css`, `tailwind.css`, `docs/design-system/tokens.md`, and where
  relevant `website-patterns.md`, `brand-guidelines.md`, `.claude/rules/design-system.md`.
- A change entry, given in the final report and usable as the commit message body:

```markdown
Design system change — YYYY-MM-DD
Type: token added | token changed | token deprecated | token removed | pattern added | brand asset
What: <name(s), old → new value where applicable>
Why: <the concrete need: screen and element>
Scope decision: shared because <two consumers> | app-level in <app> | not added because <reason>
Contrast: <pair → ratio → pass/fail for each text or boundary use> | n/a
Files: <list>
Migration: <usages updated, or "none">
Verified: <page viewed, widths, build result>
```

## Quality criteria

- The entry states which question in step 1 decided the scope.
- Raw values appear only in `tokens.css`; `tailwind.css` contains only `var()` references.
- Every new semantic token resolves to a primitive; every new token is used somewhere.
- Contrast ratios are computed and reported for each pair in use.
- The three files agree: no token exists in one and not the others.
- No brand value changed without the owner's decision and an updated brand-guidelines.md.
- Nothing in `temp/` was modified; new assets are in the inventory.
- A removed token has zero remaining references in `apps/` and `packages/`.

## Common mistakes

- Adding a token to make one screen's off-scale value legitimate.
- Writing the hex in `tailwind.css` or in a component "temporarily".
- Checking contrast only on white when the token is also used on `surface-muted` or navy.
- Documenting a pattern as shared after its first use.
