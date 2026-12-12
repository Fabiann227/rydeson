# RYDESON Kasir Demo — discovery

Status: assumptions unconfirmed (owner unavailable during discovery; see "Questions asked and answers")
Project type: concept
Blueprint: templates/blueprints/pos.md

Date: 2026-11-25. Working title was "Point of Sale"; slug `pos`.

## Problem

An Indonesian small or medium business owner who is considering RYDESON currently has only the
company website's description of what RYDESON builds, which gives a non-technical person no way
to judge whether the work would actually suit a counter, a stock room and an owner's phone.
RYDESON has no published track record to point to (`docs/company/identity.md`), so the judgment
has to come from something the visitor can operate personally, in a few minutes, without
installing anything or talking to anyone.

The demonstration uses a situation these owners recognise. In the fictional coffee shop, sales
are written by hand, so daily revenue is hard to confirm, the stock record differs from the
shelf, and the owner cannot tell which products sell
(`apps/website/src/content/projects/point-of-sale.yaml` states the same three problems). If the
demo is slow, confusing, wrong by one rupiah, or shows something offensive left by an earlier
visitor, it damages trust instead of creating it.

## Users and jobs

Real people who open the demo are visitors. Each one plays one of two fictional roles.

| Role                                                                                               | Context of use                                                                                                                  | Jobs                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Primary?                                                 |
| -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| Visitor (business owner or manager evaluating RYDESON, retail or food and beverage, not technical) | Own laptop or phone, arriving from the RYDESON website or a shared link; a few minutes; no guidance; ordinary mobile connection | When I am deciding whether RYDESON could build software for my business, I want to try a working application myself, so I can judge its quality without relying on claims.                                                                                                                                                                                                                                                                                                                                                       | Role that the demo exists for; plays the two roles below |
| Cashier (fictional role)                                                                           | Standing at a counter with a queue; tablet first, also laptop and phone; one sale after another                                 | **When a customer is waiting to pay, I want to ring up the items and take payment in a few taps, so I can hand over the right change and a receipt and serve the next person.** Also: when a customer asks about an earlier purchase today, I want to find that sale and show its receipt.                                                                                                                                                                                                                                       | **Primary role, primary job**                            |
| Owner (fictional role; also does the supervisor's work)                                            | Phone or laptop, away from the counter, once or twice a day; unhurried                                                          | When I check on the shop, I want to see today's revenue, sales count, best sellers and low stock at a glance, so I know whether anything needs my attention. When goods arrive or a count differs, I want to record it, so the stock record matches the shelf. When a sale was entered by mistake, I want to cancel it with a reason, so reports and stock are right. When I plan, I want sales for a day or a period by product, category and payment method. When prices or the menu change, I want to update products myself. | No                                                       |

The blueprint's third role (supervisor or stock keeper) is merged into the owner: the owner
fixed two roles, and a two-person coffee shop has no separate supervisor.

## Business objective

A visitor who has never seen the application completes a sale as the cashier and then finds
that sale reflected in the owner's figures and stock, unaided and within a few minutes, and
leaves with evidence that RYDESON builds correct, usable business software.

Signals of success (things to look for once the demo is live; none is a result):

- In an unassisted trial, a first-time visitor on a phone goes from the login page to a
  displayed receipt without asking for help.
- A sale made as cashier is visible to the owner role immediately: in today's figures, in the
  sales history, and as a stock movement for any stock-tracked item.
- Totals, change, stock on hand and report figures agree with a hand calculation on any sale a
  reviewer chooses to check.
- At any time of day the public demo shows only plausible coffee-shop content, with the
  simulation label visible on every page.

## Known / assumed / unknown

| Statement                                                                                                                                    | Status                             | Basis or default                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Concept project; all data simulated and labelled in the UI                                                                                   | Known                              | Owner decision in the brief; catalog entry `projectType: concept`                                                                                                                                                  |
| Public demo at `https://pos.76-13-22-7.sslip.io`, shared server with 2 vCPU and about 4 GB RAM free, no swap                                 | Known                              | Brief; `docs/deployment/README.md`; `STATUS.md`                                                                                                                                                                    |
| Audience: Indonesian SMB owners (retail and F&B), non-technical, a few minutes on laptop or phone; cashier screen must work well on a tablet | Known                              | Brief                                                                                                                                                                                                              |
| Fictional business "Kedai Kopi Contoh (Demo)", whole rupiah, WIB                                                                             | Known                              | Brief; blueprint                                                                                                                                                                                                   |
| Two roles (owner, cashier); v1 feature list and exclusions                                                                                   | Known                              | Brief                                                                                                                                                                                                              |
| Demo credentials shown on the login page; data resets automatically; no uploads; abuse limits                                                | Known                              | Brief                                                                                                                                                                                                              |
| Product name is "RYDESON Kasir Demo"                                                                                                         | Assumed                            | Chosen from three candidates below; not checked against trademark registers                                                                                                                                        |
| Interface is Indonesian only in v1, with all strings held in one message catalogue so English can be added later                             | Assumed                            | The stated audience is Indonesian; a second language doubles copy and screen verification. Rejected: Indonesian default with an English switch                                                                     |
| Demo data resets every hour on the hour (WIB)                                                                                                | Assumed                            | Shared accounts mean a visitor can rename products; an hour bounds how long that stays visible. Rejected: nightly reset (up to 24 h exposure); a private dataset per visitor (best isolation, a much larger build) |
| A sale is blocked when a stock-tracked item has insufficient stock; stock never goes negative                                                | Assumed                            | Proves "stock is always right"; blueprint question 6. Rejected: allow and flag negative stock                                                                                                                      |
| Made-to-order drinks and food do not track stock; packaged goods and pastries do                                                             | Assumed                            | Blueprint; recipes and ingredient stock are out                                                                                                                                                                    |
| Tax is one optional rate added on top of prices, off in the seeded shop                                                                      | Assumed                            | Small coffee shops usually show a single price; keeps first-try totals round. Rejected: on by default at 10%; tax-inclusive prices                                                                                 |
| No cash rounding: totals are exact whole rupiah                                                                                              | Assumed                            | One rounding rule is easier to verify. Rejected: rounding cash totals to the nearest Rp 100                                                                                                                        |
| One simulated non-cash method, labelled "QRIS (simulasi)"; one payment per sale                                                              | Assumed                            | Blueprint's first-version scope; QRIS is the non-cash method this audience recognises (general knowledge). Rejected: adding simulated card; split payments                                                         |
| Business day is the WIB calendar date, midnight to midnight                                                                                  | Assumed                            | The fictional shop closes at 22.00; no late-night cut-off needed                                                                                                                                                   |
| Cashier may apply a per-transaction discount without owner approval                                                                          | Assumed                            | Keeps the sale to one person in a demo. Rejected: owner approval or a discount cap                                                                                                                                 |
| No user management: exactly two seeded accounts whose passwords cannot be changed                                                            | Assumed                            | A changeable password on a public account locks every other visitor out                                                                                                                                            |
| About 36 products and 60 days of history (blueprint suggests 40–60 and 90)                                                                   | Assumed                            | Smaller catalogue is easier to scan in minutes; a smaller dataset makes an hourly reset cheap on the shared server                                                                                                 |
| Whether real visitors arrive mostly on phones or laptops                                                                                     | Unknown, does not change the build | Both are supported from 360 px upward                                                                                                                                                                              |

No unknown remains that would change what is built; the assumptions above await confirmation.

## Constraints

- Public and unauthenticated in effect: anyone can sign in with the published demo accounts.
- Shared server: the demo must leave capacity for other projects and must not need swap.
- No real personal data, no real credentials, no real payments (`.claude/rules/security.md`).
- No invented clients, metrics or testimonials anywhere in the product (`identity.md`).
- Indonesian locale: whole rupiah formatted as `Rp 18.000`, dates and times in WIB (UTC+7).
- Devices: phone, tablet and laptop browsers; touch and keyboard. No hardware.
- Must be buildable, verifiable and deployable in one pass; scope is cut to fit that.
- Visitors' connections are ordinary mobile data; the demo requires a connection (no offline).

## Product name

| Candidate                       | For                                                                                                       | Against                                                                    |
| ------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| **RYDESON Kasir Demo** (chosen) | Says who made it, what it is and that it is a demo, in words the audience uses; "kasir" is a generic word | Plain                                                                      |
| Kasir Contoh by RYDESON         | Echoes "Kedai Kopi Contoh"                                                                                | Reads as the shop's name; mixes languages                                  |
| RYDESON Counter                 | Works in both languages                                                                                   | "Counter" is less familiar than "kasir" to the audience; does not say demo |

The name pairs the RYDESON brand with a generic word, so it does not imitate an existing POS
brand name. No trademark search was made.

## Reference products

From general knowledge, not researched for this document; no detail below is verified.

| Product or category                                      | What it does well here                                  | Why it does not solve this                                                                                                    |
| -------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Notebook and calculator                                  | Zero cost, zero training, works without power or signal | No stock link, no totals by product, easy to miscount; the situation the demo starts from                                     |
| Spreadsheet                                              | Flexible, owners already have it                        | Slow at a counter, no guard against errors, no roles                                                                          |
| Subscription cloud POS services aimed at Indonesian SMBs | Complete: hardware, payments, multi-outlet              | They are finished products to subscribe to; they say nothing about RYDESON's ability to build software fitted to one business |
| Free phone cashier apps                                  | Quick to start on a phone                               | Same as above; limited reporting and stock                                                                                    |

The demo is not a competitor to these. It is evidence of capability, and it should look and
behave like a product an owner would accept at their own counter.

## Risks

| Risk                                                                                                                                                                               | Response                                                                                                                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A non-technical visitor does not understand they must pick a role, or cannot complete a first sale within a couple of minutes, and leaves                                          | One-action sign-in per role with a one-line description of what to try; cashier lands directly on checkout; no dialog on the happy path                                                  |
| A visitor types offensive or promotional text into a product name and the next prospect sees it                                                                                    | Free text limited to product and category names with length and character limits; all other inputs are numbers or fixed choices; hourly reset; no uploads; not indexed by search engines |
| A reset or another visitor's edit lands while someone is mid-trial, and the demo looks broken                                                                                      | The next reset time is always visible; after a reset the visitor is told what happened; the cart survives; seeded products keep their identity across resets                             |
| Totals, stock or reports are wrong under concurrency or retries (hardest technical part: one atomic sale with a guarded stock decrement, idempotent submission, WIB business date) | Rules stated precisely in the PRD with worked examples; failure paths for double submit and last-unit races are requirements, not edge cases                                             |
| Automated abuse exhausts the shared server and affects other projects (third-party dependency: the shared host and the sslip.io name service)                                      | Rate limits per client, caps on rows created between resets, a stated memory ceiling; sslip.io outage is accepted for a preview                                                          |
| Scope growth toward a "complete" POS (shifts, modifiers, loyalty, second language)                                                                                                 | Exclusions listed below and in the PRD; anything new enters as a numbered amendment after v1 is deployed                                                                                 |

## Scope boundary

**In:** sign-in with two demo roles; cashier checkout (find product, cart, quantity,
per-transaction discount, cash and one simulated non-cash payment, change, on-screen receipt
printable from the browser); products and categories; stock as a movement ledger with stock-in
and adjustment; sales history with void by owner; daily and period sales report; owner
dashboard; one optional tax rate; public-demo safeguards (simulation labels, hourly reset,
input limits, rate limits).

**Later:** English interface; CSV export; per-line discounts; a second simulated payment
method and split payments; shifts and cash drawer reconciliation; modifiers and order notes;
user management; using this dataset as the source for the planned BI dashboard demo.

**Out:** offline operation and sync; printer, scanner and cash-drawer hardware; real payment
gateways; multi-outlet; customers and loyalty; purchase orders and suppliers; recipes and
ingredient stock; tables and kitchen tickets; service charge and tax configuration beyond one
rate; tax invoices and accounting; refunds and partial returns (a correction is a full void);
visitor registration; file or image uploads; a supervisor role.

## Questions asked and answers

None asked: the owner was unavailable for this phase and instructed that decisions be made and
recorded. Each row marked "Assumed" above is a decision awaiting confirmation; the PRD repeats
them in order of consequence (section 11).
