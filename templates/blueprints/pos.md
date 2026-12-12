# Blueprint: Point of Sale

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

A small retail or food-and-beverage business records sales by hand or in a spreadsheet, so
daily revenue is hard to confirm, stock on the shelf differs from the record, and the owner
cannot tell which products sell. A POS records each sale at the counter, moves stock with it,
and turns the day into a report.

A RYDESON demo of this type must prove that a sale is faster than writing it down, that totals
and stock are always right, and that the owner can read the day in a few seconds.

## Typical users and their jobs

| User                             | Context of use                                                                                | Main jobs                                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Cashier                          | Standing at a counter, tablet or desktop with touch, a queue waiting, hundreds of sales a day | Ring up items, take payment, give change, hand over a receipt                       |
| Store supervisor or stock keeper | Tablet or laptop in the back room, daily                                                      | Receive goods, adjust stock, correct or void a sale, close the day                  |
| Owner                            | Phone or laptop, away from the store, once or twice a day                                     | See today's sales, best sellers and low stock; review period reports; change prices |

## Primary journey

A cashier completes a sale. Budget: a three-item cash sale in well under twenty seconds, with
no page change and no confirmation dialog on the happy path.

1. Taps products on the grid (or searches, or scans a barcode); each tap adds one to the order.
2. Adjusts quantity or removes a line in the order panel.
3. Presses pay; the total is the largest element on screen.
4. Chooses the payment method; for cash, enters the amount received and sees the change.
5. Confirms; the sale is stored, stock moves, the receipt is shown.
6. The screen is ready for the next customer.

Secondary journeys:

- A supervisor records a goods receipt and sees stock on hand and the movement history change.
- The owner opens the dashboard on a phone and reads today's revenue, sales count and top items.
- A supervisor voids a mistaken sale with a reason; stock returns and the report reflects it.

## Core modules

| Module                             | What it does                                                                        | Must-have for a first version?         |
| ---------------------------------- | ----------------------------------------------------------------------------------- | -------------------------------------- |
| Checkout                           | Build an order, take payment, show a receipt                                        | yes                                    |
| Products and categories            | Name, price, category, SKU, active flag                                             | yes                                    |
| Stock                              | Stock on hand per product with a movement history (sale, receipt, adjustment, void) | yes                                    |
| Sales history                      | List and detail of past sales; void with reason                                     | yes                                    |
| Reports                            | Daily summary and period report by product, category and payment method             | yes                                    |
| Owner dashboard                    | Today at a glance, low stock, top products                                          | yes                                    |
| Users and roles                    | Cashier, supervisor, owner                                                          | yes                                    |
| Shifts and cash drawer             | Opening float, cash in and out, expected against counted cash at close              | later (optional; confirm in discovery) |
| Discounts, tax and service charge  | Line or order discounts; configurable rates                                         | later (decide per business type)       |
| Modifiers and notes                | Sugar level, toppings, "no ice" for food and beverage                               | later                                  |
| Customers, tables, kitchen tickets | Open orders per table, order routing                                                | later                                  |
| Multi-outlet                       | Separate stock and reports per outlet                                               | later                                  |
| Hardware                           | Receipt printer, barcode scanner, cash drawer kick                                  | later                                  |

## Data model starting point

| Entity              | Key fields                                                                                        | Relationships                                    |
| ------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `outlets`           | name, city, timezone                                                                              | Scope for everything below, even with one outlet |
| `users`             | name, role, outlet                                                                                | Records who made each sale and movement          |
| `categories`        | name, sort order                                                                                  | Has many products                                |
| `products`          | sku, name, category, price, stock_on_hand, track_stock, is_active                                 | Has many movements and sale items                |
| `sales`             | sale number, business_date, status, subtotal, discount, tax, total, cashier, client-generated key | Has items and payments                           |
| `sale_items`        | sale_id, product_id, product name, unit price, quantity, line total                               | Snapshot of what was sold                        |
| `payments`          | sale_id, method, amount, cash received, change                                                    | One or more per sale                             |
| `stock_movements`   | product_id, quantity_delta, reason, reference, user, created_at                                   | The ledger; stock_on_hand is its balance         |
| `shifts` (optional) | cashier, opened_at, opening float, closed_at, expected cash, counted cash                         | Has many sales                                   |

The `database-design` skill contains a worked example of exactly this model; start there.

Traps specific to this domain:

- **Price snapshots on sale lines.** Changing a price tomorrow must not change yesterday's
  report.
