# Blueprint: Automation Platform

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

A business moves data between its applications by hand: copying orders into a spreadsheet,
sending the same confirmation message, compiling a daily summary. When someone does automate
a task with a script, nobody knows it failed until the effect is felt, and there is no record
of what ran. An automation platform runs defined workflows on a schedule or on an event and
keeps a visible history of every run.

A RYDESON demo of this type must prove reliability and visibility rather than the number of
integrations: a workflow runs, a failure is retried, a persistent failure lands in front of a
person with enough detail to act, and nothing runs twice. External systems are simulated
connectors, labelled as such.

## Typical users and their jobs

| User                                          | Context of use                                                     | Main jobs                                                                      |
| --------------------------------------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------ |
| Operations staff                              | Desktop, checks once or twice a day and when something seems wrong | See whether everything ran; handle items needing attention; rerun a failed run |
| Workflow builder (technical staff or RYDESON) | Desktop, occasional, focused sessions                              | Define a workflow, test it, enable it, change a schedule                       |
| Owner or manager                              | Phone or desktop, rarely                                           | Confirm the automations are working and see what they did                      |
| Administrator                                 | Desktop, occasional                                                | Manage connectors, credentials and users                                       |

## Primary journey

An operator finds a failed run, understands it, and resolves it.

1. Opens the monitoring view: overall health, and a "needs attention" count that is not zero.
2. Opens the needs-attention queue; the top item is a run that failed after all retries.
3. Opens the run: a timeline of steps, each with status, duration, attempt count, and the
   failed step's error message and input.
4. Sees the cause (for example the simulated stock system timed out).
5. Reruns from the failed step; the run completes and leaves the queue.
6. The run history shows the original failure, the retries and the manual rerun, with who
   triggered it.

Secondary journeys:

- A builder defines a workflow (trigger, then steps), runs it once in test mode, and enables it.
- An event arrives from a simulated webhook and the matching workflow runs within seconds.
- A manager reads the history of one workflow for the past week: runs, success rate, duration.

## Core modules

| Module                        | What it does                                                                      | Must-have for a first version? |
| ----------------------------- | --------------------------------------------------------------------------------- | ------------------------------ |
| Workflow definitions          | A named workflow: one trigger and an ordered list of steps with configuration     | yes                            |
| Triggers                      | Schedule (cron with a timezone), event (webhook or internal), manual              | yes                            |
| Execution engine              | Runs steps in order on a job queue, passes data between steps, enforces timeouts  | yes                            |
| Run history                   | Every run and step with status, start, duration, attempts, error                  | yes                            |
| Retries and failure handling  | Backoff with a limit per step; a run that exhausts retries is marked failed       | yes                            |
| Needs-attention queue         | Failed and stuck runs awaiting a person: rerun, skip step, or dismiss with a note | yes                            |
| Monitoring view               | Health now: running, failed, queued, next scheduled, recent activity              | yes                            |
| Simulated connectors          | Stand-ins for external systems with realistic latency and failures                | yes                            |
| Enable, disable and pause     | Per workflow, plus a global stop                                                  | yes                            |
| Workflow editing in the UI    | A form-based editor for trigger and steps                                         | later (seed definitions first) |
| Conditions and branching      | If/else, loops over items                                                         | later                          |
| AI step                       | A bounded model call (classify, extract, summarise) with validated output         | later (optional)               |
| Human approval step           | A run waits for a person's decision                                               | later                          |
| Alerts                        | Notify on failure through a connector                                             | later                          |
| Credentials vault, versioning | Real secrets management; definition history                                       | later                          |

## Data model starting point

| Entity                   | Key fields                                                                                                            | Relationships                                  |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `workflows`              | name, description, is_enabled, current version                                                                        | Has triggers, steps, runs                      |
| `workflow_versions`      | workflow_id, version, definition (validated JSON), created_by                                                         | A run points at the version it executed        |
| `triggers`               | workflow_id, type, cron expression, timezone, event key                                                               | Schedule or event                              |
| `connectors`             | key, name, kind, is_simulated, configuration                                                                          | Used by steps                                  |
| `runs`                   | workflow_id, version, trigger type, dedup key, status, started_at, finished_at, duration, triggered_by                | Has step runs                                  |
| `step_runs`              | run_id, step key, order, status, attempt, started_at, finished_at, duration, input, output, error code, error message | One row per attempt                            |
| `events`                 | key, payload, received_at, dedup key, processed_at                                                                    | Incoming events                                |
| `attention_items`        | run_id, reason, status, resolved_by, resolution note                                                                  | The queue                                      |
| `connector_calls` (demo) | connector, operation, payload, result                                                                                 | The "outbox" showing what would have been sent |

Traps specific to this domain:

- **A run executes a fixed version.** Editing a workflow must not change runs in flight or
  the meaning of past history.
