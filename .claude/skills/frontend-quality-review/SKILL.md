---
name: frontend-quality-review
description: 'Audits a built interface by running it and looking at it, then fixes what is found: visual quality against the UI plan, keyboard and screen-reader accessibility, contrast, zoom, responsive behaviour, states, content and console errors. Use for "review the UI", "accessibility audit", "check responsiveness", "does this look good", "QA the frontend", or before calling any interface done.'
---

# Frontend quality review

## Purpose

Establish, by observation, whether a built interface is good: that it matches its intended
direction, works for people using a keyboard or assistive technology, holds at every width,
and contains nothing false or unfinished. Then fix what is wrong and check again. A review
that only lists problems is half of this skill.

## When to use

- Phase 6 for any application with a UI; after any significant frontend change; before
  catalog screenshots are taken.

Do not use it to review code structure (code-reviewer agent), functional test coverage
(`testing-strategy`), load performance in depth (`performance-optimization`) or server
security (`security-hardening`). If there is no UI plan to compare against, write the missing
visual direction with `ui-ux-design` first, or the visual part of the review has no standard.

## Inputs

- The running application (dev server or preview build) and a browser you can drive, resize
  and inspect.
- `docs/products/<app>/04-ui-plan.md` and `02-prd.md`.
- `docs/design-system/principles.md` (the "What to avoid" table),
  `.claude/rules/frontend-conventions.md`, `.claude/rules/design-system.md`,
  `docs/brand/brand-guidelines.md`, `docs/company/identity.md`.
- The list of screens and states from the UI plan. This is the checklist of what to open.

## Workflow

Reading the source is not a substitute for any step below. If the app cannot be run or viewed,
say so and report the review as not performed rather than reviewing the code instead.

1. **Build the coverage list.** Every screen × every state in the UI plan × each language.
   Note how to reach each state (seed data, role, forced error). Anything you cannot reach is
   recorded as "not checked" with the reason.

2. **Look at every screen at 360 and at 1440 px.** Take a screenshot of each and actually
   examine it. At each width ask: what does the eye land on first, and is that the element
   the plan names as dominant? Is anything clipped, overlapping, orphaned or misaligned? Does
   the page scroll sideways? Then spot-check 768 and 1024, and drag between widths for breaks
   that fall between breakpoints.

3. **Compare with the visual direction.** Take the direction statement from the plan clause
   by clause and mark each as held or broken, with the screen where it breaks. "Blue only on
   the completing action" is checked by finding every blue element. Check the planned layout
   form for each block was built, not replaced with cards during implementation.

4. **Run the "does it look generated" check.** Go down the avoid table in principles.md row
   by row against the screenshots. Then three questions the table does not ask: if the logo
   and copy were removed, could this be any product? Are there elements that exist only to
   fill space (decorative icons, a stats row, a banner)? Is spacing consistent, or are there
   several nearly equal gaps? A "yes" is a finding with a specific element named.

5. **Keyboard-only walkthrough.** Put the mouse aside.
   1. Load the page and press Tab: is there a skip link or does focus start somewhere sensible?
   2. Tab through the whole page: order follows reading order; every interactive element is
      reached; nothing off-screen or hidden takes focus; focus is always visible.
   3. Complete the primary journey with Tab, Shift+Tab, Enter, Space and arrow keys only.
   4. Open every menu, dialog, dropdown and tab set: arrow keys work as the pattern expects;
      Escape closes; focus moves into a dialog, stays there, and returns to the trigger.
   5. Submit a form with errors: focus goes to the problem and the error is reachable.
   6. Check nothing is operable by hover alone.

6. **Semantics and screen-reader checks.** Inspect the accessibility tree or run a screen
   reader.
   - Landmarks: one `main`, plus header, navigation and footer; multiple navs are named.
   - Headings: list the outline. One `h1`, no skipped levels, and the outline alone makes
     sense as a table of contents.
   - Names: every button and link has a name that says what it does out of context (no bare
     "click here", no unnamed icon buttons, no five identical "Read more").
   - Forms: every control has a programmatic label; errors and hints are associated; required
     fields are indicated in text.
   - Images: informative ones have alt text describing content; decorative ones are empty.
   - Tables have header cells; status changes are announced; `lang` is right on each page.

