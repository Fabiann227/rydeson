---
paths:
  - 'docs/**'
  - '**/README.md'
  - 'templates/**/*.md'
  - 'CLAUDE.md'
  - '.claude/**/*.md'
---

# Documentation

- One source of truth per topic. `docs/README.md` lists which file owns what. Link to the
  owner; do not restate it. If two files disagree, fix the owner and delete the copy.
- Write for a capable reader who was not there. State facts and decisions; skip narration of
  how the work went.
- Mark what is confirmed and what is assumed. Never document something as existing or working
  unless it was verified.
- Keep docs next to what they describe: app-specific docs in `apps/<app>/` (README, `docs/`),
  company-wide knowledge in `docs/`.
- Every app README covers: what it is, status, stack, prerequisites, setup, commands,
  environment variables, demo data and demo accounts, deployment, and known limitations.
  Start from `templates/_shared/README.template.md`.
- Architecture decisions are ADRs in `docs/architecture/adr/NNNN-title.md`: context, decision,
  alternatives considered, consequences. ADRs are not edited after acceptance; a new ADR
  supersedes an old one.
- Update docs in the same change as the code they describe.
- `CLAUDE.md` stays under 200 lines and holds only what every session needs. Detail belongs in
  rules, skills, and `docs/`.
- No real secrets, personal data, or private client information in any document.
