# Blueprint: Internal Management System

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

An organisation runs an internal process through spreadsheets, paper forms and chat messages.
Nobody can say with confidence who has a request, at which stage it is, or who may see what.
An internal system gives the process one record, a defined path through approvers, and a
history of every action.

A RYDESON demo of this type must prove one concrete process end to end, with roles that
really restrict access and an audit trail that answers "who did what, when". The default
process for the demo is **purchase requests**; leave requests are the alternative. A generic
"admin panel" with unrelated CRUD screens proves nothing and is not the target.

## Typical users and their jobs

| User                         | Context of use                                            | Main jobs                                                                      |
| ---------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Requester (any staff member) | Desktop or phone, occasional, wants it over with          | Submit a request, see where it is, respond when it is sent back                |
| Approver (department head)   | Phone or desktop, between other work, several items a day | Review what is waiting, approve, reject or return with a note                  |
| Finance or final approver    | Desktop, daily batch                                      | Check budget and amount, give final approval, mark as ordered or paid          |
| Administrator                | Desktop, occasional                                       | Manage users, roles, departments and approval thresholds; read the audit trail |
| Auditor or director          | Desktop, rare                                             | Search past requests and read their full history without changing anything     |

## Primary journey

A purchase request goes from submission to final approval.

1. The requester opens "new request", adds line items (description, quantity, estimated unit
   price), a reason, and an optional attachment; the total is calculated.
2. Submits; the system determines the approval route from the department and the amount.
3. The department head sees the request in "waiting for me", opens it, and approves.
4. Because the total is above the threshold, it moves to finance; finance approves.
5. The requester sees the status change to approved, with each step, person and time listed.
6. Anyone with access can read the request's history from draft to decision.

Secondary journeys:

- An approver returns a request for revision; the requester edits and resubmits.
- An administrator changes a user's role or department and the change appears in the audit log.
- An auditor searches all requests by number, requester, status or date range.

## Core modules

| Module                         | What it does                                                       | Must-have for a first version? |
| ------------------------------ | ------------------------------------------------------------------ | ------------------------------ |
| Authentication and roles       | Sign-in; role and department decide access                         | yes                            |
| Request records                | Create, edit as draft, view, list own requests                     | yes                            |
| Approval workflow              | Route by rule, approve, reject, return for revision, resubmit      | yes                            |
| Work queue                     | "Waiting for me" and "my requests" as the landing view             | yes                            |
| Audit trail                    | Append-only record of every state change and administrative action | yes                            |
| Search and filters             | By number, requester, department, status, date; state in the URL   | yes                            |
| User and department management | Create users, assign role and department                           | yes                            |
| Attachments                    | Quotation or supporting file on a request                          | later                          |
| Notifications                  | In-app list; email simulated                                       | later                          |
| Delegation and escalation      | Acting approver during absence; reminders for stale items          | later                          |
| Configurable workflows         | Editing routes and thresholds in the UI                            | later (seed one rule set)      |
| Reports                        | Counts and amounts by department and period, cycle time            | later                          |
| Vendor and budget master data  | Vendors, budget lines, budget checks                               | later                          |

## Data model starting point

| Entity                   | Key fields                                                                                                          | Relationships                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `departments`            | name, code                                                                                                          | Has many users and requests                   |
| `users`                  | name, email, role, department_id, is_active                                                                         | Requester, approver, actor in the audit log   |
| `purchase_requests`      | request number, requester_id, department_id, title, reason, status, total amount, submitted_at, decided_at, version | Has items, approval steps, attachments        |
| `purchase_request_items` | request_id, description, quantity, unit, estimated unit price, line total                                           | Parts of a request                            |
| `approval_rules`         | department or all, minimum amount, step order, approver role                                                        | Used to build the route at submission         |
| `approval_steps`         | request_id, step order, approver role, assigned user, status, decided_by, decided_at, note                          | The route of one request, fixed at submission |
| `audit_events`           | actor_id, action, entity type, entity id, before and after summary, created_at, request ID                          | Append-only                                   |
| `attachments`            | request_id, stored name, original name, type, size                                                                  | Optional                                      |

Traps specific to this domain:

- **Snapshot the route at submission.** Copy the applicable rules into `approval_steps` when
  the request is submitted. Changing a rule later must not reroute requests in flight.