- **Stock is a ledger.** Never overwrite a number; every change is a movement with a reason
  and a user. An adjustment is a movement too.
- **Money is integer rupiah.** Whole rupiah in `bigint`; discount and tax stored as amounts.
  Decide where percentage results are rounded (per line or per sale) and do it in one place.
- **Business date is not the UTC date.** A sale at 00:30 WIB belongs to that local day. Store
  the instant in UTC, a `business_date` in the outlet's timezone, and the timezone (WIB, WITA
  or WIT) on the outlet. Decide when a "day" ends for a venue open past midnight.
- **Products with sales are deactivated, never deleted.**
- **Voids are new facts.** A void sets a status with who, when and why, and inserts reversing
  stock movements; the original rows stay.
- **Sale numbers** must be unique and gap-tolerant; do not derive them from a count.
- **Not every item tracks stock.** A made-to-order drink has no shelf count unless recipes are
  in scope; `track_stock` keeps that honest.

## Key screens

- **Checkout** — complete a sale — one fixed screen without page scroll: product tile grid
  with category tabs filling the left, order panel at fixed width on the right, total and pay
  action always in the same place. Payment as an in-place panel with a keypad grid for cash.
  Tablet landscape at a counter and desktop; touch targets large; keyboard and scanner input
  supported. Phone is usable, not equal.
- **Receipt** — confirm and hand over — narrow receipt layout, printable, "new sale" action.
- **Sales history** — find and correct a sale — dense table with date and status filters,
  split view to the sale detail.
- **Products** — maintain the catalog — table with inline price edit, form for full detail.
- **Stock** — know what is on hand — table sorted by low stock first; stock card per product
  as a ledger table; a short form for receipts and adjustments.
- **Reports** — read a day or a period — figures row, one trend chart, tables by product,
  category and payment method; CSV export. Laptop.
- **Owner dashboard** — today in ten seconds — a row of figures, top products as a ranked
  list, low stock as a list. Phone first.
