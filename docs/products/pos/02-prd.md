# Takar POS — Product Requirements

> **Revision 2, 2026-11-26.** This file replaces the 2026-11-25 PRD, which specified a
> single-shop demo with two roles. The owner has expanded the product to a multi-branch system
> with an owner and branch staff, 22 named menus, and four external integrations. Version 0.1.0
> of `apps/pos` implements revision 1 and is deployed; section 12 lists where this revision
> conflicts with what is built and what each conflict costs.

## Owner decisions carried from 2026-11-25 (unchanged)

1. **Product name: Takar POS**, shown with "oleh RYDESON" / "by RYDESON". A web search found no
   cashier product of that name; no trademark search was done.
2. **Demo business: "Kopi Sudut Pagi"**, a fictional coffee shop. Every page and receipt states
   that the business and all data are fictional.
3. **Two interface languages: Indonesian (default) and English**, with a visible switch. Every
   string lives in a message catalogue with `id` and `en` entries; the choice is remembered in a
   cookie. Seeded product, branch and category names stay Indonesian in both languages. Amounts
   stay "Rp 25.000" in both.
4. **One dataset shared by all visitors with an hourly reset; SQLite in one container (ADR 0006);
   tax off by default; no cash rounding.** Decision (a) in section 11 asks whether item 4 still
   holds now that the product holds attendance, petty cash and an activity log.

## Owner scope expansion — 2026-11-26 (the subject of this revision)

Stated by the owner, in Indonesian, as intent rather than as specification:

- **Two user types.** Owner manages the whole system and all branches. Staff (karyawan) has
  operational access limited to the one branch they are assigned to.
- **16 owner menus:** Dashboard, Laporan, Transaksi, Master Produk (price, HPP, recipes),
  Monitor Stok, Petty Cash, Setoran Kas, Catatan Karyawan, Absensi Karyawan, Kelola Staff,
  Kelola Pengeluaran, Kelola Cabang, Promo Instagram, Kelola Data, Log Aktivitas, Pengaturan.
- **6 staff menus:** Kasir, Riwayat Transaksi, Stok Harian, Pengeluaran, Setor Kas, Klaim Promo.
- **Staff explicitly cannot:** see HPP, see profit or margin, edit or delete transactions, or see
  the financial reports of another branch.
- **Supporting features named:** multiple branches; access by role and branch; data
  synchronisation through Firebase; activity logging; CSV export of transaction reports;
  WhatsApp through Fonnte; attendance using the camera; responsive on desktop and mobile;
  ingredient stock, packaging stock and distribution between branches.
- **Role matrix supplied by the owner** confirms: Kasir is not a main menu item for the owner but
  is the staff's first screen; all-branch dashboard, profit and margin reports, master products,
  transaction correction, staff management, branch management and central stock are owner-only;
  daily branch stock is for both; branch expenses are entered by staff for their own branch and
  managed by the owner for all; cash deposits are submitted by staff and confirmed by the owner;
  attendance is clocked in by staff and monitored by the owner; promos are created by the owner
  and claimed by staff.

The owner has **not** answered five questions that change what gets built. They are written as
assumptions with options and a recommendation in **section 11**, and the requirements below are
written for the recommended reading.

|              |                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Status       | Draft — scope expansion; five open decisions unanswered (section 11)                                                                            |
| Date         | 2026-11-26                                                                                                                                      |
| Supersedes   | Revision 1, 2026-11-25 (same path, in git history)                                                                                              |
| Discovery    | [01-discovery.md](01-discovery.md) — written for revision 1; users have changed                                                                 |
| Project type | Concept (public demo). See open decision (a)                                                                                                    |
| Built today  | `apps/pos` 0.1.0, revision 1, https://pos.76-13-22-7.sslip.io                                                                                   |
| Downstream   | [03-architecture.md](03-architecture.md) and [04-ui-plan.md](04-ui-plan.md) describe revision 1 and must be revised after this file is approved |

Requirement numbering: **no FR or NFR is renumbered.** FR-1 to FR-37 and NFR-1 to NFR-11 keep
the identities they had in revision 1, so the QA report, the architecture and `apps/pos/docs/api.md`
stay traceable. A requirement whose wording changed is marked **(amended)**; new requirements
start at FR-38 and NFR-12.

## Owner decisions — 2026-11-26 (answers to section 11)

Given by the owner after this revision was drafted. Section 11 keeps the reasoning; these are
the answers, and they are what the architecture follows.

1. **Takar POS stays a public demo.** Every feature below is built in full, but the four
   external integrations are simulated and labelled as such, exactly as QRIS already is. No
   credential, no metered spend, no personal data. The shared dataset and the hourly reset
   stand. A real deployment for a real business, if it ever happens, is a separate brief.
2. **No Firebase and no external store** (decision b). One server already gives the rollup and
   the multi-device access the owner described; nothing is offline. The word
   "synchronisation" in the spec is met by the branches reading and writing the same server.
3. **Fonnte WhatsApp is a simulated outbox** (decision c): the message that _would_ be sent is
   composed, shown and logged, and nothing leaves the server. The screen says so.
4. **Attendance opens the camera and discards the frame in the browser** (decision d). The
   record is stored with the label "foto simulasi" and no image. No stranger's face is ever
   written to the demo.
5. **Promo is an in-store promo with copy-ready terms** (decision e). Nothing is published to
   Instagram; the owner copies the caption out.
6. **Product photographs: free stock photography** under a licence that permits commercial use,
   stored in the repository with the licence and source of each file recorded. 30 of them are in
   place under `apps/pos/public/products/` (CC0 or public domain, found through Openverse on
   2026-11-26, 440 x 440 WebP). Six products have no photograph and use a placeholder tile. They
   appear on the owner's product screens **and** on Kasir; Kasir serves a small variant, because
   that screen's largest-paint time is already the tightest on the product (QA open item 1), and
   the UI plan must measure it rather than assume.

Defaults chosen for the open items in section 13, so the build can proceed:

- Selling price and HPP are the same at every branch; only stock and settings are per branch.
- A staff account belongs to exactly one branch.
- Recipes compute HPP; they do not consume ingredient stock automatically.
- Transaction numbers carry the branch code, which also settles the recurrence defect QA found.
- Seeded branches, seeded staff and the two demo accounts cannot be deactivated or deleted by a
  visitor, so one visitor cannot lock the others out before the next reset.
- Version 0.1.0 stays live, and the catalog entry keeps pointing at it, until revision 2 is
  deployed in its place.

## 1. Overview

Takar POS is a point of sale and branch-operations system for a small Indonesian food and
beverage business that runs more than one outlet. Staff at a branch sell, report the day's
stock, record branch expenses and hand over cash; the owner, away from the counter, sees every
branch in one place, knows revenue, cost of goods and margin, controls the catalogue and the
central store of ingredients and packaging, confirms what the branches hand in, and can see who
did what. It is published as a demonstration of RYDESON's work: a visitor signs in with a
published demo account, works as staff or as the owner, and every figure on the screen is
reproducible by hand. All business data is fictional and all external integrations are simulated
and labelled; no payment, message or Instagram post is real.

## 2. Target users

Real people who open the application are visitors. Each one plays one of two roles in the
fictional business. Jobs are referenced by the F-table and the stories below.

| User                 | Context of use                                                                                                   | Jobs to be done                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Visitor              | Evaluating RYDESON; phone or laptop; a few minutes; unaided                                                      | J0: try a working application and judge its quality                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| **Staff (karyawan)** | One branch, standing at the counter with a queue; phone first, then tablet; the whole shift; low light, one hand | **J10 (primary): ring up items, take payment, give change and a receipt.** J11: answer a question about an earlier transaction at my branch. J12: report what is on the shelf today. J13: record money spent at my branch. J14: hand the day's cash over and know it was received. J15: give a customer the promo they saw on Instagram. J16: show that I was at the branch when my shift started                                                                                                        |
| **Owner (pemilik)**  | Phone or laptop, away from the branches, once or twice a day, unhurried                                          | J1: see all branches at a glance. J2: know revenue, cost of goods, profit and margin. J3: keep products, selling prices and HPP right. J4: control central ingredient and packaging stock and send it to branches. J5: trust the cash — deposits, expenses, petty cash. J6: correct a mistaken transaction without erasing history. J7: run the people — staff accounts, attendance, their notes. J8: run a promo and see what it cost. J9: hold the system accountable — activity log, export, settings |

The owner also does the work revision 1 gave to a supervisor. There is no third role; see
section 9.

## 3. Business objective, business requirements and success criteria

**Objective.** A visitor who has never seen the application completes a sale as branch staff and
then, as the owner, finds that sale inside a multi-branch picture — in the branch's figures, in
the profit and margin report, in stock, in the cash the branch owes — unaided and within a few
minutes, and leaves with evidence that RYDESON builds correct, usable business software.

| ID   | Business requirement                                                                                                                                                                     |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| BR-1 | A first-time visitor can go from the sign-in page to a displayed receipt without instructions from outside the application.                                                              |
| BR-2 | Every figure shown — totals, change, stock on hand, cost of goods, profit, margin, expected cash, report sums — is reproducible by hand from the rules in section 7.                     |
| BR-3 | Nothing a visitor does can harm another visitor, persist beyond one reset cycle, or degrade other projects on the shared server.                                                         |
| BR-4 | Every page and every receipt states that the data is simulated; nothing implies real clients, results, payments, messages or Instagram activity.                                         |
| BR-5 | A staff session can never reach cost, margin, profit or another branch's data, by screen, by address, by API or by export. This is the one claim the product makes about access control. |
| BR-6 | No real person's photograph, phone number or name is stored by the public demo.                                                                                                          |

Success criteria — things to look for once it is live. None is a measured result; RYDESON has no
track record to cite (`docs/company/identity.md`).

- An unassisted visitor on a phone goes from sign-in to a displayed receipt without asking for help.
- A sale made as staff at one branch appears, without a manual step beyond reloading, in that
  branch's figures, in the owner's all-branch dashboard, in the branch's stock and in the cash
  the branch is expected to deposit.
- A reviewer who picks any sale, any report range, any deposit and any promo can reproduce every
  figure by hand and get the same answer.
- A reviewer who signs in as staff and then tries every owner address, endpoint and export finds
  no cost, margin or other-branch figure anywhere.
- At any hour the public demo shows only plausible coffee-shop content with the simulation label
  on every page, and no photograph of a real person.

## 4. Core features