- **Deduplicate triggers.** A unique key per run (workflow plus scheduled time, or event ID)
  so a scheduler restart, two workers or a redelivered webhook cannot start the same run twice.
- **Attempts are rows, not overwrites.** Keep every attempt of a step with its own error and
  duration.
- **Schedules have a timezone.** "Every day at 07.00" means 07.00 WIB for this business;
  store the zone with the cron expression, store instants in UTC, and compute the next run in
  the zone.
- **Status is one constrained column** per run and per step (queued, running, succeeded,
  failed, cancelled, waiting), with written transitions.
- **Detect stuck runs.** A worker that dies leaves a run "running" forever unless there is a
  heartbeat or a timeout sweep.
- **Payloads may contain personal data and secrets.** Decide what is stored, redact known
  sensitive fields, set a retention period, and cap payload size.
- **Step inputs and outputs are untrusted.** Validate each against a schema, including
  anything a connector or model returns.

## Key screens

- **Monitoring (landing)** — is everything all right — a row of figures (running, failed in
  24 hours, needing attention, next scheduled), then a table of workflows with last run,
  status, success rate and next run. Desktop first; readable on phone.
- **Needs attention** — what must I deal with — list rows ordered by age with workflow,
  failed step, error summary and actions. Empty state says nothing needs attention.
- **Run history** — what ran and when — dense table filtered by workflow, status and period;
  status, trigger, start in WIB, duration. Paginated.
- **Run detail** — what happened in this run — vertical step timeline with status, duration
  and attempts; selecting a step shows input, output and error in a side panel (split view).
- **Workflow list** — what exists — table with enabled toggle, trigger summary, last result.
- **Workflow detail** — what this workflow does — trigger and steps as a numbered sequence,
  with configuration as key/value; recent runs beneath; run-now and enable actions.
- **Connectors** — what it talks to — table marking each connector as simulated, with the
  recent calls list (the demo outbox).

