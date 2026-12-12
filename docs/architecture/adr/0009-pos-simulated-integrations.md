# 0009. The four external integrations of Takar POS are simulated as data, with no outbound call

|        |            |
| ------ | ---------- |
| Status | Accepted   |
| Date   | 2026-11-26 |
| Scope  | `apps/pos` |

## Context

PRD revision 2 of Takar POS names four external integrations: data synchronisation through
Firebase, WhatsApp notification through Fonnte, Instagram promo publication, and attendance with the
device camera. The owner's decisions of 2026-11-26 settle what each one is in this product:

1. Takar POS stays a **public demo**: shared dataset, hourly reset, published credentials, no
   personal data, no metered spend.
2. **No Firebase and no external store.** One server gives the rollup and the multi-device access
   the owner described; nothing is offline.
3. **Fonnte is a simulated outbox**: the message that would be sent is composed, shown and logged,
   and nothing leaves the server.
4. **The attendance camera opens and the frame is discarded in the browser**; the record carries the
   marker "foto simulasi" and no image.
5. **The promo is an in-store promo with copy-ready terms**; nothing is published to Instagram.

The constraints these have to live inside: FR-35 (no email, no message, no external service called
on a visitor's behalf, no file upload), FR-57, FR-64 and FR-65 (nothing published, a message log
first, no external synchronisation), NFR-7 (no personal data), NFR-15 (zero bytes of camera image
data reach the server), NFR-16 (no external service is called, verified by monitoring egress), and
NFR-18 (every screen representing an external system carries the word "simulasi" in the same view
as the control, in both languages). The credentials are public, so anything the demo can be made to
send, any visitor can make it send.

The decision is not _whether_ to simulate — the owner settled that — but **how**, so that the
simulation is honest in the data and not only in a label, and so that a later real integration is a
new ADR rather than a quiet switch.

## Decision

We model each integration as data inside the application and build no adapter, no client, no
credential and no switch.

1. **WhatsApp: a stored outbox that nothing reads from.** `message_outbox` rows are appended inside
   the same transaction as the event that causes them, so the outbox can never disagree with the
   data. Its `status` column carries `CHECK (status = 'not_sent')`: **the schema is incapable of
   recording a send.** `recipient_label` holds a role and a branch name, never a telephone number,
   and no column in the application can hold one. The rendered message text is stored in the
   actor's language so the owner sees exactly what would have been sent. Seven events are recorded
   (deposit submitted, deposit decided, daily closing, stock variance submitted, transaction voided,
   promo limit reached, nobody clocked in). The owner reads them at `/pengaturan/pesan` under a
   persistent "Simulasi — tidak dikirim / Simulated — not sent" marker. No endpoint creates or sends
   a message.
2. **Attendance: a browser-only preview and a marker.** No table in the schema has an image column
   and no request schema has an image property. `photo_marker` admits exactly two values,
   `foto_simulasi` and `tanpa_foto`. The page states, before the permission prompt, that the
   preview stays on the device and that no image is taken; `getUserMedia` shows a preview in a
   `<video srcObject>`; the confirm action stops every track and posts
   `{ id, kind, photoMarker }`. **No frame is ever read into a canvas**, which is stronger than
   FR-54's wording and is what makes NFR-15 provable rather than asserted. The record shows one
   shared placeholder asset whose own artwork says "foto simulasi".
3. **Instagram: a caption derived at read time.** `promoCaption(promo, branchNames, locale)` is a
   pure function and its result is **not stored**, so it cannot drift from the promo. The owner
   copies it out. There is no Instagram entity, schedule, token or metric, and no column that could
   hold one.
4. **Synchronisation: no object at all.** There is no sync status, no last-synced column and no
   indicator, by decision: an indicator that always says "synced" would be an ornament shaped like
   a lie. FR-65's requirement — one server holds one copy of the data and any branch's action is
   visible to the owner on the next load — is a property of the design. `/pengaturan` instead shows
   a read-only list of all five simulated things (payment, WhatsApp, Instagram, attendance
   photograph, synchronisation) from a constant in `domain/integrations.ts`, each with the state
   "Simulasi" and one sentence on what the real thing would do and what this build does instead. No
   table stores a switch, because no switch may be changed in the public demo.