| ID   | Feature                                                                                        | Serves job     | Priority |
| ---- | ---------------------------------------------------------------------------------------------- | -------------- | -------- |
| F-1  | Sign-in, two roles, branch assignment, server-enforced role and branch scope                   | J0, BR-5, all  | must     |
| F-2  | Branches (Kelola Cabang)                                                                       | J1, J4         | must     |
| F-3  | Staff accounts (Kelola Staff)                                                                  | J7             | must     |
| F-4  | Sale at a branch (Kasir) with receipt                                                          | J10            | must     |
| F-5  | Transactions: history for staff (own branch), review and correction for the owner              | J11, J6        | must     |
| F-6  | Master products: selling price and HPP (Master Produk)                                         | J3, J2         | must     |
| F-7  | Branch stock: owner monitor with low-stock warning, staff daily stock report                   | J4, J12        | must     |
| F-8  | Reports and analysis: revenue, cost of goods, profit, margin, by branch                        | J2, J1         | must     |
| F-9  | Dashboard across all branches                                                                  | J1             | must     |
| F-10 | Public-demo safeguards: labels, scheduled reset, input, rate and volume limits                 | J0, BR-3, BR-4 | must     |
| F-11 | Expenses: staff records own branch, owner manages all (Pengeluaran)                            | J13, J5        | should   |
| F-12 | Cash deposits: staff submits, owner confirms and reconciles (Setor Kas)                        | J14, J5        | should   |
| F-13 | Petty cash per branch                                                                          | J5             | should   |
| F-14 | Central ingredient and packaging stock, and distribution to branches                           | J4             | should   |
| F-15 | Attendance with a camera photo (Absensi)                                                       | J16, J7        | should   |
| F-16 | Promo: owner defines and runs, staff records a claim (Promo / Klaim Promo)                     | J8, J15        | should   |
| F-17 | Activity log (Log Aktivitas)                                                                   | J9             | should   |
| F-18 | Staff notes to the owner (Catatan Karyawan)                                                    | J7             | should   |
| F-19 | Recipes and recipe-derived HPP                                                                 | J3, J2         | should   |
| F-20 | CSV export of the transaction report (owner only)                                              | J9             | should   |
| F-21 | Kelola Data beyond export: retention, archive, bulk correction                                 | J9             | later    |
| F-22 | Settings and integrations: WhatsApp via Fonnte, external synchronisation, Instagram publishing | J9             | later    |

Ten features are "must" against twelve "should" or "later". The must list is the spine the rest
hangs on: without branches, staff accounts, a sale, a correction, HPP, stock, a profit report, a
dashboard and the demo safeguards, nothing else in the owner's list has anything to attach to.
Everything that depends on a paid third party or on a decision the owner has not made is
"later" (F-21, F-22) or is specified with its external part simulated (F-15, F-16).

## 5. User stories

Acceptance criteria are checkable by observation. Each story has at least one criterion for what
happens when it goes wrong.

### F-1 Sign-in, roles and branch scope

**As a** visitor, **I want** to enter as the owner or as the staff of a named branch with one
action, **so that** I can start trying immediately.

- [ ] The sign-in page lists the demo accounts with their credentials and a one-action sign-in for
      each; a staff account lands on Kasir for its branch, the owner lands on the dashboard.
- [ ] Every page of a staff session names the branch the session is scoped to.
- [ ] Given wrong credentials, a message says sign-in failed without saying which field was wrong.
- [ ] Given a staff session, requesting any owner-only page, endpoint or export returns "not
      permitted" and no owner data; requesting a record belonging to another branch returns
      "not found".
- [ ] Given a staff session, no response body, page, print output or export anywhere in the
      application contains a cost, HPP, profit or margin value.

### F-2 Branches

**As the** owner, **I want** to create and maintain branches, **so that** every sale, expense and
stock movement belongs somewhere.

- [ ] A new branch appears in the branch filter of every owner report and dashboard on the next load.
- [ ] A deactivated branch accepts no new sale, expense, deposit or attendance, and keeps all its
      history and report figures.
- [ ] A branch that has any sale, staff member, stock balance or cash record cannot be deleted; the
      message says which of those blocks it.
- [ ] Invalid input (duplicate branch name or code, name too long, disallowed characters) is
      rejected with a message next to the field and the entered values kept.

### F-3 Staff accounts

**As the** owner, **I want** to create a staff account for one branch and deactivate it later,
**so that** only the right person has access to that branch.

- [ ] A created staff account can sign in, lands on Kasir, and is scoped to exactly the branch it
      was assigned.
- [ ] Moving a staff member to another branch changes what new records they create and what they
      can read from the next request; records they created before keep their original branch.
- [ ] A deactivated account cannot sign in and its existing session stops working at the next request.
- [ ] A staff account cannot create, edit or deactivate any account, including its own.

### F-4 Sale at a branch

**As** branch staff, **I want** to build an order and take payment on one screen, **so that** the
customer leaves with the right change and a receipt.

- [ ] Given the branch catalogue, typing two or more characters or choosing a category shows
      matching active products within 100 ms, with no network request per keystroke or per order change.
- [ ] Given an order, the subtotal, discount, promo, tax (if enabled) and total shown always equal
      the values computed by FR-11 to FR-14.
- [ ] Given cash received below the total, the sale cannot be completed and the shortfall is shown
      in rupiah.
- [ ] Given a completed sale, the receipt shows the fields in FR-19, including the branch name, and
      the browser's print output contains the receipt only.
- [ ] A three-item cash sale takes at most 8 user actions from an empty order to the receipt.
- [ ] A sale is recorded against the branch of the session and against no other branch, whatever
      the request contains.

### F-5 Transactions: history and correction

**As** branch staff, **I want** to reopen a transaction of my branch, **so that** I can answer a
customer. **As the** owner, **I want** to review any branch's transactions and correct a mistaken
one with a reason, **so that** reports and stock are right and history is not erased.

- [ ] A staff session sees only transactions of its own branch, has no correction action, and a
      direct correction request from it is refused.
- [ ] The owner can filter transactions by branch, business-date range and status, and find one by
      its exact transaction number.
- [ ] Correcting (voiding) a transaction marks it void with who, when and why; its tracked items
      return to that branch's stock as new movements; the original transaction and movements stay visible.
- [ ] A voided transaction cannot be voided again or restored; a second attempt reports that it is
      already void and changes nothing.
- [ ] A voided transaction leaves the branch's expected cash for that date lower by its cash amount.

### F-6 Master products, price and HPP

**As the** owner, **I want** to maintain products, selling prices and HPP, **so that** the counter
sells the current menu and I know what each sale earns.

- [ ] A price or HPP change applies to the next sale; receipts, reports, profit and margin of
      earlier sales are unchanged.
- [ ] A deactivated product disappears from Kasir and stays in history and reports.
- [ ] HPP is visible to the owner and absent from every staff screen, response and export.
- [ ] Invalid input (duplicate SKU, price or HPP outside range, HPP above price accepted with a
      warning but recorded, disallowed characters, name too long) is rejected or warned with a
      message next to the field and the entered values kept.

### F-7 Branch stock and the daily stock report

**As the** owner, **I want** to see stock per branch with a low-stock warning, **so that** a
branch does not run out. **As** branch staff, **I want** to report what I counted today, **so that**
the record matches the shelf without me being able to change the record myself.

- [ ] For every tracked item at every branch, stock on hand equals the sum of that branch's
      movements for that item at all times.
- [ ] The owner's monitor lists items at or below their low-stock threshold, lowest first, with the
      branch named.
- [ ] A staff daily count that differs from the recorded stock creates a variance awaiting the
      owner, and does not change stock on hand.
- [ ] The owner confirming a variance creates one adjustment movement carrying the staff member's
      count, the owner's confirmation and the time; rejecting it changes no stock and tells the staff member.
- [ ] A count that is not a whole number from 0 to 9.999 is rejected at the field.

### F-8 Reports and analysis

**As the** owner, **I want** revenue, cost of goods, profit and margin for a period, per branch and
per product, **so that** I know what the business earned and where.

- [ ] For any range and branch selection, net sales equals the sum of totals of non-void
      transactions in scope, and each breakdown (by day, by branch, by product, by category, by
      payment method) sums to it.
- [ ] Cost of goods sold equals the sum of the HPP snapshots of the lines of those transactions, and
      gross profit equals net sales minus that sum (worked example in FR-58).
- [ ] Margin is shown as a percentage to one decimal computed from the whole-rupiah figures, and
      shows a dash rather than a number when net sales is 0.
- [ ] A range with no transactions shows zeros and a statement that there were none, not an error.
- [ ] A staff session requesting the report page, its endpoint or its export is refused.

### F-9 Dashboard

**As the** owner, **I want** today's business across branches on one screen, **so that** I know
whether anything needs me.

- [ ] The dashboard shows today's net sales, transaction count, average transaction, gross profit
      and margin for all branches together and per branch.
- [ ] It lists what is waiting for the owner: deposits to confirm, stock variances to confirm, staff
      notes unread, and items at or below their low-stock threshold, each with a count.
- [ ] After a sale, a correction, a deposit or an expense anywhere, the dashboard reflects it on the
      next load with no manual step beyond reloading.
- [ ] With no transactions today, every figure is zero and the page says so.

### F-10 Demo safeguards

**As a** visitor, **I want** to know the data is simulated and when it resets, **so that** I am not
misled or surprised.

- [ ] Every page shows a persistent "Demo — data simulasi" marker and the next reset time in WIB.
- [ ] After a reset, every table equals the seed; anything a visitor created is gone, including
      attendance records, notes, deposits and activity-log entries.
- [ ] Every simulated integration (payment, WhatsApp, Instagram, attendance photo, external
      synchronisation) is labelled as simulated where it appears, and no request leaves the server
      on a visitor's behalf.
- [ ] Exceeding a rate limit or a volume cap returns a clear message stating when to try again; no
      other visitor's requests are affected.

### F-11 Expenses · F-12 Deposits · F-13 Petty cash (should)

**As** branch staff, **I want** to record what I spent and hand over the day's cash, **so that** the
owner's figures match the drawer. **As the** owner, **I want** to confirm what each branch hands in,
**so that** I can trust the cash.

- [ ] Staff can record an expense for their own branch only, choosing a category and whether it was
      paid from the till or from petty cash; the branch is taken from the session.
- [ ] Expected cash to deposit for a branch and business date = cash sales − expenses paid from the
      till that date; the figure is shown to the staff member before they submit.
- [ ] A submitted deposit is read-only for staff and shows its status; the owner confirms or rejects
      it with a reason, and the variance against expected cash is shown with its sign.
- [ ] Petty cash balance equals its ledger: top-ups by the owner minus expenses paid from petty
      cash; an expense that would take it below 0 is rejected with the current balance stated.
- [ ] Staff cannot see another branch's expenses, deposits or petty cash, and cannot confirm a deposit.

### F-14 Central stock and distribution (should)

**As the** owner, **I want** to hold ingredients and packaging centrally and send them to a branch,
**so that** I know what the business owns and where it is.

- [ ] A distribution moves a quantity out of central stock and into one branch in one action; both
      movements carry the same reference, and the totals before and after are equal.
- [ ] A distribution above the central balance is rejected with the balance stated and moves nothing.
- [ ] Staff see their branch's ingredient and packaging stock and cannot start, edit or cancel a
      distribution.

### F-15 Attendance (should)

