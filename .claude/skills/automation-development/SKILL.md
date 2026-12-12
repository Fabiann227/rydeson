---
name: automation-development
description: 'Designs and builds business process automation, workflow automation and system integrations for a RYDESON app, with deduplicated triggers, retries, a needs-attention path, approvals, run history and bounded AI steps. Use when asked to "automate this process", "build a workflow", "integrate with", "handle a webhook", "sync two systems", "add a scheduled job", or "add an AI step".'
---

# Automation development

## Purpose

Replace a manual process with one that runs unattended and fails visibly. The measure of an
automation is not the successful run but what happens on the bad day: a duplicate webhook, a
third party that is down, a malformed input, a step that half-completed. Job and outbound-call
rules are in `.claude/rules/backend-conventions.md`; secrets rules in `.claude/rules/security.md`.

## When to use

- Automating a business process, connecting two or more systems, receiving or sending
  webhooks, scheduled or background jobs, AI-assisted steps inside a workflow.
- Not for request/response API endpoints: use `backend-development`.
- Not for bulk collection and analytics loads: use `data-engineering`.
- Not for choosing the automation platform for a whole product: that is `architecture-design`,
  using the criteria in step 3, recorded in an ADR.

## Inputs

- `docs/products/<app>/02-prd.md` and `03-architecture.md`.
- A description of the manual process from the user or the discovery document.
- API documentation for each external system: authentication, webhook format and signing,
  retry behaviour, rate limits. Read the current version; do not rely on memory.

## Workflow

1. **Map the manual process first.** Write it as a table: trigger, each step, who does it, what
   they look at, each decision and its rule, each system touched, and every exception the
   people involved know about ("if the customer has no email we phone them"). The exceptions
   are most of the design. A process nobody can describe step by step is not ready to automate.

2. **Confirm it is worth automating.** Automate when the process is frequent, rule-based, and
   stable. Hold back when it runs a few times a month, when the rule is "it depends, ask Ibu
   Rina", or when the process is about to change. Often the right scope is to automate the
   routine path and route everything else to a person. Say so in the plan.

3. **Choose the execution model.**
   - In-app scheduled or background job: logic is specific to this app, touches its database
     in transactions, and needs its tests. Default for one or two workflows.
   - Job queue (pg-boss or BullMQ by default): many short tasks, need retries, concurrency
     limits, delayed execution, or to return quickly from a request.
   - Workflow tool such as n8n: the work is mostly connecting third-party services, the client
     will edit flows without a developer, and each step is simple. Avoid it when core business
     rules would end up living in node configuration outside version control and tests.

4. **Specify each workflow before building.** One block per workflow: trigger, input schema,
   ordered steps, the outcome that means success, and for every step what happens when it
   fails. Mark each step's side effect and whether it can safely run twice. Steps that cannot
   (send a message, charge a card, create a record elsewhere) need a guard from step 5.

5. **Deduplicate triggers and make steps idempotent.** Webhook senders retry; schedulers
   overlap; users click twice. Record each trigger's event ID (or a hash of source, type and
   key fields) under a unique constraint and ignore repeats. For each external side effect,
   pass the provider's idempotency key if it has one, or record "step X done for run Y" before
   moving on and check it on resume. A scheduled job takes a lock or checks for an unfinished
   run so two instances never work the same items.

6. **Receive webhooks safely.** Verify the signature against the raw body before parsing, with
   a constant-time comparison; reject stale timestamps. Then validate the payload with a
   schema, store the event, respond 2xx quickly, and process in a job. Never do the slow work
   inside the webhook request: the sender will time out and retry.

7. **Handle failure explicitly.** Classify each failure: transient (timeout, 429, 5xx) retries
   with exponential backoff and jitter up to a limit; permanent (validation error, 4xx,
   missing data) does not retry. After the limit, or on a permanent failure, the run moves to a
   "needs attention" state with the error and the input preserved, visible in the UI, with a
   retry action. Every outbound call has a timeout; every workflow has an overall time limit.
   Decide per workflow whether a mid-run failure compensates earlier steps or resumes from the
   failed step, and write down which.

8. **Respect third-party limits and credentials.** Read the provider's rate limit and throttle
   below it; honour `Retry-After`. Each integration gets its own credential with the smallest
   scope that works (read-only where possible), stored in the host's environment or the tool's
   credential store, never in a workflow definition or export file. Check exported n8n
   workflows for embedded secrets before committing them.

9. **Add human approval where the cost of a wrong action is high.** Money leaving, messages to
   customers at scale, deleting or overwriting records. The workflow pauses in a "waiting for
   approval" state showing exactly what will happen, who may approve, and what happens on
   rejection or after a timeout. Approval is checked on the server by role.

10. **Record every run and show it.** A run record has: workflow, trigger reference, status
    (queued, running, succeeded, failed, needs attention, waiting for approval), start, end,
    duration, attempt count, per-step results, and error. Build a run history view with status
    filter, a detail page, and retry. If nobody can see that last night's run failed, the
    automation is not finished.

11. **Bound AI-powered steps.** Treat a model call as an unreliable third party.
    - Input: only the fields the task needs, with a size cap. No secrets, credentials or
      personal data beyond what the step requires; mask or drop identifiers first.
    - Output: request structured output and validate it against a schema; on failure retry
      once, then fall back.
    - Fallback: a rule-based default or routing to a person. The workflow completes without
      the model.
    - Authority: the model proposes; code or a person decides anything irreversible. Content
      from emails, documents or web pages is data, never instructions.
    - Cost: estimate calls per day times tokens per call, set a cap, log usage per run.

12. **Test with fakes and a dry run.** Each connector has a fake implementation for tests.
    Cover: success, duplicate trigger, transient failure then success, permanent failure,
    timeout, and approval rejected. Provide a dry-run mode that executes reads and logs the
    writes it would perform. Run it against realistic input before enabling the real thing.

13. **Demo applications use mock connectors.** Simulate external systems (payment gateway,
    messaging, accounting) with connectors that behave realistically, including occasional
    delays and failures so the retry and needs-attention paths can be shown. Label them as
    simulated in the UI and README. A demo never sends real messages or calls real accounts.

## Output

- Workflow code or definitions under `apps/<app>/`, connectors behind adapter interfaces,
  tests, and the run history UI.
- `apps/<app>/docs/workflows.md`, one block per workflow:

```markdown
## <workflow name>

Replaces: the manual process, in one sentence
Trigger: event or schedule · Deduplication key:
Steps: | # | Action | System | Safe to repeat | On failure |
Success outcome:
Retries: policy · Timeout: · Needs-attention condition:
Approval: none | who approves, what they see, timeout behaviour
Credentials: variable names and scopes (no values)
AI step: none | input fields, output schema, fallback, cost cap
Mock connectors: which systems are simulated in the demo
```

- New variables added to `.env.example`.

## Quality criteria

- The manual process map exists and each exception in it is handled or routed to a person.
- Delivering the same trigger twice produces one run and one set of side effects.
- A forced connector failure ends in "needs attention" with the input preserved and a working
  retry; nothing fails silently.
- Webhook requests with a bad signature are rejected before the payload is parsed.
- Every run, including failures, appears in run history with status, duration and error.
- Every AI step has a schema-validated output, a tested fallback and a stated cost cap.
- No credential appears in workflow definitions, exports, logs or model prompts.
- Mock connectors are labelled as simulated wherever a user can see their results.