7. **Contrast and focus visibility.** Measure, with devtools or a computed ratio, every text
   and boundary colour pair in use, including muted text, placeholder text, disabled-looking
   text that is not disabled, text on coloured fills, and each state of a control. Check the
   focus indicator against its background on both light and navy surfaces. Check that no
   meaning depends on colour alone (status, required, error, chart series).

8. **Zoom, text and motion.** Set browser zoom to 200% at 1280 px wide: all content and
   functions remain, with no horizontal scrolling of the page and no overlap. Check target
   sizes on touch layouts. Enable reduced motion in the OS or devtools and confirm
   transitions stop and nothing depends on an animation finishing.

9. **States.** For each screen, produce loading, empty, error, success and permission-denied,
   and the awkward-data cases, and look at each. Empty states say what belongs there and how
   to add it. Errors say what happened and what to do, with no stack trace or raw code. Forms
   keep input after a failed submit.

10. **Content.** Read every word on every screen.
    - No placeholder copy, lorem ipsum, "TODO", or default framework text.
    - No invented facts: clients, counts, years, testimonials, statistics, team, awards,
      contact details. Check against `docs/company/identity.md`.
    - Demo data is fictional and labelled as demo in the UI.
    - Both languages complete: switch language on every screen; look for untranslated
      strings, mixed languages, truncation in the longer language, and Indonesian that reads
      as translated.
    - Title, meta description and link text are real.

11. **Console and network.** With devtools open, load each screen and run the primary journey:
    no errors, no failed requests, no missing assets or fonts, no hydration warnings.

12. **Fix.** Order by severity. Fix every critical and major finding, and each minor one that
    is quick. Fix at the cause (the token, the component) rather than patching one instance.
    If a fix changes the design, update `04-ui-plan.md`.

13. **Re-check.** Repeat the specific step that found each issue, at the same width and state,
    and look at neighbouring screens that share the changed component. Record the result.

### Severity

| Level    | Meaning                                                           | Examples                                                                                                                                    |
| -------- | ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Critical | Blocks a user or states something false                           | Primary journey not completable by keyboard; content unreadable at 360; invented client or metric; unlabelled form control in the main flow |
| Major    | Fails WCAG 2.2 AA, breaks the visual direction, or breaks a state | Contrast below ratio; invisible focus; missing empty or error state; horizontal scroll; card grid where the plan specified a table          |
| Minor    | Noticeable flaw that does not block or mislead                    | Inconsistent spacing; awkward wrap at one width; vague link text in a secondary area                                                        |
| Note     | Observation or suggestion, no defect                              | A possible improvement outside the plan                                                                                                     |

## Output

Add a "Frontend quality review" section to `docs/products/<app>/06-qa-report.md` (create the
file if it does not exist yet; other QA sections belong to `testing-strategy`):

```markdown
## Frontend quality review — YYYY-MM-DD

Method: <how the app was run; browser; widths; languages; tools used>
Coverage: <screens and states viewed> / Not checked: <item — reason>

### Visual direction

| Clause from the UI plan | Held? | Where it breaks |

### Findings

| # | Severity | Screen (width, state, language) | Issue | Evidence | Fix | Status |
| 1 | Major | Product list (360, empty, id) | … | <what was observed: measured ratio, screenshot, key sequence> | <what was changed, file> | fixed, re-checked / open — reason |

### Summary

Critical: n fixed / n open · Major: … · Minor: … · Open items accepted by: <user | not yet>
```

Plus the fixes themselves in `apps/<app>/`.

## Quality criteria

- The method line shows the app was run and viewed; no finding rests on code reading alone.
- Every screen in the UI plan appears in coverage or in "not checked" with a reason.
- Each finding has screen, width, state, evidence and fix; evidence is an observation, not
  an opinion.
- Each clause of the visual direction is marked held or broken.
- Keyboard walkthrough, heading outline, contrast measurement, 200% zoom, reduced motion,
  both languages and console were each performed and are reported.
- No critical or major finding is left open without a reason and the user's acceptance.
- Every fixed finding was re-checked in the same conditions.