**As** branch staff, **I want** to clock in with a photo, **so that** my attendance is not disputed.
**As the** owner, **I want** to see who clocked in where and when.

- [ ] Clocking in records the staff member, the branch of the session, the instant in WIB and a
      photo marker; the record cannot be edited or deleted by staff.
- [ ] In the public demo the camera preview opens, the captured frame is discarded in the browser,
      nothing is uploaded, and the record is labelled "foto simulasi" and shows a seeded placeholder
      (open decision (d)).
- [ ] A second clock-in for the same staff member and shift is refused with the first one's time.
- [ ] If the camera is unavailable or permission is denied, the page says so and offers to clock in
      without a photo, marked as such; the attendance record still exists.

### F-16 Promo and claims (should)

**As the** owner, **I want** to define a promo with terms, a period and a limit, **so that** I can
announce it and know what it cost. **As** branch staff, **I want** to read the terms and record a
claim, **so that** the customer gets what the post promised.

- [ ] A promo has a name, terms text, a discount rule, a period, the branches it applies to and a
      maximum number of claims; the owner can copy the terms as text for an Instagram caption.
- [ ] Staff see only promos active today for their branch, with the terms; recording a claim applies
      the promo's discount to the current sale and links the claim to the stored sale.
- [ ] A claim outside the period, outside the branch list, or beyond the maximum is refused with the
      reason named, and the sale can still be completed without the promo.
- [ ] The owner's report shows claims and the rupiah discount given, per promo and per branch.
- [ ] Nothing is published to Instagram by the application (open decision (e)).

### F-17 Activity log · F-18 Staff notes (should)

**As the** owner, **I want** to see who changed what and read what staff tell me, **so that** I can
hold the operation accountable.

- [ ] Every change (sale, correction, product, price, HPP, stock, distribution, expense, petty cash,
      deposit, staff account, branch, promo, setting) appears in the log with actor, role, branch,
      action, the record it touched and the instant in WIB.
- [ ] The log is read-only for everyone, filterable by branch, actor and date range, and is not
      reachable from a staff session.
- [ ] A staff note carries its branch and author and is marked read by the owner; a staff member
      sees only their own branch's notes and cannot mark a note read.

### F-19 Recipes (should) · F-20 CSV export (should) · F-21, F-22 (later)

- [ ] A recipe lists ingredient and packaging items with a quantity per unit sold; the derived HPP
      equals the sum of component quantity × component cost, rounded half up to whole rupiah.
- [ ] The owner chooses per product whether HPP is entered by hand or derived from the recipe; the
      screen states which, and the figure used by a sale is the one in force at completion.
- [ ] The CSV export of a transaction report contains exactly the rows and figures shown on screen
      for the selected branches and range, is UTF-8 with a header row, and is refused for a staff session.
- [ ] F-21 and F-22 are not built in this revision; their absence is listed in section 9 and their
      decisions are in section 11.

## 6. User flows

### Flow 1 — Staff completes a sale at their branch (primary journey)

1. Visitor opens the sign-in page and chooses a staff demo account. Kasir shows the branch name,
   active products by category, that branch's stock for tracked items, an empty order and the
   simulation marker.
2. Staff finds a product by category or by typing part of its name or SKU and selects it. It enters
   the order with quantity 1; selecting it again adds 1. Totals update immediately.
3. Staff changes a quantity or removes a line. Totals update immediately.
4. (Optional) Staff applies one transaction discount, as a percentage or a rupiah amount, or
   records a promo claim from the promos active for the branch today. Discount and new total are shown.
5. Staff chooses to pay. The total is shown with the payment methods: cash and "QRIS (simulasi)".
6. Cash: staff enters the amount received or picks a quick amount. Change is shown. QRIS: a clearly
   fake placeholder and a "mark as paid (simulation)" action.
7. Staff confirms. The sale is stored against the branch, that branch's stock of tracked items is
   reduced, any promo claim is linked, and the receipt is shown with a print action.
8. Staff starts a new sale; the order is empty and ready.

Failure paths:

- 2a. Tracked product with no stock at this branch: shown as out of stock, cannot be added.
- 2b/3a. Quantity above the branch stock last known to the screen: quantity stays at the maximum and
  a message states the available amount.
- 4a. Discount above 100% or above the subtotal: rejected; the previous discount stays.
- 4b. Promo claim refused (outside its period, not for this branch, maximum reached): the reason is
  named, the promo is removed from the order, the order is otherwise unchanged.
- 6a. Cash received below the total: confirm unavailable, shortfall shown.
- 7a. Insufficient branch stock at confirmation: nothing is stored; the message names each affected
  product and its available stock; the order is kept with those lines flagged. Of two simultaneous
  sales for the last unit at the same branch, exactly one succeeds.
- 7b. Double submit: exactly one sale exists; the repeat shows that sale's receipt.
- 7c. A product in the order was deactivated, repriced, had its HPP changed, or was removed by a
  reset: nothing is stored; the order is updated to current data, the changes are listed, and the
  staff member confirms again.
- 7d. Session expired: nothing is stored; the sign-in page says the session ended; after signing in
  again as the same staff account on the same device the order is restored.
- 7e. Staff account deactivated or moved to another branch mid-order: nothing is stored; the message
  says the session is no longer valid for this branch and the order is discarded.
- 7f. Connection lost or server error: the message says the sale was not confirmed; the order is
  kept; retrying follows 7b.
- 7g. Rate limit or a volume cap reached, or a reset in progress: the message says when to retry;
  the order is kept.
- 8a. Receipt of a sale removed by a reset is reopened: a message says the demo data was reset.

### Flow 2 — Staff closes the day at the branch

1. Staff opens Stok Harian: the branch's tracked items with recorded stock, and a field per item for
   the counted quantity.
2. Staff enters counts and submits. Items whose count differs are listed as variances awaiting the
   owner; stock on hand is unchanged.
3. Staff opens Pengeluaran, records any expense for the branch with category, amount, source (till or
   petty cash) and note.
4. Staff opens Setor Kas. The screen shows expected cash for the business date: cash sales minus
   expenses paid from the till. Staff enters the amount actually handed over and submits.
5. The deposit is listed as submitted, read-only, with its variance against expected cash.

Failure paths:

- 2a. A count that is not a whole number from 0 to 9.999, or a missing count: rejected at the field;
  other counts are kept.
- 2b. A second submission for the same branch and business date: the earlier one is shown; a new one
  is refused until the owner has acted on it.
- 3a. Expense from petty cash above the petty cash balance: rejected with the balance stated.
- 3b. Expense amount outside Rp 1 to Rp 50.000.000, or no category: rejected at the field.
- 4a. A deposit already submitted for that branch and date: refused, with the submitted one shown.
- 4b. Deposit amount of 0 or above the day's cash sales plus Rp 1.000.000: accepted only with a
  reason, because a surplus that large is a mistake more often than a fact.
- 4c. Staff tries to deposit for another branch or another date: refused; the branch and date come
  from the session and the server clock.

### Flow 3 — Owner confirms a deposit and reconciles

1. Owner opens Setoran Kas: deposits awaiting confirmation, oldest first, with branch, date, amount,
   expected cash and variance.
2. Owner opens one. It shows the arithmetic: cash sales, expenses paid from the till, expected,
   deposited, variance, and links to the transactions and expenses behind each figure.
3. Owner confirms, or rejects with a reason from a fixed list.
4. The deposit's status changes, the branch's dashboard tile for it clears, and the action is in the
   activity log.

Failure paths:

- 3a. Deposit already confirmed or rejected in another session: the message says so; nothing changes.
- 3b. No reason chosen on a rejection: cannot confirm.
- 3c. A transaction behind the figure is voided between steps 1 and 3: the arithmetic is recomputed
  on the confirmation screen, the new variance is shown, and the owner confirms again.

### Flow 4 — Owner corrects a transaction

1. Owner opens Transaksi, filters by branch, date range or status, or searches by transaction number,
   and opens one.
2. Owner chooses to correct it, picks a reason from a fixed list, and confirms in one explicit step.
3. The transaction shows as void with reason, account and time; the branch's stock, reports, profit
   and expected cash reflect it.

Failure paths: 2a. already void (including from another session): message, no change. 2b. no reason
chosen: cannot confirm. 2c. the business date's deposit is already confirmed: the correction is still
allowed, and the screen states that a confirmed deposit for that date no longer matches its expected
cash and names the deposit.

### Flow 5 — Owner distributes stock to a branch

1. Owner opens Monitor Stok: central balances and per-branch balances, lowest first, with branch names.
2. Owner starts a distribution, chooses the destination branch, the items and the quantities, and saves.
3. Central balances fall, the branch's balances rise, and both movements appear in the two ledgers
   with one shared reference.

Failure paths: 2a. quantity 0, not a whole number, or above 9.999: rejected at the field. 2b. above
the central balance: rejected, balance stated, nothing moved. 2c. destination branch inactive:
rejected. 2d. a staff session requests this page or endpoint: refused.

### Flow 6 — Owner reads the business

1. Owner signs in and lands on the dashboard: today's net sales, transactions, average, gross profit
   and margin for all branches and per branch; what is waiting (deposits, variances, notes, low stock).
2. Owner opens Laporan, picks a range (presets: today, yesterday, last 7 days, last 30 days, this
   month; or custom dates) and one, several or all branches, and reads net sales, cost of goods,
   gross profit, margin, expenses, net result, and the breakdowns by day, branch, product, category
   and payment method.
3. Owner exports the transaction report as CSV.

Failure paths: 1a. no transactions yet today: zeros with a statement. 2a. end date before start date,
range longer than 60 business dates, or outside the available history: rejected with the available
dates stated. 2b. no branch selected: the report treats it as all branches and says so. 2c. a branch
with no transactions in range: it appears with zeros, not omitted.

### Flow 7 — Staff clocks in

1. Staff opens Absensi. The screen names the branch and today's date in WIB and shows whether they
   have already clocked in.
2. Staff starts the camera. A preview appears with a statement of what happens to the image (open
   decision (d)).
3. Staff confirms. The attendance record is stored with the staff member, branch, instant and photo
   marker, and is shown as recorded.

Failure paths: 2a. camera permission denied or no camera: stated, with the option to clock in without
a photo, marked as such. 3a. already clocked in for this shift: refused, with the first time shown.
3b. staff tries to clock in for another branch or another person: refused; both come from the session.

### Flow 8 — Owner runs a promo, staff claims it

1. Owner opens Promo, creates a promo: name, terms, discount rule, period, branches, maximum claims.
2. Owner copies the terms text for an Instagram caption and posts it outside the application.
3. Staff open Klaim Promo at their branch, read the terms, and record a claim during a sale (flow 1
   step 4).
4. Owner sees claims and the rupiah given away per promo and per branch in the report.

Failure paths: 1a. end before start, discount above 100%, maximum below 1, no branch chosen: rejected
at the field. 1b. two active promos overlapping for the same branch: allowed, and a sale may carry
only one; the staff screen states that. 3a. claim refused: flow 1, 4b.

