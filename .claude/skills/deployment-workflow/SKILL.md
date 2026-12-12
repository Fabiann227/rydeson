---
name: deployment-workflow
description: 'Prepares and executes a deployment of a RYDESON app - authorisation and access check, production build, environment inventory, container image, migration ordering, rollback plan, smoke test on the real URL, and a deployment record. Use when asked to "deploy", "ship it", "put it online", "prepare for deployment", "write a Dockerfile", "release", or "set up hosting", and in phase 7.'
---

# Deployment workflow

## Purpose

Get an application running at a real URL, safely and reversibly, and leave a record of what
was deployed and how it was verified. Or, when deployment is not authorised or not possible,
leave everything prepared so a person can deploy in minutes.

**Never report a deployment as successful without having opened the deployed URL and checked
it.** A finished build, a green pipeline, or a "deployed" message from a host is not that check.

## When to use

- The user asks to deploy or to prepare an app for deployment; phase 7 of the lifecycle.
- Not for writing the README or API docs: use `documentation-generation`.
- Not for adding the app to the website catalog: use `catalog-registration`, and only after
  this skill has recorded a verified URL.
- Not for choosing a hosting architecture from scratch: that is `architecture-design`.

## Inputs

- `docs/deployment/README.md` (hosting decisions and conventions) and
  `docs/engineering/technology.md` (Hosting section). If the host is not decided there, do not
  pick one yourself: present the options that fit the app and ask the user.
- `docs/products/<app>/03-architecture.md` for the deployment architecture.
- `docs/products/<app>/06-qa-report.md`: do not deploy over open critical or high defects
  unless the user accepts them.
- `apps/<app>/README.md`, `.env.example`, the config module, the migrations.

## Workflow

1. **Establish authorisation and access before anything else.** Three separate questions:
   - Did the user explicitly ask for this deployment, to this target, now? A request to
     "prepare" or "get ready" is not a go-ahead. Earlier approval for another app or another
     environment does not carry over.
   - Does access exist: a CLI already logged in, a token in the environment, a configured
     remote? Check without printing credentials.
   - Does the action create cost or touch shared things: new cloud resources, DNS records,
     a production database? Each of those needs its own explicit yes.
     If any answer is no, do steps 2 to 8 and 11 as preparation, write the exact commands a
     person would run, and stop. Never create accounts, resources or DNS changes on your own
     initiative, and never work around missing access.

2. **Choose the target from the architecture.** Static output (a content site) deploys as
   files to static hosting. A server-rendered app or API deploys as a container or a Node
   process. An app with a database, queue or scheduler needs each of those provisioned and
   named in the plan. If the architecture document and the code disagree, fix the document
   first.

3. **Build for production locally.** Run the app's production build and start it the way the
   host will, from a clean install (`npm ci`, not an existing `node_modules`). Walk the primary
   journey against it. Most deployment failures are visible here: a missing variable, a
   dev-only dependency, a path that only exists on this machine, a build that needs the database.

4. **Inventory the environment.** Build a three-way table: variables the config module reads,
   variables in `.env.example`, variables set on the host. Every row must be in all three.
   For each: is it a secret, is it public (bundled to the browser), and does its value differ
   per environment. Secrets are entered in the host's secret store by the user or through the
   host CLI, never committed, never echoed into logs or chat. Generate fresh values for
   production; do not reuse development secrets. Check that public variables hold nothing
   sensitive.

5. **Build the container image (when the target is a container).** Multi-stage: a build stage
   with dev dependencies, a runtime stage with only the built output and production
   dependencies. Pin the base image to a specific version. Run as a non-root user. Add a
   `.dockerignore` that excludes `.env*`, `.git`, `node_modules` and tests. Expose one port
   read from the environment. Add a health endpoint that checks the process and its database
   connection, and a `HEALTHCHECK` or the host's equivalent. No secret in a build argument or
   layer. Build and run the image locally with the production variables before pushing it.

6. **Plan the migration step.** Decide and write down when migrations run relative to code:
   - Additive changes (new tables, nullable columns, indexes): migrate first, then deploy code.
   - Removals and tightening: deploy the code that no longer needs the old shape first, then
     migrate in a later release.
   - Never in one release: a migration the old code cannot survive, if old and new instances
     overlap during rollout.
     Run migrations as an explicit release step with a role allowed to change schema, not at
     application start on every instance. On a database with data worth keeping, take a backup
     or snapshot first and confirm it exists. Demo apps: decide whether the seed runs on deploy
     and how demo data is reset.

7. **Decide the rollback before deploying.** Write: how to return to the previous version
   (previous image tag, previous release, redeploy the prior commit), how long it takes, and
   whether the database change allows it. Because migrations are forward-only, rollback means
   old code on the new schema; if that will not work, the release must be split as in step 6.
   Note the current live version so there is something to roll back to.

8. **Prepare the smoke test list.** Write it before deploying, specific to this app, so it is
   not shortened afterwards. Use the list in step 10 as the minimum.

9. **Deploy.** Only with the go-ahead from step 1. Run the release steps in the planned order.
   Watch the build and start-up logs until the health check passes. If a step fails, stop and
   diagnose; do not rerun blindly or skip the migration.

10. **Smoke-test the real deployed URL.** Open it in a browser, not just with a status check.
    - The primary journey from the PRD, end to end, including a write that reaches the database.
    - Authentication: log in with a demo or test account, log out, open a protected page
      while logged out.
    - Every public form submits and its effect arrives (the email, the record).
    - Browser console and network tab: no errors, no failed requests, no mixed content.
    - HTTPS: valid certificate, HTTP redirects to HTTPS, the non-www/www variant resolves.
    - Response headers: the security headers required by `.claude/rules/security.md`.
    - A 404 page and a forced error show the app's own pages without stack traces.
    - Assets and images load; the page is not serving a development build.
    - Demo labels and demo accounts appear as documented; no real data is present.
    - Server logs show the requests without errors.
      If any check fails: fix forward if it is quick and safe, otherwise roll back. Either way
      the deployment is not reported as successful.

11. **Record the deployment.** Update `apps/<app>/docs/deployment.md` as below. If the app was
    prepared but not deployed, the record says exactly that, with the outstanding steps.

12. **Hand off.** Report the URL, the version, what was verified and how, and anything not
    checked. Only now may the URL be passed to `catalog-registration` as a demo link.

## Output

`apps/<app>/docs/deployment.md`:

```markdown
# Deployment — <app>

## Target host, service type, region; link to the ADR

## Prerequisites accounts, access, tools

## Environment | Variable | Secret | Public | Where set | (names only, no values)

## Build and release exact commands, in order, including the migration step

## Health check endpoint and expected response

## Rollback procedure, expected duration, database caveats

## Demo data seed on deploy? reset schedule? demo accounts documented in README

## Deployment log

| Date | Environment | URL | Version (commit or tag) | Deployed by | Verified how | Result |

## Status deployed and verified | prepared, not deployed (reason, remaining steps)
```

Plus, where applicable: `Dockerfile`, `.dockerignore`, and host configuration in `apps/<app>/`.

## Quality criteria

- The user's explicit go-ahead for this app and target is identifiable in the conversation, or
  the status is "prepared, not deployed".
- The production build was run and exercised locally from a clean install.
- Config module, `.env.example` and host variables match exactly; no secret is in the repo,
  the image, or the deployment record.
- The image runs as non-root, has a health check, and contains no `.env` file.
- Migration order and the rollback procedure were written before the deploy command ran.
- Every smoke-test item has a recorded result obtained from the deployed URL.
- The deployment log row states URL, date, version and how it was verified.
- No demo URL was given to the catalog before that row existed.