- **Shift open and close** (if in scope) — account for cash — a short form and a summary.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`).

| Concern         | Default                                                                      | Why                                                                          | Consider instead when                                                                       |
| --------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Framework       | Next.js (App Router), TypeScript strict                                      | One app for a highly interactive checkout screen and server-rendered reports | Offline-first is required → a client-heavy app with a local store and a sync API            |
| Checkout screen | A client component with local order state                                    | The order must respond instantly, with no round trip per tap                 | —                                                                                           |
| Database        | PostgreSQL                                                                   | Transactions and check constraints for sale plus stock                       | A single-device, self-contained demo → SQLite                                               |
| Data access     | Drizzle ORM with SQL migrations                                              | Default; the guarded stock update is plain SQL                               | Team prefers Prisma                                                                         |
| IDs             | UUID for sales, generated on the client                                      | Doubles as the idempotency key and leaves room for offline later             | —                                                                                           |
| Auth            | Auth.js or Better Auth with roles                                            | Never hand-rolled                                                            | A PIN-based cashier switch on a shared device is required → add it on top of a real session |
| Validation      | Zod at every boundary                                                        | Default                                                                      | —                                                                                           |
| Charts          | Apache ECharts or Recharts                                                   | Default; only a few charts are needed                                        | —                                                                                           |
| Styling         | Tailwind CSS v4 with `@rydeson/design-tokens`                                | Default                                                                      | —                                                                                           |
| Receipts        | HTML with print styles                                                       | No hardware dependency in the demo                                           | A thermal printer is in scope → ESC/POS behind an adapter                                   |
| Tests           | Vitest (totals, rounding, stock, permissions), Playwright (the sale journey) | Arithmetic and concurrency are the risks                                     | —                                                                                           |

Offline tolerance is not a default. It changes the architecture (local storage, sync,
conflict rules) and is decided in discovery.

## Roles and permissions

| Role       | Can                                                                                                    | Cannot                                                                 |
| ---------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| Cashier    | Make sales, view own shift's sales, reprint a receipt                                                  | Change prices, adjust stock, void a completed sale, see period reports |
| Supervisor | Everything a cashier can; void with reason; receive and adjust stock; edit products; view daily report | Manage users; delete history                                           |
| Owner      | Everything; manage users and prices; all reports                                                       | Edit or delete a completed sale's lines (corrections are voids)        |

Demo account plan: one account per role with `example.com` addresses, listed in the README
and selectable on the login screen as labelled demo accounts. The cashier account lands
directly on the checkout screen; the owner lands on the dashboard.

## Demo data plan

- **Fictional business:** "Kedai Kopi Contoh (Demo)", a coffee shop in Bandung, open 08.00 to
  22.00 WIB. A food-and-beverage counter gives short product names, clear categories and a
  visible daily rhythm. For a retail variant, use "Toko Contoh Sejahtera (Demo)", a minimarket.
- **Products:** 40–60 in five or six categories with generic names: es kopi susu Rp 18.000,
  americano Rp 20.000, teh tarik Rp 15.000, nasi goreng Rp 25.000, roti bakar cokelat
  Rp 17.000, air mineral Rp 6.000. Packaged goods track stock; made-to-order drinks do not.
- **Sales:** 90 days ending today, dated relative to the seed run, about 80–200 sales a day
  with a morning and evening peak, busier weekends, a few bestsellers and a long tail, some
  voids, a mix of cash and non-cash.
- **Stock:** receipts and adjustments in the movement history; a handful of low-stock items so
  the dashboard has something to flag.
- **Labelling:** a persistent "Demo — simulated data" marker in the top bar and on every
  receipt ("Not a valid proof of payment").
- **Simulated:** non-cash payments (shown as "simulated QRIS" and "simulated card", confirmed
  by a button), receipt printing (on-screen and browser print), barcode scanning (keyboard
  input), cash drawer.
- **Reset:** an idempotent, deterministic seed script; on a public demo, restore on a schedule
  because visitors will create sales, and state the reset in the UI.

## Design direction notes

The cashier is standing, working with one hand, repeating the same action all day with people
waiting; a mistake costs money and an awkward conversation. That implies: one fixed screen, no
scrolling during a sale, large targets, the total as the dominant element, prices in tabular
figures, instant feedback on every tap, and no modal on the happy path. The owner is the
opposite: unhurried, on a phone, reading. Reports are analytical and quieter. Classify the two
areas separately, as `docs/design-system/principles.md` describes.

What makes this type look generic: a sidebar admin template with the checkout as one page
among many, product tiles with shadows and icons, a dashboard of coloured stat cards, and a
payment modal stacked on a confirmation modal.

Staying on RYDESON tokens: neutrals, type and spacing unchanged; white surface with hairlines;
blue only on the action that completes the sale; status carried by text as well as colour.
Character comes from the fixed two-pane counter layout and the running total.

## Risks and traps

- **Double-submitted sales.** A double tap on "pay" or a retry after a slow response stores
  the sale twice. Use the client-generated sale ID as an idempotency key.
- **Concurrency on stock.** Two registers selling the last unit. Use a guarded decrement
  inside the sale transaction; decide whether the POS blocks or allows negative stock.
- **Rounding.** Percentage discounts and tax produce fractions of a rupiah; cash has no small
  coins. Define one rounding rule, apply it in one function, test it.
- **Wrong day in reports** from UTC dates or from venues open past midnight.
- **Editing history.** Letting anyone edit a completed sale destroys trust in the reports.
- **Slow checkout.** A network round trip per item tap makes the POS slower than a notebook.
- **Cash that does not reconcile** when shifts are in scope but cash-in and cash-out are not.
- **Cashier sees what they should not.** Reports and price editing hidden in the menu but
  reachable by URL. Enforce on the server.

## Scope for a first demonstrable version

In scope:

- Checkout with cash and one simulated non-cash method, on-screen receipt.
- Products and categories; stock on hand with movement history; receipts and adjustments.
- Sales history with void.
- Daily and period reports; owner dashboard.
- Three roles with demo accounts; one outlet.

Explicitly out of scope:

- Offline operation and sync.
- Printer, scanner and cash drawer hardware.
- Shifts and cash reconciliation, unless discovery promotes them.
- Modifiers, recipes and ingredient stock; tables and kitchen tickets.
- Multi-outlet, customers and loyalty, purchasing and suppliers, accounting, tax invoices.

## Questions to settle in discovery

1. Retail or food and beverage? It decides modifiers, stock tracking and the product grid.
2. Counter device: tablet, desktop with touch, or both? Is a barcode scanner expected?
3. Must sales continue when the connection drops? If yes, the architecture changes.
4. Are shifts and cash drawer reconciliation in the first version?
5. Are tax, service charge and discounts needed, and are prices tax-inclusive?
6. Should the POS block a sale when stock is insufficient, or allow it and flag it?
7. One outlet or several? One timezone or more?
8. Which payment methods are shown, all simulated?