## 7. Functional requirements

All requirements are "must" unless marked **(S)** should or **(L)** later. **(amended)** means the
requirement existed in revision 1 and its wording has changed here. Amounts are integers in whole
rupiah. "Round" means round half up to the nearest whole rupiah. "Branch of the session" means the
branch assigned to the signed-in staff account; for the owner it means the branch named in the request.

### 7.1 Access, roles and branches

| ID    | Requirement                                                                                                                                                                                                                                                                                              | Role · scope       | Feature |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------- |
| FR-1  | (amended) The system must hold exactly one owner account and one staff account per seeded branch, with their credentials displayed on the sign-in page. There is no registration, no password reset and no self-service password change; only the owner creates or changes a staff account (FR-40).      | Anonymous          | F-1     |
| FR-2  | (amended) The system must enforce role and branch on the server for every page, endpoint and export. Staff: Kasir, transaction history, daily stock, expenses, deposits, promo claims and attendance, each limited to the branch of the session. Owner: everything, every branch.                        | All                | F-1     |
| FR-3  | A session must end after 4 hours without activity, 24 hours after sign-in, or on sign-out; several visitors may use the same account at once without affecting each other's sessions or orders.                                                                                                          | All                | F-1     |
| FR-38 | The owner must be able to create, rename and deactivate a branch with a name (2–60 characters), a short code (2–8 upper-case letters or digits, unique), a city and a low-stock behaviour. A branch with any record cannot be deleted. A deactivated branch accepts no new record and keeps its history. | Owner · all        | F-2     |
| FR-39 | Every sale, stock movement, expense, petty-cash entry, deposit, attendance record, staff note, promo claim and activity-log entry must carry exactly one branch, taken from the session for staff and from the request for the owner. A record's branch can never change after it is stored.             | All                | F-2     |
| FR-40 | The owner must be able to create a staff account (display name 2–60 characters, sign-in name unique, exactly one branch), move it to another branch, and deactivate it. A deactivated account cannot sign in and its existing session is refused at the next request. Accounts are never deleted.        | Owner · all        | F-3     |
| FR-41 | No response, page, print output, export or error message served to a staff session may contain a cost or HPP value, a profit or margin figure, or any record of another branch. A request for another branch's record must answer "not found", not "forbidden".                                          | Staff · own branch | F-1     |

### 7.2 Sale at a branch (Kasir)

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Role · scope              | Feature  |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- | -------- |
| FR-4  | (amended) Kasir must list only active products, filterable by category and by a case-insensitive match of at least 2 characters on name or SKU, showing name, selling price and, for tracked products, the stock on hand **of the branch of the session**. It must never carry HPP.                                                                                                                                                                                                                             | Staff; owner · one branch | F-4      |
| FR-5  | The order must hold 1 to 50 lines, one line per product, each with an integer quantity of 1 to 99; order changes must not require a server round trip.                                                                                                                                                                                                                                                                                                                                                          | Staff, owner              | F-4      |
| FR-6  | (amended) For tracked products the order must not accept a quantity above the branch stock last loaded; a tracked product with no stock at that branch cannot be added.                                                                                                                                                                                                                                                                                                                                         | Staff, owner              | F-4      |
| FR-7  | A sale may carry at most one discount on the whole transaction, as an integer percentage 1–100 or a rupiah amount from 1 to the subtotal, **or** one promo claim (FR-56), never both. No per-line discount exists.                                                                                                                                                                                                                                                                                              | Staff, owner              | F-4      |
| FR-8  | A sale must have exactly one payment: cash or "QRIS (simulasi)". The simulated method must be confirmed by an explicit action, must never contact a payment provider, and must not display a scannable payment code.                                                                                                                                                                                                                                                                                            | Staff, owner              | F-4      |
| FR-9  | For cash, the amount received must be an integer from the total up to Rp 100.000.000; change = received − total. For QRIS the paid amount equals the total and change is 0. A sale whose total is 0 is recorded as cash with Rp 0 received.                                                                                                                                                                                                                                                                     | Staff, owner              | F-4      |
| FR-10 | Completing a sale must be atomic: the sale, its lines, its payment, its promo claim and its stock movements are all stored or none are.                                                                                                                                                                                                                                                                                                                                                                         | Staff, owner              | F-4      |
| FR-11 | Line total = unit price × quantity. Subtotal = sum of line totals.                                                                                                                                                                                                                                                                                                                                                                                                                                              | —                         | F-4      |
| FR-12 | Discount amount = the rupiah amount entered, or round(subtotal × percentage ÷ 100). A promo discount is computed by the promo's rule in the same way.                                                                                                                                                                                                                                                                                                                                                           | —                         | F-4      |
| FR-13 | Tax = round((subtotal − discount) × rate ÷ 100) when tax is on for that branch, using the rate in force at completion; otherwise 0. Tax is added on top of prices.                                                                                                                                                                                                                                                                                                                                              | —                         | F-4      |
| FR-14 | Total = subtotal − discount + tax, with no further rounding. Example: 2 × Rp 18.000 + 1 × Rp 17.000 = subtotal Rp 53.000; discount 15% = Rp 7.950; tax 11% of Rp 45.050 = 4.955,5 → Rp 4.956; total Rp 50.006; cash Rp 100.000 → change Rp 49.994.                                                                                                                                                                                                                                                              | —                         | F-4      |
| FR-15 | The server must recompute all amounts from current prices, the current tax setting and the current promo, and reject the sale if any product is inactive or missing or if any amount differs from what the screen showed (flow 1, 7c).                                                                                                                                                                                                                                                                          | —                         | F-4      |
| FR-16 | (amended) Stock of each tracked product must be reduced **at the branch of the sale** by the sold quantity at the moment of completion, never when an item is added to an order; a sale that would take any branch balance below 0 must be rejected in full, including under simultaneous sales.                                                                                                                                                                                                                | —                         | F-4, F-7 |
| FR-17 | Each completion attempt must carry a unique key; submitting the same key again must return the existing sale and create nothing.                                                                                                                                                                                                                                                                                                                                                                                | —                         | F-4      |
| FR-18 | (amended) Each sale must store a transaction number unique across the business (never reused), the completion instant, the business date, the **branch**, the **staff or owner account** that completed it, and a copy of each line's product name, SKU, category, selling price, **HPP** and quantity as sold. Completed sales cannot be edited or deleted by any role.                                                                                                                                        | —                         | F-4, F-5 |
| FR-19 | (amended) The receipt must show: business name with "(Demo)", **branch name**, transaction number, date and time with "WIB", the account that served, each line (name, quantity, unit price, line total), subtotal, discount or promo, tax if any, total, payment method, amount received, change, void status if void, and the text "Data simulasi — bukan bukti pembayaran yang sah". It must never show HPP, profit or margin. It must be printable through the browser with only the receipt in the output. | —                         | F-4      |
| FR-20 | The business date of a sale is the WIB (UTC+7) calendar date of its completion instant. "Today" everywhere means the current WIB date, regardless of the device's time zone. All times are displayed in WIB.                                                                                                                                                                                                                                                                                                    | —                         | F-4      |

### 7.3 Transactions: history and correction

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                   | Role · scope                           | Feature  |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------- | -------- |
| FR-27 | (amended) Transaction history must list transactions newest first with number, branch, time, total, method and status; filter by business-date range and status, and **by branch for the owner**; find by exact number; open a detail and receipt; page 50 at a time. A staff session is restricted to its own branch, with no branch filter.                                                                 | Staff · own branch; owner · any branch | F-5      |
| FR-28 | (amended) Only the owner may correct (void) a completed transaction, of any branch and any date, with a reason from: wrong item, wrong quantity, customer cancelled, test transaction. A correction is whole-transaction and irreversible; it records account, instant and reason, and returns each tracked line's quantity to the stock of the sale's branch. No refund, partial return or line edit exists. | Owner · all                            | F-5      |
| FR-29 | A voided transaction must remain in history marked void, be excluded from net sales, counts, averages, profit, margin, product, category and payment figures and from expected cash for its original business date and branch, and be counted in a separate voided count and value for that date and branch.                                                                                                  | —                                      | F-5, F-8 |

### 7.4 Master products, cost and recipes

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                | Role · scope | Feature   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | --------- |
| FR-21 | (amended) The owner must be able to create and edit products: name (2–60 characters), SKU (3–20 letters, digits or hyphens, unique), category, selling price (integer Rp 0–10.000.000), **HPP (integer Rp 0–10.000.000)**, stock tracked yes/no (set at creation), low-stock threshold (integer 0–9.999, tracked only), active yes/no. Products cannot be deleted and are shared by all branches. A new tracked product starts at stock 0 at every branch. | Owner · all  | F-6       |
| FR-22 | The owner must be able to create and rename categories (2–30 characters, unique) and delete a category only when it has no products.                                                                                                                                                                                                                                                                                                                       | Owner · all  | F-6       |
| FR-23 | Product, category, branch, promo and expense-note free text must accept only letters, digits, spaces and the characters `. , - ( ) / & ' %`; it is always displayed as plain text.                                                                                                                                                                                                                                                                         | All          | F-6, F-10 |
| FR-36 | (amended) The owner must be able to turn tax on or off and set one rate as an integer percentage 1–25, **per branch**; a change applies to sales completed afterwards and never alters stored sales.                                                                                                                                                                                                                                                       | Owner · all  | F-6       |
| FR-42 | HPP must be stored per product as whole rupiah, used by reports only, and snapshotted onto every sale line at completion (FR-18). A change to HPP must never alter a stored sale, receipt, report figure, profit or margin for an earlier date.                                                                                                                                                                                                            | Owner · all  | F-6       |
| FR-43 | (S) The owner must be able to define a recipe for a product: ingredient or packaging items with a quantity per unit sold, and choose whether the product's HPP is entered by hand or derived as round(sum of component quantity × component cost). The screen must state which source is in force.                                                                                                                                                         | Owner · all  | F-19      |
| FR-44 | (L) A sale must not consume ingredient or packaging stock automatically from a recipe. Ingredient stock changes only through distribution (FR-46) and confirmed counts (FR-47). This exclusion must be stated on the recipe screen.                                                                                                                                                                                                                        | —            | F-19      |