- **Lock the content once submitted.** Approvers must approve what they saw. Editing is
  possible only in draft or after "returned"; resubmission restarts the route.
- **Status is one constrained column** with written transitions (draft → submitted → approved
  | rejected | returned → submitted …), not a set of booleans. See the `database-design` skill.
- **The audit trail is append-only.** The application's database role cannot update or delete
  it; it records the actor, not just the affected record.
- **Money as integer rupiah.** Thresholds compare against the stored total, computed once on
  the server from the lines.
- **Users are deactivated, never deleted,** so history keeps its names; decide what happens to
  steps assigned to a deactivated approver.
- **Request numbers** are unique, human-readable (for example PR-2026-0042) and generated
  safely under concurrency.
- **Time zones.** Store UTC; display in the organisation's zone with the label (WIB).
  "Submitted today" depends on it.
- **Leave-request variant:** date ranges, working days and public holidays, leave balances as
  a ledger of accruals and usage, and overlapping requests.

## Key screens

- **Work queue (landing)** — what needs me — two list sections, "waiting for my decision" and
  "my requests", as dense rows with number, title, amount, age and status. Desktop and phone.
- **Request list** — find any request I may see — table with filters and search, sortable,
  paginated. Desktop first.
- **Request detail** — understand and decide — split view: the request on the left (key/value
  header, line items table, total), the approval timeline and history on the right; decision
  actions fixed in view for the current approver. Stacks on phone, with actions at the bottom.
- **New or edit request** — submit correctly the first time — one form, line items as an
  editable table with a running total, errors beside fields.
- **Decision** — approve, reject or return — an inline panel with a required note for reject
  and return, not a chain of dialogs.
- **Audit log** — who did what — dense table, filter by actor, action, entity and date.
  Desktop.
