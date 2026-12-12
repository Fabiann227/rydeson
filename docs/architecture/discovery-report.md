# Discovery report — project kickoff

Date: 2026-11-25. The state of the project before any implementation, kept as a record.

## What existed (confirmed)

| Item                      | Finding                                                                                                                                                                                |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Project directory         | Only a `temp/` folder. No code, no git repository, no `CLAUDE.md`, no `.claude/`, no documentation.                                                                                    |
| `temp/rydeson 2.0.pdf`    | Five-page brand guide exported from Adobe Illustrator: logo on navy; colour palette and logo variations; logo meaning; logo applications and mock-ups; an example Instagram feed grid. |
| `temp/feeds *.png`        | Four Instagram posts, 4500 × 5625, in Indonesian.                                                                                                                                      |
| Palette                   | `#4164AD`, `#803392`, `#40C5EE`, `#0B1424`, `#FFFFFF` (guide, page 2).                                                                                                                 |
| Typeface                  | Nunito Sans (embedded in the guide).                                                                                                                                                   |
| Logo files                | Raster only, layered inside the PDF. No vector source.                                                                                                                                 |
| Tools on the machine      | Node.js 22.23.2, npm 10, git, Python 3.11, Docker. No pnpm, GitHub CLI or hosting CLI.                                                                                                 |
| Claude Code configuration | User-level only (cloud and data plugins). Nothing project-specific, nothing conflicting.                                                                                               |

## Conflicts between the brief and the assets

| Topic            | Assets say                                                   | Brief says                                                         | Resolution                                                               |
| ---------------- | ------------------------------------------------------------ | ------------------------------------------------------------------ | ------------------------------------------------------------------------ |
| Positioning      | "Rydeson Agency", social media and content services for UMKM | "RYDESON Growth Agency", software, data, automation, IT consulting | Brief. Technology services only (owner decision).                        |
| Language         | Indonesian                                                   | English                                                            | Bilingual, Indonesian default (owner decision).                          |
| Colours          | Feeds use lime green, hot pink, gold                         | Use the brand system                                               | Brand guide palette only.                                                |
| Instagram handle | `rydeson.agency` in a mock-up                                | `@rydeson.id`                                                      | Brief.                                                                   |
| Contact details  | None anywhere                                                | A professional contact page                                        | Instagram and the form only until details are supplied (owner decision). |

## Missing at kickoff

- Vector logo files.
- Email address, phone or WhatsApp number, address.
- Hosting and deployment access.
- Any verified company facts (history, team, clients, results). None are stated on the website.
- A destination for inquiry form messages.

## Assumptions made

- The vision, mission and working principles on the About page were written from the brief's
  positioning. They are drafts for the owner to confirm.
- Service descriptions, problems and outcomes were written from the brief's service list.
- The six portfolio applications are listed in the catalog as planned concepts with working
  titles and intended stacks.

## Decisions taken

Recorded as ADRs [0001](adr/0001-monorepo-and-shared-design-tokens.md) to
[0004](adr/0004-ai-development-system.md).