### 7.5 Stock: central, distribution, branch and the daily count

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Role · scope                    | Feature   |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- | --------- |
| FR-24 | (amended) Stock on hand must be the balance of a ledger of movements held **per branch and per item**, and separately for central stock, of the types: stock-in, distribution out, distribution in, adjustment, sale, void. Each movement records the branch or central store, the item, a signed integer quantity, type, reason where applicable, reference to the sale or distribution where applicable, account and instant. Movements cannot be edited or deleted. | —                               | F-7, F-14 |
| FR-25 | (amended) The owner must be able to record a stock-in (integer 1–9.999) into central stock or into a branch, and an adjustment (integer 1–9.999, up or down, reason from: stock count, damaged, lost, other) against any balance; an adjustment that would take a balance below 0 must be rejected with the current balance stated.                                                                                                                                    | Owner · all                     | F-7       |
| FR-26 | (amended) The owner must be able to view every balance ordered by low stock first with the branch or central store named, and each balance's movements newest first with a running balance. Staff must be able to view only their own branch's balances.                                                                                                                                                                                                               | Owner · all; staff · own branch | F-7       |
| FR-45 | The owner must be able to maintain ingredient and packaging items separately from products: name, unit (fixed list: gram, millilitre, piece, pack), cost per unit (integer Rp 0–10.000.000), low-stock threshold, active flag. They are never sold at Kasir.                                                                                                                                                                                                           | Owner · all                     | F-14      |
| FR-46 | (S) The owner must be able to distribute items from central stock to one active branch in one action: one distribution record, one negative central movement and one positive branch movement per item, sharing a reference. A quantity above the central balance must reject the whole distribution and move nothing. A distribution cannot be edited; a mistake is corrected by a reverse distribution.                                                              | Owner · all                     | F-14      |
| FR-47 | (S) Staff must be able to submit one daily stock count per branch per business date: a whole number 0–9.999 per tracked item. The submission must not change stock on hand; each differing item becomes a variance with the counted and recorded quantities. The owner confirming a variance creates one adjustment movement with reason "stock count" recording both accounts; rejecting it changes nothing and is visible to the branch.                             | Staff · own branch; owner · all | F-7       |

### 7.6 Cash: expenses, petty cash and deposits

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                      | Role · scope                                     | Feature |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------- |
| FR-48 | (S) Staff must be able to record an expense for the branch of the session: business date (today), category from a fixed list (ingredients, packaging, transport, utilities, repairs, staff meal, other), amount (integer Rp 1–50.000.000), source (till or petty cash) and a note. The owner may record, edit and void an expense of any branch; staff may not edit or delete one.                                               | Staff · own branch; owner · all                  | F-11    |
| FR-49 | (S) Petty cash must be a ledger per branch: top-ups recorded by the owner and expenses with source "petty cash". Balance = sum of the ledger. An expense that would take the balance below 0 must be rejected with the current balance stated.                                                                                                                                                                                   | Owner · all; staff reads own                     | F-13    |
| FR-50 | (S) Expected cash to deposit for a branch and business date = sum of totals of non-void cash sales of that branch and date − sum of expenses of that branch and date with source "till". Example: cash sales Rp 1.250.000, till expenses Rp 85.000 → expected Rp 1.165.000; a deposit of Rp 1.160.000 has variance −Rp 5.000.                                                                                                    | —                                                | F-12    |
| FR-51 | (S) Staff must be able to submit one deposit per branch per business date (amount integer Rp 0–100.000.000, note optional), after which it is read-only to them. The owner must be able to confirm it or reject it with a reason from a fixed list (short, surplus, wrong date, duplicate, other), seeing the FR-50 arithmetic and the variance with its sign. A deposit already confirmed or rejected cannot be acted on again. | Staff submits · own branch; owner confirms · all | F-12    |

### 7.7 People: notes and attendance

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Role · scope                        | Feature |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | ------- |
| FR-52 | (S) Staff must be able to write an operational note (10–500 characters, FR-23 characters) for the branch of the session. The owner must be able to read notes of any branch, filter by branch and date, and mark one read. Staff see only their own branch's notes and cannot mark one read, edit or delete one.                                                                                                                                                                                                              | Staff · own branch; owner · all     | F-18    |
| FR-53 | (S) Staff must be able to clock in and clock out once each per shift. The record stores the staff account, the branch of the session, the instant in WIB and a photo marker; it cannot be edited or deleted by any role. A second clock-in for the same shift must be refused, stating the first time. If the camera is unavailable or denied, the record must still be possible, marked "tanpa foto".                                                                                                                        | Staff · own branch; owner reads all | F-15    |
| FR-54 | (S) In the public demo no photograph may be uploaded or stored: the camera preview runs in the browser, the captured frame is discarded there, and the attendance record carries the marker "foto simulasi" with a seeded placeholder image. Under the real reading of decision (a) the photograph is personal data: it is stored server-side, visible only to the owner, deleted automatically 30 days after capture while the attendance record itself remains, and the capture screen states this before the camera opens. | —                                   | F-15    |

### 7.8 Promo

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                               | Role · scope       | Feature |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------- |
| FR-55 | (S) The owner must be able to create and deactivate a promo: name (2–60 characters), terms text (10–500 characters), discount rule (integer percentage 1–100 or rupiah amount 1–10.000.000), start and end business dates, the branches it applies to (one or more), and a maximum number of claims (1–9.999). A promo cannot be edited after its first claim; it can be deactivated.                                                     | Owner · all        | F-16    |
| FR-56 | (S) Staff must be able to see the promos active today for the branch of the session with their terms, and record one claim as part of a sale (FR-7). A claim stores the promo, the sale, the branch, the account and the instant. A claim must be refused, with the reason named, when the business date is outside the promo's period, the branch is not in its list, the promo is inactive, or the maximum number of claims is reached. | Staff · own branch | F-16    |
| FR-57 | (S) The application must not publish anything to Instagram or any social network. "Promo Instagram" means a promo whose terms the owner announces on Instagram manually; the system must provide the terms and the discount rule as copy-ready text and must report claims and the rupiah discount given per promo and per branch.                                                                                                        | Owner · all        | F-16    |

### 7.9 Reports, dashboard and export

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Role · scope | Feature |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ | ------- |
| FR-30 | (amended) The report for a range of 1 to 60 business dates and a selection of one, several or all branches must show: gross sales (sum of subtotals), discounts, promo discounts, tax, net sales (sum of totals), transaction count, average transaction (round(net ÷ count), 0 when none), voided count and value; net sales per business date; net sales per branch; quantity and gross line total per product and per category; count and net sales per payment method. Product and category figures are before transaction discount and tax, and the report says so. | Owner · all  | F-8     |
| FR-31 | (amended) The dashboard must show for today, for all branches together and per branch: net sales, transaction count, average transaction, gross profit and margin; and the counts waiting for the owner — deposits to confirm, stock variances to confirm, unread staff notes, balances at or below their low-stock threshold.                                                                                                                                                                                                                                           | Owner · all  | F-9     |
| FR-58 | Cost of goods sold for a scope = sum over the lines of its non-void transactions of (line HPP snapshot × quantity). Gross profit = net sales − cost of goods sold. Margin = gross profit ÷ net sales, shown as a percentage to one decimal, rounded half up, and shown as "—" when net sales is 0. Example: 2 × Rp 18.000 (HPP Rp 7.500) + 1 × Rp 17.000 (HPP Rp 9.000), 15% discount, tax off → net Rp 45.050, cost of goods Rp 24.000, gross profit Rp 21.050, margin 46,7%.                                                                                           | Owner · all  | F-8     |
| FR-59 | The report must also show, per branch and for the whole business in the same range: expenses by category, petty-cash movement, promo discounts given, and net result = gross profit − expenses. A branch with no activity in range must appear with zeros, not be omitted.                                                                                                                                                                                                                                                                                               | Owner · all  | F-8     |
| FR-60 | (S) The owner must be able to export the transaction report of the selected range and branches as a CSV file: UTF-8, a header row, one row per transaction with branch, number, business date, time (WIB), account, status, subtotal, discount, promo discount, tax, total, payment method, cost of goods and gross profit; amounts as whole numbers without a thousands separator. A staff session requesting the export must be refused.                                                                                                                               | Owner · all  | F-20    |

### 7.10 Governance: activity log, data, settings, integrations, synchronisation

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                       | Role · scope | Feature |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------- |
| FR-61 | (S) Every state-changing action must append one activity-log entry recording the actor account, role, branch (or "central"), action, the kind and identifier of the record touched, and the instant. Entries can never be edited or deleted. The owner must be able to read the log filtered by branch, actor, action kind and date range, 50 per page. No staff session may read it.             | Owner · all  | F-17    |
| FR-62 | (L) Kelola Data beyond the CSV export of FR-60 — retention policy, archiving, bulk correction, import — is not built in this revision. The menu, if shown, must state that only export is available.                                                                                                                                                                                              | Owner · all  | F-21    |
| FR-63 | Pengaturan must hold, per branch where it is branch-specific: business and branch names, tax (FR-36), low-stock defaults, expense categories in use, and one switch per external integration. Every integration switch must default to off and, in the public demo, be fixed off and labelled "simulasi".                                                                                         | Owner · all  | F-22    |
| FR-64 | (L) WhatsApp notification through Fonnte is not built in this revision. The events, recipients and the simulated form specified in open decision (c) must be built as a message log first: an entry recording the event, the intended recipient role, the rendered message text and the instant, shown to the owner and labelled as not sent. No message may leave the server in the public demo. | Owner · all  | F-22    |
| FR-65 | (L) External data synchronisation (Firebase or any other service) is not built in this revision. The product's requirement is that one server holds one copy of the data and that an action by any staff member at any branch is visible to the owner on the owner's next page load. Offline operation remains out of scope (open decision (b)).                                                  | —            | F-22    |

### 7.11 Public-demo safeguards

| ID    | Requirement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Role · scope | Feature |
| ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------- |
| FR-32 | Every page must show the marker "Demo — data simulasi" and the next reset time; the sign-in page must state that the application is a RYDESON demonstration with fictional data and that anything entered is deleted at the next reset.                                                                                                                                                                                                                                                              | All          | F-10    |
| FR-33 | All visitor-changeable data must be restored to the seed automatically every hour on the hour (WIB). During a reset, requests receive a "resetting, try again shortly" message and no partial data is visible. Sessions remain valid; a signed-in visitor is told once that a reset occurred.                                                                                                                                                                                                        | All          | F-10    |
| FR-34 | (amended) The system must limit, per client address: sign-in attempts to 10 per minute, completed sales to 20 per minute, other changes to 30 per minute, page reads to 300 per minute. Between resets it must cap visitor-created rows at: 2.000 sales, 2.000 stock entries, 200 products, 30 categories, **8 branches, 24 staff accounts, 500 expenses, 200 deposits, 500 attendance records, 200 notes, 50 promos, 2.000 promo claims**. Exceeding a limit returns a message and changes nothing. | All          | F-10    |
| FR-35 | (amended 2026-11-26) The system must send no email or message, must call no external service on behalf of a visitor, and must accept no file upload. Product photographs are static files that ship with the application, not uploads. The one exception is the attendance camera: the capture happens in the browser and the image is discarded there (FR-54). No other binary or file input exists.                                                                                                | All          | F-10    |
| FR-37 | (S) The order must be kept on the device across reloads and sign-in, and cleared on sale completion or sign-out; the sign-in page must give one line per account on what to try.                                                                                                                                                                                                                                                                                                                     | Staff, owner | F-4     |