- **Users and departments** — administer access — tables with a form page.
- **Permission denied / not found** — say which, without revealing that a hidden record exists.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`).

| Concern       | Default                                                                            | Why                                                                            | Consider instead when                                                 |
| ------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | --------------------------------------------------------------------- |
| Framework     | Next.js (App Router), TypeScript strict                                            | Mostly authenticated, form-and-table screens rendered on the server            | The client mandates another framework                                 |
| Database      | PostgreSQL                                                                         | Constraints, transactions, and role privileges for the append-only audit table | A single-user embedded demo → SQLite (loses the privilege separation) |
| Data access   | Drizzle ORM with SQL migrations                                                    | Default                                                                        | Team prefers Prisma                                                   |
| Auth          | Auth.js or Better Auth, credentials for demo accounts                              | Never hand-rolled                                                              | The organisation has single sign-on → its provider                    |
| Authorisation | One policy module called by every service function, tested as a matrix             | Keeps record-level rules in one place                                          | —                                                                     |
| Workflow      | A status column and a transition function in code                                  | One process does not need a workflow engine                                    | Many processes with editable routes are a named requirement           |
| Validation    | Zod, shared between form and server                                                | Default                                                                        | —                                                                     |
| Search        | PostgreSQL indexes and full-text search                                            | Enough for records of this volume                                              | —                                                                     |
| File storage  | Behind an adapter, outside the web root                                            | Per `.claude/rules/security.md`                                                | No attachments in the first version                                   |
| Styling       | Tailwind CSS v4 with `@rydeson/design-tokens`                                      | Default                                                                        | —                                                                     |
| Tests         | Vitest for transitions and the permission matrix; Playwright for submit-to-approve | State and access are the risks                                                 | —                                                                     |

## Roles and permissions

| Role                | Can                                                                                             | Cannot                                                                                             |
| ------------------- | ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Requester           | Create and edit own drafts; submit; view own requests and their history; resubmit when returned | See others' requests; edit after submission; approve anything                                      |
| Department approver | View requests of own department; decide on steps assigned to them                               | Decide on own request; see other departments; edit request content                                 |
| Finance approver    | View all submitted requests; decide on finance steps; mark as ordered                           | Edit request content; skip an earlier step                                                         |
| Administrator       | Manage users, departments and rules; read the audit log                                         | Approve requests by virtue of being administrator; edit or delete audit events or decided requests |
| Auditor (read-only) | Read all requests and the audit log                                                             | Change anything                                                                                    |

Demo account plan: one account per role plus a second requester in another department, so the
department boundary can be demonstrated. `example.com` addresses, listed in the README and
offered as labelled "sign in as" choices on the login screen. Seeded requests leave something
waiting in each approver's queue.

## Demo data plan

- **Fictional business:** "CV Contoh Mandiri Teknik (Demo)", a small engineering and
  fabrication workshop in Semarang with five departments: Produksi, Gudang, Keuangan, Umum
  and Pemasaran.
- **People:** 20–30 fictional staff with common Indonesian first names and no real identity
  data (no NIK, no phone numbers that could be dialled).
- **Requests:** 150–250 purchase requests over the last six months, dated relative to the
  seed run, in every status, with realistic items and amounts: kawat las 5 kg Rp 185.000,
  sarung tangan kerja 12 pasang Rp 240.000, kertas A4 5 rim Rp 275.000, toner printer
  Rp 950.000, laptop staf Rp 9.500.000. A few above the finance threshold, a few returned and
  resubmitted, some waiting several days.
- **Rules:** department head approves everything; finance also approves above Rp 5.000.000
  (an example threshold, confirm in discovery).
- **Labelling:** a persistent "Demo — simulated data" marker in the top bar and on the login
  screen.
- **Simulated:** email notifications (recorded in an in-app list, nothing sent), single
  sign-on, any link to accounting or purchasing systems, attachments (small placeholder
  documents marked as samples).
- **Reset:** an idempotent, deterministic seed script; on a public demo, restore on a
  schedule, since visitors will approve and reject requests.

## Design direction notes

Requesters come rarely and want to finish; approvers come often, in short bursts between
other work, and need to decide quickly without missing a detail. That implies operational
density: the queue as the home screen, compact rows, labels always visible, amounts in
tabular figures, the status and the next person responsible readable at a glance, and
keyboard-friendly forms. Decisions are consequential, so the action area is clear and a
reject or return always asks for a reason.

What makes this type look generic: an admin template with a dark sidebar full of icons, a
dashboard of stat cards as the home page, every entity as an identical CRUD table with a
modal form, and a rainbow of status badges.

Staying on RYDESON tokens: neutrals, type and spacing unchanged; blue for the single primary
action; a small fixed set of status styles, each with a text label. Character comes from the
split request view and its approval timeline, which is the one element this product has that
others do not.

## Risks and traps

- **Permission leaks.** A request from another department reachable by changing the ID; a
  list endpoint that returns everything and filters in the browser. Authorise per record on
  the server and test the whole matrix.
- **Self-approval and role confusion.** A department head approving their own request; an
  administrator able to approve everything. Decide the rules and enforce them.
- **Concurrent decisions.** Two approvers, or one double click, acting on the same step.
  Use a conditional update on the step status or a version column, and return a clear conflict.
- **Editing after approval,** or rerouting in-flight requests when rules change.
- **An audit trail that can be altered,** or that records the change but not who made it.
- **Dead ends.** An approver who has left; a step nobody is assigned to. Define the fallback.
- **Building a workflow engine.** Configurable routes, conditions and form builders are a
  different product. Hard-code one process well.
- **Sensitive data in logs and exports,** especially in the leave-request variant.

## Scope for a first demonstrable version

In scope:

- Purchase requests: draft, submit, approve, reject, return, resubmit.
- Two-level route by amount threshold, seeded rules.
- Work queue, request list with search and filters, request detail with history.
- Roles and department scoping; user and department management.
- Audit log view; demo accounts for every role.

Explicitly out of scope:

- Workflow designer, custom forms, more than one process.
- Budget checks, vendor master, purchase orders, goods receipt, payment.
- Real email or WhatsApp notifications; single sign-on.
- Delegation, escalation and reminders.
- Reports and dashboards; mobile app.

## Questions to settle in discovery

1. Which single process does the demo show: purchase requests, leave requests, or another?
2. How many approval levels, and what decides the route (amount, department, category)?
3. May an approver return a request for revision, or only approve and reject?
4. Who may see what: own requests, own department, everything?
5. What happens when an approver is absent or deactivated?
6. Are attachments needed in the first version?
7. Is the approver's main device a phone or a desktop?
8. Which events must the audit trail record beyond status changes (sign-ins, views, exports)?
