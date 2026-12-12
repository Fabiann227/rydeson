---
name: documentation-generation
description: 'Produces the documentation set for a RYDESON app - README verified by running setup from a clean state, environment variable table derived from the config module, API, database and deployment docs, honest demo data and limitations. Use when asked to "write the README", "document this app", "generate docs", "update the documentation", "document the env vars", or in phase 7.'
---

# Documentation generation

## Purpose

Leave an application that a developer who was not there can run, understand and deploy from
its documents alone, with every statement in those documents checked against the code.
Writing conventions and the required README contents are in `.claude/rules/documentation.md`;
this skill is how to produce documents that are true and stay true.

## When to use

- Phase 7 of a new app; after a feature that changes setup, configuration, API, schema or
  deployment; when asked to write or refresh an app's docs.
- Not for the PRD, architecture or UI plan: those belong to `product-requirements-document`,
  `architecture-design` and `ui-ux-design`.
- Not for the QA report (`testing-strategy`) or the catalog entry (`catalog-registration`).
- Not for executing a deployment: `deployment-workflow` owns `apps/<app>/docs/deployment.md`'s
  log; this skill makes sure the instructions around it are complete.

## Inputs

- The code in `apps/<app>/`: package manifest, config module, `.env.example`, route files,
  migrations, seed script.
- `docs/products/<app>/` (PRD, architecture, QA report) and related ADRs.
- `templates/_shared/README.template.md`, `templates/_shared/env.example.template`,
  `templates/_shared/ADR.template.md`.
- `docs/README.md` for which file owns which topic.

## Workflow

1. **Know each document's reader and job.** Write for that reader only.

   | Document                         | Reader                            | Must let them                                          |
   | -------------------------------- | --------------------------------- | ------------------------------------------------------ |
   | `apps/<app>/README.md`           | Developer new to the app          | Run it locally in one sitting; know what is demo       |
   | `apps/<app>/.env.example`        | Developer, deployer               | Configure every variable without reading code          |
   | `apps/<app>/docs/api.md`         | Frontend or integrating developer | Call any endpoint correctly without reading handlers   |
   | `apps/<app>/docs/database.md`    | Developer changing data           | Understand tables, relationships and non-obvious rules |
   | `apps/<app>/docs/deployment.md`  | Whoever deploys                   | Deploy, verify and roll back                           |
   | ADRs in `docs/architecture/adr/` | Future maintainer                 | Learn why a structural choice was made                 |

   Create only the documents the app needs: no api.md without an API, no database.md without
   a database.

2. **Inventory what exists and decide per file: keep, update, or remove.** Read every
   existing doc for the app before writing. Existing text is evidence of intent; do not
   overwrite it wholesale. Mark each statement as verified, wrong, or unverifiable.

3. **Draft the README from the template, then prove the setup.** Fill
   `templates/_shared/README.template.md`. Then test it as a stranger would:
   - Copy the app (or clone the repo) into a temporary directory outside the working tree,
     with no `node_modules`, no `.env`, no build output, and an empty database.
   - Follow the README literally, typing only commands that are written in it. Do not use
     anything you know from the session.
   - Each time something fails or needs knowledge the README lacks (a tool version, a database
     to create first, a step order, a port already in use), fix the README and restart that
     step.
   - Finish when the app runs, the seed loads, a demo account logs in, and the test command
     passes, all from the written steps.
     Note the operating system and tool versions used. If a step could not be run (no database
     available, for example), say so in the README's status rather than implying it was tested.

4. **Generate the environment table from the code.** The config module is the source. Extract
   every key from its schema with name, required or optional, default, and format. Compare
   three sets: config schema keys, `.env.example` keys, and keys referenced directly anywhere
   in code (search for `process.env`, `import.meta.env`, `os.environ`). Resolve every
   difference: a direct reference becomes a config entry; an unused key is removed.
   `.env.example` then lists every key with a comment and a safe placeholder (never a real
   value, never a placeholder that looks real). The README table is derived from that file and
   states which variables are secrets and which are exposed to the browser.