Requirement count: 65 functional requirements — 37 carried from revision 1 (20 of them amended)
and 28 new. 45 are "must", 16 "should", 4 "later".

## 8. Non-functional requirements

The floors in `.claude/rules/security.md` and `.claude/rules/frontend-conventions.md` apply; only
numbers and product-specific additions are listed. NFR-1 to NFR-11 are carried from revision 1.

**Load basis (amended):** the seeded dataset of section 10 — 4 branches, 1 central store, 5
accounts, about 11.000 transactions over 60 business dates — plus 2.000 visitor transactions and
the other FR-34 caps, with 20 concurrent visitors, on the preview server.

| ID     | Area                       | Requirement (measurable)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ------ | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| NFR-1  | Performance — pages        | LCP under 2,5 s, CLS under 0,1, INP under 200 ms on sign-in, Kasir and the dashboard, measured on a mid-range phone profile with a simulated 4G connection.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| NFR-2  | Performance — operations   | Sale completion: server response under 500 ms at the 95th percentile. All-branch report for 30 days, all-branch dashboard, and the CSV export of 30 days: under 2 s. Order and search interactions: under 100 ms, no network dependency.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| NFR-3  | Capacity                   | (amended) Application and data store together stay under 1 GB of memory at the load basis and need no swap; a reset completes in under 60 s and does not hold server CPU above one core for longer than that. The seed is about twice revision 1's size, so the reset budget is restated, not raised.                                                                                                                                                                                                                                                                                                                                                                                                               |
| NFR-4  | Reliability                | No sale is ever stored twice or partially; for every branch and item, stock on hand equals that branch's ledger balance after any sequence of concurrent sales, corrections, distributions and adjustments (verified by an automated concurrency test of at least 20 simultaneous sales on one item at one branch). A failed reset leaves the previous data intact and is logged.                                                                                                                                                                                                                                                                                                                                   |
| NFR-5  | Accessibility              | WCAG 2.2 AA. A complete sale (flow 1) is possible with keyboard only and with a screen reader; total, change and error messages are announced; touch targets at least 44 × 44 CSS px, at least 48 × 48 on Kasir; no state carried by colour alone.                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| NFR-6  | Security                   | Server-side authorisation on every request; sessions and CSRF per the security rules; all input validated against the limits in section 7; security headers set, including a content security policy and frame restriction. Demo passwords are public by design and are the only credentials in the system.                                                                                                                                                                                                                                                                                                                                                                                                         |
| NFR-7  | Privacy                    | No personal data is requested or stored in the public demo: no real name, phone number, address or photograph. No third-party analytics, advertising or trackers; client addresses are used only for rate limiting and are never shown in the product.                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| NFR-8  | Public exposure            | All pages ask search engines not to index them; no visitor-entered text or image is retrievable after the next reset.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| NFR-9  | Language and locale        | Indonesian (default) and English from one message catalogue per language, no inline strings. Money as `Rp 18.000`; dates as `26 Nov 2026`; times 24-hour with "WIB"; margins as `46,7%`. Seeded names stay Indonesian in both languages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| NFR-10 | Browser and device support | Latest two major versions of Chrome (Android, desktop), Safari (iOS, iPadOS, macOS), Edge and Firefox. Widths from 360 px. Kasir usable without page scrolling of the total and pay action at 768 × 1024, 1024 × 768, and 1280 px and wider; every staff screen fully usable on a phone at 360 px, one-handed, with the primary action in the lower half of the screen. Verified at 360, 768, 1024 and 1440 px.                                                                                                                                                                                                                                                                                                     |
| NFR-11 | Print                      | The receipt prints legibly on A4 and on 80 mm paper widths from the browser print dialog, in black on white.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| NFR-12 | Access isolation           | Every record-returning endpoint and page is tested with a staff session of branch A against a record of branch B and must answer "not found"; every owner-only endpoint, page and export is tested with a staff session and must answer "forbidden" or redirect, with no owner data in the body. Automated for every route in the application, not sampled.                                                                                                                                                                                                                                                                                                                                                         |
| NFR-13 | Cost confidentiality       | An automated test must assert that no response, page, print output, export or error served to a staff session contains any of the strings or fields that carry HPP, cost, profit or margin, for every route and every language. The requirement covers cost **figures, fields and records**. It does not extend to the shared message catalogue: the interface strings for all sixteen menus are bundled into one script that every page loads, so the owner-only labels ("HPP", "Laba kotor", "Margin") are readable in a staff page's JavaScript (security finding S-2). Splitting the catalogue by role is the fix if the wording alone is ever judged sensitive; no figure, record or account is exposed by it. |
| NFR-14 | Auditability               | The activity log must contain one entry per state-changing request at the load basis, with no gaps, verified by comparing the log count with the count of successful write requests in an automated run of at least 200 writes across all features.                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| NFR-15 | Personal data              | In the public demo, zero bytes of camera image data reach the server, verified by inspecting the attendance request. Under the real reading, stored photographs are reachable only by the owner's session, carry a deletion date 30 days after capture, and are absent from every export.                                                                                                                                                                                                                                                                                                                                                                                                                           |
| NFR-16 | Integration containment    | No external service is called in the public demo (verified by monitoring server egress during an automated pass over every feature). Under the real reading, a failure or timeout of any integration must never block or roll back a sale, a deposit or an attendance record; the operation completes and the integration failure is logged and shown to the owner.                                                                                                                                                                                                                                                                                                                                                 |
| NFR-17 | Data volume and growth     | The system must hold 8 branches, 24 accounts, 100.000 transactions and 1.000.000 stock movements with the NFR-2 figures unchanged; the architecture must state the point at which the storage choice stops holding.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| NFR-18 | Demo honesty               | Every screen that represents an external system (payment, WhatsApp, Instagram, attendance photo, synchronisation) carries the word "simulasi" / "simulated" in the same view as the control, in both languages.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |

## 9. Scope and exclusions

**In scope (this revision):** F-1 to F-20 as specified in sections 5 to 8; one business, a central
store and several branches; one owner account and one staff account per seeded branch.

**Out of scope, deliberately:**

- **Real external integrations.** No Firebase or other external data store; no WhatsApp message
  sent through Fonnte or any gateway; no Instagram publishing, scheduling or metrics; no payment
  gateway and no real QRIS. Each is specified as a labelled simulation or deferred (FR-57, FR-64,
  FR-65) pending section 11.
- **Offline operation.** The application needs a connection; a lost connection never stores a
  partial sale.
- **Automatic ingredient consumption from recipes** (FR-44). Recipes compute HPP; they do not move
  ingredient stock.
- **A third role.** No supervisor, no branch manager, no accountant. The owner does all of it.
- **Self-service account management.** No registration, no password reset, no password change, no
  profile editing. The owner creates and deactivates staff accounts.
- **Shift and drawer accounting beyond the deposit.** No opening float per shift, no drawer count by
  denomination, no shift open and close.
- **Payroll, contracts, leave, overtime or any calculation based on attendance.** Attendance is a
  record, not a payroll input.
- **Customer records, loyalty, membership or any customer-identifying data on a sale.** A promo
  claim is counted, not attached to a person.
- **Purchase orders, suppliers, goods-receipt matching or supplier payment.** Stock arrives as a
  stock-in; expenses are recorded separately.
- **Refunds, partial returns, editing a completed transaction, per-line discounts, split payments,
  more than one promo per sale.**
- **Tax beyond one optional rate per branch; service charge; tax invoices; accounting; cash
  rounding; multi-currency.**
- **Hardware:** no receipt printer, barcode scanner, cash drawer or fingerprint device. Printing is
  the browser's; attendance uses the device camera only.
- **File and image uploads** other than the discarded attendance capture. Nothing a visitor
  supplies is ever stored as a file. Branches, staff and promos have no pictures.
- **(amended 2026-11-26)** Products _do_ have a photograph, but it is never uploaded: the
  images ship with the application as static files named after the SKU, under
  `apps/pos/public/products/`, with their source and licence in `ATTRIBUTION.md` beside them.
  There is no image column, no upload endpoint and no way for a visitor to change one. A
  product with no file falls back to a placeholder tile, so no screen depends on an image.
- **Inter-branch transfer between two branches.** Stock moves from central to a branch only; a
  branch-to-branch move is two corrections.
- **A manual "reset now" action for visitors.**
- **Kelola Data beyond CSV export** (FR-62) and anything that deletes or archives history.

## 10. Demo data

Everything is fictional, generated by a deterministic seed dated relative to the moment of reset; a
given past business date always regenerates identically. Names, figures, branches and staff are
invented for the demonstration and labelled as such on every page (FR-32).

- **Business:** "Kopi Sudut Pagi (Demo)", a fictional coffee shop in Bandung. Tax off by default.
- **Branches:** one central store (ingredients and packaging) and **four branches** with fictional
  names and short codes, chosen so the dashboard shows a clear spread: one busy, two middling, one
  quiet and one of the four deactivated part-way through the history so the inactive state is visible.
- **Accounts:** one owner and one staff account per active branch. Sign-in names use `example.com`;
  passwords are shown on the sign-in page and in the README. No real name or number appears.
- **Catalogue:** about 36 products in 6 categories — Kopi, Non-Kopi, Teh, Makanan, Roti & Camilan,
  Kemasan — with Indonesian names and prices in multiples of Rp 500 and an HPP of roughly 30–45% of
  the price, varied per product so margin differs visibly by product and category. About 14 products
  track stock. One inactive product and one empty category exist so those states can be seen. Two
  products have a recipe, one with HPP derived from it and one entered by hand.
- **Ingredients and packaging:** about 12 items with units and unit costs (for example coffee beans
  in grams, fresh milk in millilitres, 12 oz cups in pieces), held centrally with branch balances.
- **Transactions:** 60 complete business dates before today plus today up to the reset moment; about
  40–90 per branch per day (roughly 11.000 in total), peaks at 07.00–09.00 and 16.00–19.00, busier at
  weekends, five clear best sellers and a long tail, 1–4 lines each, roughly 55% cash and 45% QRIS
  (simulasi), about 1 in 10 with a discount, 1 in 25 with a promo claim, about 1 in 100 void.
- **Stock:** opening stock-ins, weekly central stock-ins, weekly distributions to each branch, a few
  adjustments with each reason, and sale and void movements consistent with the transactions. Three
  or four branch balances at or below threshold and one at zero; one central item low.
- **Daily stock counts:** a count for each branch for most past dates, most matching, a few with a
  variance — one still awaiting the owner today so the pending state is demonstrable.
- **Expenses and petty cash:** two to five expenses per branch per week across every category, split
  between till and petty cash; a petty-cash top-up per branch per month; one branch with a low
  petty-cash balance.
- **Deposits:** one per active branch per past business date, most confirmed and matching expected
  cash, a few with a small shortage and a stated reason, one rejected, and today's not yet submitted
  at one branch and awaiting confirmation at another.