A node-and-wire canvas is not a default. A numbered sequence shows a linear workflow more
clearly and costs far less to build.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`).

| Concern                  | Default                                                                                                                  | Why                                                                             | Consider instead when                                                                                               |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Language and runtime     | TypeScript (strict) on Node.js                                                                                           | One language for UI, engine and connectors                                      | Steps do heavy data work or scraping → Python jobs beside the app                                                   |
| Web application          | Next.js (App Router)                                                                                                     | Default for an authenticated, table-heavy UI                                    | The UI is very small → server-rendered pages from the Node service                                                  |
| Job queue and scheduling | pg-boss on PostgreSQL                                                                                                    | Queue, retries and cron in the database already in use; no extra infrastructure | High throughput or existing Redis → BullMQ; integration-heavy flows where building an engine is not the point → n8n |
| Worker                   | A separate process from the same codebase and image                                                                      | Runs outlive requests; the web server must not execute them                     | A tiny demo → in-process worker, stated as a limitation                                                             |
| Database                 | PostgreSQL                                                                                                               | Run history, uniqueness for dedup keys, queue storage                           | —                                                                                                                   |
| Data access              | Drizzle ORM with SQL migrations                                                                                          | Default                                                                         | Team prefers Prisma                                                                                                 |
| Workflow definitions     | JSON validated with Zod, steps implemented as typed functions in code                                                    | Safe and testable; no arbitrary user code                                       | End users must compose arbitrary logic → that is a different product                                                |
| Connectors               | An adapter interface per external system, with a simulated implementation                                                | The demo runs with no real credentials; real ones slot in later                 | —                                                                                                                   |
| AI step (optional)       | A model call behind an adapter, structured output validated with Zod, token and time limits                              | Bounded and replaceable; fake it in tests                                       | Not needed → leave it out                                                                                           |
| Live updates             | Polling on an interval                                                                                                   | Enough for run status                                                           | Sub-second updates are a named requirement → server-sent events                                                     |
| Tests                    | Vitest for the engine (retry, dedup, timeout) with fake time and connectors; Playwright for the failure-to-rerun journey | Failure paths are the product                                                   | —                                                                                                                   |

Job conventions (idempotency, recorded runs, timeouts, backoff) are in
`.claude/rules/backend-conventions.md`; the method is in the `automation-development` skill.

## Roles and permissions

| Role          | Can                                                                                                    | Cannot                                               |
| ------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| Viewer        | See monitoring, workflows and run history                                                              | See step payloads; trigger, rerun or change anything |
| Operator      | Everything a viewer can; see payloads; run now, rerun, skip, resolve attention items; pause a workflow | Edit definitions, connectors or users                |
| Builder       | Everything an operator can; create and edit workflows; enable and disable                              | Manage users or connector credentials                |
| Administrator | Everything, including connectors, users and the global stop                                            | Edit or delete run history                           |

Demo account plan: one viewer, one operator and one administrator with `example.com`
addresses, listed in the README and offered as labelled choices on the login screen. In a
public demo the operator account can run and rerun, but definitions are read-only.

## Demo data plan

- **Fictional business:** "Toko Online Contoh (Demo)", a small online shop in Yogyakarta
  selling snacks and coffee, taking orders through its web shop and chat.
- **Workflows (four to six, seeded):**
  - New order received (event) → check stock → create invoice → send confirmation message.
  - Daily sales summary at 07.00 WIB → collect yesterday's orders → build summary → send to owner.
  - Low-stock check every hour → list items under minimum → notify the stock keeper.
  - Unpaid order reminder, daily at 10.00 WIB → find orders unpaid for 24 hours → send reminder.
  - Optional: incoming customer message (event) → AI step classifies it (order, complaint,
    question) → route to the right queue.
- **History:** 30 days of runs dated relative to the seed run, a few thousand in total, mostly
  successful, with realistic durations, some retried successes, and a few open attention
  items so the queue is not empty.
- **Deliberate failures:** one connector with intermittent timeouts, one validation failure
  from a malformed event, one run stuck past its timeout.
- **Realism:** order payloads with fictional customers, products such as keripik singkong
  balado Rp 18.000 and kopi robusta 250 g Rp 55.000, order totals in rupiah, times in WIB.
- **Labelling:** a persistent "Demo — simulated connectors, no external system is contacted"
  bar; each connector tagged "simulated"; messages shown in the outbox, never sent.
- **Simulated:** every external system (web shop, stock system, invoicing, messaging, email),
  incoming events (a "send test event" button and a background generator), and the AI step
  unless a model key is configured, in which case it is still labelled and limited.
- **Reset:** an idempotent, deterministic seed restores definitions and history; on a public
  demo, restore on a schedule and cap what visitors can trigger.

## Design direction notes

The operator arrives either for a routine check or because something is wrong. In both cases
the question is "what needs me", and the answer must be on the first screen. That implies an
operational, dense, calm interface: tables, status with text labels, durations and times in
tabular figures, errors in plain words with the technical detail one step below, and the
failed thing always more prominent than the hundred that succeeded.

What makes this type look generic: a node-graph canvas as the centrepiece, dark "mission
control" styling, animated pulses and flowing lines, walls of green ticks, and a home page of
stat cards with no path to the problem.

Staying on RYDESON tokens: neutrals, type and spacing unchanged; colour used almost only for
status, sparingly, and never alone. Motion limited to confirming an action. Character comes
from the run timeline, the one element that shows what this product does, and from the
needs-attention queue being the visual priority.

## Risks and traps

- **Runaway automations.** A workflow that triggers itself, a loop over an unbounded list, a
  retry storm against a failing system. Set limits on steps per run, runs per workflow per
  hour and retries; provide a global stop.
- **Duplicate execution.** Two workers or a redelivered event sending the same message twice.
  Dedup keys on runs, and idempotency keys on side-effecting steps.
- **Retrying what must not be retried.** A timeout does not mean the call failed. Mark each
  step as safe to retry or not.
- **Silent failure.** A run that fails with nobody told, or that never starts because the
  scheduler is down. Missed schedules and stuck runs must surface in the queue.
- **Overlapping runs** of the same scheduled workflow when one run takes longer than the
  interval. Decide: skip, queue, or allow.
- **Secrets and personal data in run logs.**
- **Unbounded AI step.** No output schema, no cost or time limit, model output passed straight
  into a side-effecting step. Validate, limit, and keep a person in the loop for anything
  consequential. Treat model output and scraped or incoming content as untrusted input.
- **Schedule drift across time zones,** and history tables that grow without retention.
- **Building a general workflow builder.** The canvas editor consumes the project; the value
  is in execution and visibility.

## Scope for a first demonstrable version

In scope:

- Four seeded workflows with schedule, event and manual triggers.
- Execution on a queue with per-step retries, timeouts and deduplication.
- Run history and run detail with step timeline.
- Needs-attention queue with rerun and resolve; monitoring view.
- Simulated connectors with an outbox; enable, disable and global stop.

Explicitly out of scope:

- Visual canvas editor; workflow creation by end users.
- Real external integrations and credentials.
- Branching, loops and parallel steps.
- Alert delivery by real email or messaging.
- Multi-tenant workspaces; definition version history in the UI.
- The AI step, unless discovery promotes it.

## Questions to settle in discovery

1. Which fictional business and which three or four workflows make the value obvious to a
   non-technical owner?
2. Are workflows defined by developers in code and seed data, or must the demo include
   editing in the UI?
3. Is the optional AI step in scope, and if so with a real model call or a simulated one?
4. Which external systems are represented by simulated connectors, and how should they fail?
5. What may a public visitor do: only watch, or trigger and rerun?
6. What happens when a scheduled run overlaps the previous one or a schedule is missed?
7. Build the engine on a job queue, or demonstrate the same outcome on n8n with a custom
   monitoring view?
8. How long is run history kept, and how much of each payload is stored?