5. **One lint rule carries the whole claim.** `fetch` and the Node HTTP modules may not be called
   from any file under `src/features` or `src/lib` except `src/lib/api-client.ts`, which runs in
   the browser (ESLint `no-restricted-syntax` and `no-restricted-imports`). FR-35 and NFR-16 are
   therefore kept by the build, not by review, and QA's egress monitoring is a confirmation rather
   than the only control.

## Alternatives considered

| Option                                                               | Why it was not chosen                                                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Real integrations in the public demo                                 | Published credentials mean any visitor could make the demo send WhatsApp messages to the configured number, post to a real Instagram account, and spend metered money. Firebase's paid plan is pay-as-you-go beyond its no-cost quota, so anonymous traffic makes the cost open-ended. It also contradicts FR-35 and the PRD's own analysis (open decisions b, c, e). |
| Real adapters behind a feature flag, defaulting to off               | The code, the credential handling and the egress path would exist and be one environment variable away from being live on a demo whose passwords are published. It also needs a stored switch, a secret, failure handling (NFR-16) and a decision about whose telephone number is used — none of which any requirement in this revision asks for.                     |
| An interface with a `NoopWhatsAppClient` and a future `FonnteClient` | A speculative abstraction for a second implementation that does not exist and whose shape is unknown (the owner has not confirmed a single message or recipient). The append call is one function; when a real client is wanted, the ADR that introduces it also introduces the seam.                                                                                 |
| A `sent_at` column on the outbox, left null                          | A nullable "sent" column invites a future writer and makes a screenshot of the table ambiguous. A one-value CHECK makes the claim structural.                                                                                                                                                                                                                         |
| Capture the attendance frame to a canvas and then discard it         | Closer to FR-54's literal wording, but it is theatre: it puts image bytes in page memory for no purpose and makes "zero bytes reach the server" an argument about code paths rather than a property of the request schema. Listed as an open issue for the PRD owner instead.                                                                                         |
| Store the attendance photograph and delete it at the hourly reset    | The demo would hold photographs of real strangers for up to an hour, reachable by any other visitor with the published owner password. Rejected in the PRD's own analysis and by `.claude/rules/security.md`.                                                                                                                                                         |
| Store the generated promo caption                                    | It would need to be regenerated on every edit and would silently go stale if an edit missed it. A pure function cannot be stale.                                                                                                                                                                                                                                      |
| A "last synchronised" indicator that always shows the current time   | It would be a false claim about a system that does not synchronise, against non-negotiable 1 (no invented facts) and NFR-18's honesty requirement.                                                                                                                                                                                                                    |

## Consequences

- The demo runs with **no third-party credential at all**: there is nothing to configure, nothing
  to rotate, nothing to pay for, and no egress to allow. The container could be denied outbound
  network access entirely and behave identically.
- The design of each integration is demonstrable to a visitor — the events, the recipients, the
  message text, the camera permission flow and its failure path, the caption — which is what the
  portfolio piece is for.
- The honesty of the simulation is enforced by the schema and the linter rather than by labels
  alone: a one-value status column, an enumeration with no image member, no image property in any
  request schema, and a lint rule that fails the build on an outbound call. A reviewer can check
  all four by reading the schema.
- What becomes harder: a real integration later is not a configuration change. It needs a new ADR,
  a credential, failure handling (NFR-16), a decision on personal data (telephone numbers,
  photographs, retention), and in the WhatsApp case a `sent_at`/`status` widening that supersedes
  this ADR's point 1. That friction is intended — PRD open decision (a) says a real deployment is
  a separate brief.
- The attendance page needs `Permissions-Policy: camera=(self)` on that path only; the default
  header blocks the camera for every other page, which is where it should stay.
- Revisit when: the PRD owner adopts the "real system" reading of open decision (a); or the owner
  confirms a message list, a recipient and a paid Fonnte package for a private instance. Either way
  this ADR is superseded, not edited.