- **Attendance:** a clock-in and clock-out per staff member per past working date, all carrying the
  "foto simulasi" marker and a seeded placeholder image; one late clock-in and one date missing so
  the gap is visible. **No photograph of a real person exists anywhere in the seed.**
- **Notes:** about one staff note per branch per week, most read, two unread today.
- **Promos:** one finished promo with claims, one running today across two branches with claims
  recorded, one not yet started, and one that reached its claim limit.
- **Activity log:** entries covering every action type across the 60 days, so filters and paging have
  something to show.
- **Simulated and labelled:** the non-cash payment, receipt printing to hardware, the attendance
  photograph, WhatsApp notification (a message log, nothing sent), Instagram promo publication
  (copy-ready text only), and external synchronisation (not present).
- **Reset:** FR-33, hourly. A reset between 00.00 and 07.00 WIB leaves today almost empty, which is
  the demonstrable empty state.

## 11. Open decisions

Five questions change what gets built and the owner has not answered them. Each is written as an
assumption: the reading the requirements above were written for, the alternative, and the
recommendation. **Status of every item: assumed by RYDESON, unconfirmed by the owner.** Ordered by
how much the build changes if the assumption is wrong.

### (a) Public demo, or a real system for a real business?

**Assumed:** it stays a **public demo** — published accounts, data reset hourly, external
integrations simulated and labelled, no personal data. Every requirement above is written that way.

| Reading                       | What it means                                                                                            | Cost and risk                                                                                                                                                                                                     |
| ----------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Public demo (recommended)** | Fictional business, published credentials, hourly reset, simulated integrations, nothing personal stored | Already true of the deployed build. All the new scope can be demonstrated honestly; a visitor can be shown branches, margin and reconciliation without any of it being real                                       |
| Real system                   | Real branches, real staff, permanent data, real credentials, real money figures, real integrations       | A different product: see the list below. It also stops being a portfolio piece — the catalog entry, the README and `identity.md` all treat it as a Concept, and a real client project may not be described as one |

**Recommendation: keep the public demo, and treat a real deployment as a separate instance of the
same codebase decided on its own brief.** Reasons: the expanded scope is demonstrable in full as a
simulation; a real system takes on obligations RYDESON has not agreed to (operating a business's
cash records, holding staff photographs, paying for a WhatsApp gateway, being available when a
branch is selling); and the current build is architecturally the opposite of a real system — one
container, in-process SQLite whose file is deleted and rebuilt at every start, two shared published
passwords, no backup.

What would change under the real reading, exactly:

1. **Accounts and credentials.** Per-person passwords set by the owner, a forced change on first
   sign-in, a reset path the owner controls, rate limiting and lockout. FR-1 and FR-40 rewritten.
2. **Permanence.** The hourly reset (FR-33) and the delete-and-rebuild of the database file are
   removed; daily backups with a tested restore, migrations that preserve data, and a retention
   policy are added. New ADR superseding ADR 0006; PostgreSQL rather than in-process SQLite.
3. **Demo labelling.** FR-32, NFR-18 and the "(Demo)" suffixes are removed; the simulated payment
   method is either removed or replaced by a real one; the receipt text changes.
4. **Personal data.** Staff names, numbers and photographs become real: a privacy notice, a stated
   retention period (FR-54), owner-only access, deletion on request, and the photographs out of
   every export and log. Indonesian personal-data law would need checking — RYDESON has not checked it.
5. **Integrations.** Fonnte and any sync service become real: credentials in the environment, cost,
   failure handling (NFR-16), and a named person accountable for the number messages are sent from.
6. **Availability.** A branch that cannot sell loses money. Uptime expectation, monitoring, an
   on-call arrangement and an offline answer (decision (b)) all become real requirements.
7. **Portfolio status.** The roadmap and catalog entry change from Concept to Client Project, and
   nothing about the client may be published without their permission.

### (b) Firebase, and what "synchronisation" is actually for

**Assumed:** no external data store. One server holds one copy of the data; every branch reads and
writes it over HTTPS (FR-65). Offline operation stays out of scope.

The owner named "data synchronisation through Firebase" as a feature, but synchronisation is a
solution, not a need. The three needs it could stand for:

| Possible need                                                                         | Does the current design already meet it?                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Multi-branch rollup** — the owner sees every branch in one place                    | **Yes.** One database. Nothing to synchronise                                                                                                                                                                                        |
| **Multi-device** — two phones at one branch see the same products, stock and deposits | **Yes**, as long as both are online. Each page load reads the current state; the order being built is deliberately local to the device                                                                                               |
| **Offline cashier** — selling continues when the branch's connection drops            | **No.** This is the only real gap, and it is the expensive one: queued sales, stock that cannot be guaranteed, transaction numbers assigned locally, conflict rules, and a correction path when two branches sold the same last unit |

| Option                                                                     | For                                                                                                              | Against                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. No sync; one server (recommended)**                                   | Nothing to build, nothing to pay for, no credential, no abuse surface. Meets rollup and multi-device needs today | A branch cannot sell while its connection is down                                                                                                                                                                                                                                                                                                                                               |
| 2. Narrow offline tolerance: queue completed sales on the device and retry | Keeps the till working through a short outage; the idempotency key (FR-17) already makes retries safe            | Stock cannot be guaranteed while offline, so overselling becomes possible and needs a correction path; transaction numbering and the business-date rule need rework; a medium-sized build and a large test surface                                                                                                                                                                              |
| 3. Firebase (Firestore) as the store or as a sync layer                    | Offline persistence and real-time fan-out are built in; no server to operate                                     | A Google Cloud project, service credentials and a billing account; the Blaze plan is pay-as-you-go beyond the no-cost quota, so in a **public demo with published credentials and automated traffic the cost is open-ended and is an abuse target**. It also replaces the data layer and the transactional stock guard (FR-16, NFR-4) that the current design depends on, and contradicts FR-35 |

**Recommendation: option 1 now.** Ask the owner one question: _do branches lose connectivity often
enough that the till must keep working without it?_ If yes, build option 2 and scope it to completed
sales only. Do not adopt Firebase for a public demo under any reading: metered third-party spend
driven by anonymous visitors is the one risk this demo should not carry. Sources: Firebase plans are
Spark (no cost) and Blaze (pay as you go, billed at Google Cloud rates beyond the no-cost quotas) —
https://firebase.google.com/pricing.

### (c) Fonnte WhatsApp — what message, to whom, triggered by what

**Assumed:** not built in this revision; specified and built as a message log that records what
would have been sent and sends nothing (FR-64).

The owner named Fonnte but not a single message. Fonnte is an Indonesian WhatsApp gateway with a
token-authenticated send API and connected "devices" (WhatsApp numbers); its documentation lists
sending, device management, number validation, message status and webhooks, and refers to packages
and quotas — https://docs.fonnte.com/. It therefore needs a real WhatsApp number, a paid package and
a real recipient. Proposed event list, for the owner to confirm, cut or extend:

| Event                                                    | Recipient          | Why it is worth a message                             |
| -------------------------------------------------------- | ------------------ | ----------------------------------------------------- |
| Deposit submitted by a branch                            | Owner              | The owner acts on it the same day                     |
| Deposit confirmed or rejected                            | The branch's staff | Closes the loop on money the staff member handed over |
| Daily closing summary per branch (sales, cash, variance) | Owner              | The one message that replaces opening the app         |
| Stock variance submitted, or a balance at zero           | Owner              | Needs a decision before the next shift                |
| Transaction corrected by the owner                       | The branch's staff | The staff member's figures change                     |
| Nobody clocked in at a branch by an hour the owner sets  | Owner              | An absence is only useful if it is known early        |
| Promo claim limit reached                                | Owner              | The promo must be announced as finished               |

| Option                                             | For                                                                                                                                            | Against                                                                                                                                              |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. Simulated outbox (recommended for the demo)** | Demonstrates the whole design — events, recipients, message text, timing — at no cost and with no abuse surface; honest under FR-35 and NFR-18 | Nothing is actually delivered                                                                                                                        |
| 2. Real sending in the public demo                 | Nothing it gains that option 1 does not                                                                                                        | Anyone who signs in can make the demo send WhatsApp messages to whichever number is configured; paid per message; the number can be reported as spam |
| 3. Real sending in a private instance only         | What a real business needs                                                                                                                     | Needs a number, a paid package, recipient numbers as personal data, and NFR-16 failure handling                                                      |

**Recommendation: option 1 in this revision, option 3 only under the real reading of decision (a).**
The owner should confirm the event list and say which messages go to staff rather than only to
themselves, because that decides whether the system has to hold staff phone numbers at all.

### (d) Camera attendance — what is stored, for how long

**Assumed:** in the public demo nothing is stored. The camera preview opens so the flow is real to
use, the captured frame never leaves the browser, and the attendance record carries "foto simulasi"
with a seeded placeholder (FR-54, NFR-15).

A photograph of a face is personal data, and in a public demo the faces would belong to strangers
who happened to try the product. Storing them would create a liability for a portfolio piece, and
`identity.md` and the security rules both point the other way.

| Option                                                                         | For                                                                                                                   | Against                                                                                                                                             |
| ------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. No camera; attendance is a button                                           | Simplest, zero risk                                                                                                   | The owner asked for a photo, and the photo is the point: it is what makes attendance hard to fake                                                   |
| **2. Camera opens, frame discarded in the browser (recommended for the demo)** | The flow, the permission prompt and the failure path are all demonstrable; zero bytes stored; nothing to delete later | A reviewer must be told why no photo appears; the label does that                                                                                   |
| 3. Capture stored, deleted at the hourly reset                                 | Looks complete                                                                                                        | The demo would hold photographs of real strangers for up to an hour, with published credentials letting any other visitor open them. Not acceptable |

Under the real reading, the recommendation is: store the image server-side, show it only to the
owner, never include it in an export or the activity log, delete it automatically 30 days after
capture while keeping the attendance record, state all of that on the capture screen before the
camera opens, and check Indonesian personal-data obligations before go-live. RYDESON has not
checked those obligations; that check is a task, not a claim.

### (e) "Promo Instagram" — a code claimed in store, or something posted to Instagram?

**Assumed:** it is a promo the owner announces on Instagram by hand and the system runs in store —
terms, period, branches, claim limit, claim recorded against a sale, and reporting of what was given
away (FR-55 to FR-57). The application publishes nothing.