5. **Write API docs from the contract.** `apps/<app>/docs/api.md` or the OpenAPI file was
   written first by `backend-development`. Reconcile it with the code: list the routes
   actually registered and diff against the documented ones in both directions. Take one
   example response per endpoint from a real call to the running app, not from memory, and
   replace any personal-looking values with fictional ones. Document authentication once, at
   the top, and the error shape by linking the rule rather than restating it.

6. **Write database docs from the schema.** Regenerate the table list from the migrations or
   the live schema, not from the design draft. Keep the parts DDL cannot say: relationship
   sentences, status transitions, snapshot columns and why, money and timezone conventions,
   how to run migrations and the seed. Structure is defined in the `database-design` skill.

7. **Complete deployment instructions.** Confirm `apps/<app>/docs/deployment.md` has build
   and release commands, the environment table by name, the health check and the rollback
   procedure. State the true status: deployed and verified with its URL, or prepared and not
   deployed. Never write a URL that was not verified.

8. **State demo data, demo accounts and limitations honestly.** In the README:
   - Demo data: what is simulated, that all names and figures are fictional, how to reseed.
   - Demo accounts: role and login for each, marked as demo-only. Demo passwords may be
     listed only if they exist solely in the seed and unlock nothing else.
   - Simulated integrations: every mock connector or fake provider, named.
   - Known limitations: features in the PRD that are partial or absent, open items from the
     QA report, things that work only at demo scale. Write what a client would be annoyed to
     discover later.
   - Status: one of the project statuses used by the catalog, matching reality.

9. **Place each fact in its one home.** App-specific facts live in `apps/<app>/`. Company-wide
   knowledge lives in `docs/` under the owner listed in `docs/README.md`. When the README
   needs something owned elsewhere (brand rules, lifecycle, stack rationale), link it. If you
   find the same fact in two places, keep it in the owner and replace the copy with a link.
   If the work revealed a new company-wide fact (a hosting decision, a newly adopted major
   version), update its owner file, not the app README.

10. **Keep the ADR record straight.** List the structural decisions actually present in the
    code (framework, database, auth, hosting, significant libraries) and check each has an
    ADR. Write the missing ones from `templates/_shared/ADR.template.md` with the real
    alternatives considered. If the code departed from an accepted ADR, write a new ADR that
    supersedes it; do not edit the old one.

11. **Remove stale statements.** Search the docs for: "TODO", "coming soon", "will", "planned",
    version numbers, port numbers, command names, file paths and URLs. Check each against the
    code and the manifest. Delete instructions for things that no longer exist. A wrong
    sentence costs the reader more than a missing one.

12. **Read through as a newcomer.** Read every document top to bottom once, in the order a
    new developer would. Check: does the first screen of the README say what the app is and
    its status; is every acronym and internal name explained or linked; does every relative
    link resolve; is anything narrated ("we then decided") that should be stated as fact.

## Output

- `apps/<app>/README.md`, following `templates/_shared/README.template.md`, with every section
  required by `.claude/rules/documentation.md` present and a "Setup verified" line:
  `Setup verified: <date>, <OS>, Node <version>, from a clean copy` or a statement of what
  was not verified.
- `apps/<app>/.env.example`, matching the config module key for key.
- `apps/<app>/docs/api.md`, `database.md`, `deployment.md` where applicable.
- New or superseding ADRs in `docs/architecture/adr/NNNN-title.md`.
- A handoff note: documents written or changed, what was verified by execution, what was not.

## Quality criteria

- The setup steps were executed from a clean copy and the README records when and on what.
- The key sets of the config module, `.env.example` and the README table are identical.
- Every route in the code is in api.md and every documented route exists.
- database.md's table list matches the applied migrations.
- No document contains a secret, a real person's data, or an unverified URL.
- Demo data, demo accounts, simulated integrations and known limitations each have a section,
  and its content matches the QA report's open items.
- No fact owned by a file in `docs/` is restated in the app's docs; it is linked.
- Every relative link resolves, and no "planned" or "coming soon" statement remains unchecked.