| Option                                                                | For                                                                                                                         | Against                                                                                                                                                                                                                                                                                                                               |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **1. In-store promo with copy-ready terms (recommended)**             | All the operational value — the discount, the limit, the claim, the cost — and it works for any channel, not only Instagram | The word "Instagram" in the menu then describes where the owner announces it, not an integration                                                                                                                                                                                                                                      |
| 2. The same, plus generated caption and image for the owner to post   | Saves the owner a step                                                                                                      | A small content feature; no integration needed                                                                                                                                                                                                                                                                                        |
| 3. Automated publishing through the Instagram Graph API               | Posting from the app                                                                                                        | Needs an Instagram professional account, a Meta app with the content-publishing permission through app review, a user access token, and it is limited to 50 posts per 24 hours; a public demo must not post to a real account at all — https://developers.facebook.com/docs/instagram-platform/instagram-graph-api/content-publishing |
| 4. Reading Instagram metrics (reach, follower growth) into the report | Would connect promo cost to promo effect                                                                                    | Same credential and review burden, and the figures could not be verified from inside the demo                                                                                                                                                                                                                                         |

**Recommendation: option 1 now, option 2 if the owner wants it, never option 3 in the public demo.**
The owner should confirm what a claim is worth operationally: a fixed discount, a free item, or a
percentage — the requirement as written supports a percentage or a rupiah amount, not a free item.

## 12. Conflicts with the build that exists

Version 0.1.0 of `apps/pos` implements revision 1 and is deployed. Each row below is a place where
this revision contradicts it. Sizes are RYDESON's estimate relative to the original build of the
application, not measured: **small** = a contained change in one feature folder; **medium** =
schema, API, UI and tests across several features; **large** = comparable to building a feature area
from nothing.

| #   | Conflict                                                                                                                                                                                         | Evidence in the build                                                                                                                                            | What it costs to change                                                                                                                                                                                                                                                                                                                                                                                            | Size                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------- |
| 1   | **One shop becomes several branches.** The data model is deliberately single-tenant and stock is one number per product.                                                                         | `03-architecture.md` §6: "one shop, no tenant column (multi-outlet is out of scope)"; `products.stock_on_hand` is a single maintained balance with a CHECK ≥ 0   | A `branches` table; a branch column on sales, movements and every new record; branch stock becomes its own table (branch × item balance) because a product now has one balance per branch; the guarded decrement, the ledger invariant, every index, every report query, the seed, and the concurrency tests all change. ADR 0006 is superseded. This is the single largest item and everything else depends on it | **Large**                 |
| 2   | **"Cashier" becomes "staff", and staff accounts are created by the owner.** The build has exactly two user rows and no user management by design.                                                | FR-1 of revision 1; `users.role` has `CHECK IN ('owner','cashier')` **and a UNIQUE constraint**, so a second staff row is impossible; no account endpoints exist | Drop the UNIQUE on role, add branch and active columns, add create/edit/move/deactivate endpoints and screens, put the branch in the session, and extend the route policy from role-only to role-and-branch. Rename `cashier` to `staff` through the enum, route policy, both message catalogues and the tests                                                                                                     | Medium                    |
| 3   | **Hourly reset against records that only mean something cumulatively.** Petty cash, deposits, attendance and the activity log are histories; wiping them hourly makes them look empty or absurd. | FR-33; `apps/pos/README.md`: the database file is "deleted and rebuilt at every start"                                                                           | Under the demo reading: keep the reset and seed every new record type with 60 days of plausible history (section 10) — most of the work is seed and determinism, not schema. Under the real reading: remove the reset and the delete-on-start, add backups and data-preserving migrations (decision (a), item 2)                                                                                                   | Medium                    |
| 4   | **FR-35 forbade uploads and outbound calls; the new scope names a camera, Firebase, Fonnte and Instagram.** A direct contradiction.                                                              | Revision 1 FR-35; `03-architecture.md` §3: "There is no arrow out of the application"                                                                            | As recommended (camera discarded in the browser, integrations simulated): small — one amended requirement, a camera component, a message-log table and labels. As real integrations: large, and it changes the deployment, the secrets, the egress rules and the cost model                                                                                                                                        | Small / large             |
| 5   | **Staff must never see HPP or margin, but the sale screen already ships the whole catalogue to the browser.** Adding cost to the product shape would leak it to every staff device.              | `apps/pos/docs/api.md`, `GET /api/v1/catalog` returns the product list to the client; `Product` shape is shared                                                  | Split the product shape by role so cost never enters the Kasir payload, and add the NFR-12 and NFR-13 tests over every route. Cheap if done at the start of the revision, expensive to retrofit after the owner screens are built                                                                                                                                                                                  | Small                     |
| 6   | **Kasir is no longer an owner menu item**, though the owner may still open it.                                                                                                                   | `/kasir` is allowed for C and O, and appears in the owner's navigation                                                                                           | Navigation only; keep owner access so the owner can demonstrate or cover a branch                                                                                                                                                                                                                                                                                                                                  | Small                     |
| 7   | **Transaction numbers recur after a reset, and now have to be unique across branches.** Already an accepted defect against revision 1's FR-18.                                                   | `06-qa-report.md` open item 2: `261126-0001` was issued twice; architecture open issue 3                                                                         | Put the branch code in the number and take the counter from a per-branch, per-date sequence that the reset restores with the seed, or accept the recurrence again in writing. Decide with the architect                                                                                                                                                                                                            | Small                     |
| 8   | **Profit and margin need a cost snapshot on every sale line, including the 60 days of seeded history.** Lines today snapshot name, SKU, category and price only.                                 | `03-architecture.md` §6.2, `sale_items`                                                                                                                          | One column, one write path, and a seed that gives every historical line a cost consistent with its product; plus the report arithmetic of FR-58 and FR-59                                                                                                                                                                                                                                                          | Medium                    |
| 9   | **One shop-settings row versus per-branch settings** (tax, low-stock defaults).                                                                                                                  | `shop_settings` has `CHECK (id = 1)`                                                                                                                             | A branch-settings table and a tax lookup per sale; the stored per-sale tax snapshot already exists, so history is unaffected                                                                                                                                                                                                                                                                                       | Small                     |
| 10  | **Caps and rate limits were written for four write endpoints; there are now about twenty.** One visitor can already exhaust a shared cap.                                                        | FR-34; `06-qa-report.md` security finding L-2 (open, accepted)                                                                                                   | Per-area caps (FR-34 as amended) and a limiter bucket per area. Mechanically small, but it needs a judgement on how much a single visitor may consume                                                                                                                                                                                                                                                              | Small                     |
| 11  | **The session carries `{userId, role}` and nothing about a branch.**                                                                                                                             | `03-architecture.md` §8                                                                                                                                          | Add the branch to the sealed cookie or look it up per request; every authorisation decision then takes both. Small in itself, but it is the hinge of BR-5 and NFR-12, so it must be designed before the features                                                                                                                                                                                                   | Small                     |
| 12  | **Single instance, in-process SQLite, in-memory rate limits, no backup** — fine for a demo, not for a business that depends on it.                                                               | ADR 0006; `apps/pos/README.md` "Exactly one instance of the application is supported"                                                                            | Nothing under the demo reading. Under the real reading: PostgreSQL, a shared limiter store, backups and restore tests, and a new ADR                                                                                                                                                                                                                                                                               | Large (real reading only) |
| 13  | **`03-architecture.md` and `04-ui-plan.md` describe revision 1 throughout** — 22 menus, two navigation sets, a branch switcher and phone-first staff screens are not in either.                  | Both documents, read 2026-11-26                                                                                                                                  | Both need a revision after this PRD is approved. The UI plan's visual direction, token additions and accessibility work carry over; the screen inventory and navigation model do not                                                                                                                                                                                                                               | Medium                    |

A practical consequence: items 1, 2, 5, 7, 8, 9 and 11 are all schema and authorisation decisions
that are cheap at the start of the revision and expensive once the new screens exist. They should be
settled by the architect in one pass before any of F-11 to F-20 is built.

## 13. Other assumptions and open questions

Beyond the five decisions in section 11. Owner of every item: the RYDESON owner. Status of every
item: assumed, unconfirmed.

| #   | Assumption or question                                                                                                                                                            | What changes if it is wrong                                                                                                                                                                                                                          |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Four seeded branches, one of them deactivated, and one staff account per branch                                                                                                   | Seed only, plus the FR-34 caps. A much larger branch count would change the dashboard's layout and NFR-17                                                                                                                                            |
| 2   | Selling prices and HPP are the same at every branch; only stock and settings are per branch                                                                                       | Per-branch pricing adds a price table, a lookup per sale and a per-branch margin that no longer compares like with like. Medium                                                                                                                      |
| 3   | A staff member belongs to exactly one branch at a time                                                                                                                            | Several branches per account changes the session, every "branch of the session" rule and the Kasir screen (a branch chooser). Medium                                                                                                                 |
| 4   | Recipes compute HPP and do not consume ingredient stock (FR-44)                                                                                                                   | Automatic consumption per sale makes every sale a multi-item stock transaction, needs unit conversion and waste rules. Large                                                                                                                         |
| 5   | A daily stock count is one submission per branch per business date, and only the owner's confirmation moves stock                                                                 | Letting staff adjust stock directly removes the variance flow and weakens the "staff cannot change the record" claim. Small but material                                                                                                             |
| 6   | Expected cash is cash sales minus till expenses (FR-50); petty cash is a separate float                                                                                           | Including petty cash in the till, or counting QRIS in the deposit, changes FR-50, the deposit screen and every seeded deposit                                                                                                                        |
| 7   | A promo gives a percentage or a rupiah discount, not a free item, and a sale carries at most one promo                                                                            | Free-item and stacked promos change FR-7, FR-12, the sale line model and the reports. Medium                                                                                                                                                         |
| 8   | Attendance is clock-in and clock-out only: no shift schedule, no lateness rule, no payroll figure                                                                                 | A schedule introduces an entity, a rule per branch and a lateness calculation. Medium                                                                                                                                                                |
| 9   | The activity log holds one entry per write and is never trimmed within a reset cycle                                                                                              | Under the real reading it needs a retention period and an archive, and the log becomes the largest table                                                                                                                                             |
| 10  | The hourly reset keeps its 60-second budget although the seed roughly doubles (NFR-3)                                                                                             | If the seed cannot be written in time, either the history shortens or the reset becomes incremental. To be confirmed by the architect                                                                                                                |
| 11  | Staff screens are phone-first and owner screens laptop-first, both responsive (NFR-10)                                                                                            | Layout work in the UI plan, not requirements                                                                                                                                                                                                         |
| 12  | The 22 menus the owner listed become the navigation as listed, with the owner's menu grouped rather than a flat list of 16                                                        | Navigation only; the ui-ux-designer decides the grouping                                                                                                                                                                                             |
| 13  | Question: should the demo still be one shared dataset, now that a visitor acting as the owner can deactivate a branch or a staff account and lock other visitors out of a branch? | Default: yes, shared, with the FR-34 caps and the hourly reset, and the seeded owner account cannot be deactivated. A dataset per visitor would remove the problem and changes the architecture. Related to decision (a) and to security finding L-2 |
| 14  | Question: does the owner want the revision 1 demo to stay available while this revision is built?                                                                                 | Default: yes — the deployed 0.1.0 stays up until the revision replaces it. If not, the catalog entry and the roadmap status change meanwhile                                                                                                         |
