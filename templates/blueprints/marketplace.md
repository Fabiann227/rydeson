# Blueprint: Marketplace

> Starting point for discovery, not a specification. Confirm or change every item for the actual product.

## What this application is for

Small sellers who take orders through chat and social media lose track once volume grows, and
their buyers cannot search or compare. A marketplace gives buyers one catalog across sellers
and gives each seller a place to manage products and orders.

A RYDESON demo of this type must prove that a buyer can get from search to a placed order
without friction, that each seller sees only their own products and orders, and that stock and
order totals stay correct when several people act at once. Payment is simulated and labelled.

## Typical users and their jobs

| User                         | Context of use                                           | Main jobs                                                                |
| ---------------------------- | -------------------------------------------------------- | ------------------------------------------------------------------------ |
| Buyer                        | Phone, short sessions, often comparing several products  | Find a product, judge it, order it, follow the order                     |
| Seller (UMKM owner or staff) | Phone or laptop, between other work, several times a day | List and price products, keep stock right, process incoming orders       |
| Platform administrator       | Desktop, occasional                                      | Approve or suspend sellers, manage categories, look into a problem order |
| Guest visitor                | Phone, arriving from a link                              | Browse and search before deciding to register                            |

## Primary journey

A buyer finds a product and places an order.

1. Searches or opens a category from the home page.
2. Narrows the results with filters (category, price range, seller location) and sorting.
3. Opens a product, checks price, stock, variant and seller.
4. Adds to cart; the cart groups items by seller.
5. Checks out: address, shipping option per seller, order summary with totals.
6. Chooses a simulated payment method and confirms.
7. Sees the order confirmation and can open the order status page.

Secondary journeys:

- A seller receives an order, confirms it, marks it shipped with a tracking reference.
- A seller adds a product with variants, price and stock, and sees it in the catalog.
- A buyer checks order history and the status of each seller's part of an order.

## Core modules

| Module                           | What it does                                                       | Must-have for a first version?   |
| -------------------------------- | ------------------------------------------------------------------ | -------------------------------- |
| Catalog and categories           | Browsable product listing across sellers                           | yes                              |
| Search and filters               | Keyword search, category, price, location, sort; state in the URL  | yes                              |
| Product detail                   | Images, price, variants, stock, seller summary                     | yes                              |
| Cart                             | Per-buyer cart grouped by seller, quantity changes, stock re-check | yes                              |
| Checkout                         | Address, shipping option, totals, simulated payment                | yes                              |
| Buyer orders                     | History and status per seller order                                | yes                              |
| Seller area                      | Own products, stock, incoming orders, status updates               | yes                              |
| Accounts and roles               | Sign-in for buyer, seller, administrator                           | yes                              |
| Admin                            | Seller approval, category management, order lookup                 | later (seed sellers as approved) |
| Reviews and ratings              | Buyer feedback on delivered items                                  | later                            |
| Vouchers and promotions          | Discounts at cart or seller level                                  | later                            |
| Seller payouts and platform fees | Settlement accounting                                              | later                            |
| Chat, returns, disputes          | Post-order communication                                           | later                            |

## Data model starting point

| Entity                   | Key fields                                                                          | Relationships                                  |
| ------------------------ | ----------------------------------------------------------------------------------- | ---------------------------------------------- |
| `users`                  | name, email, role                                                                   | A user may own one seller profile              |
| `sellers`                | store name, slug, city, province, status                                            | Has many products and seller orders            |
| `categories`             | name, slug, parent                                                                  | Has many products                              |
| `products`               | seller_id, name, description, category, is_active                                   | Has one or more variants                       |
| `product_variants`       | product_id, seller_id, sku, option label, price, stock_on_hand                      | The thing that is bought                       |
| `stock_movements`        | variant_id, seller_id, quantity_delta, reason, order reference                      | Ledger behind stock_on_hand                    |
| `carts`, `cart_items`    | buyer, variant, quantity                                                            | Holds no price of record                       |
| `checkouts`              | buyer, grand total, payment status, idempotency key                                 | One per payment; has one or more seller orders |
| `orders` (seller orders) | checkout_id, seller_id, order number, status, shipping fee, subtotal, total         | One per seller in a checkout                   |
| `order_items`            | order_id, variant_id, product name, variant label, unit price, quantity, line total | Snapshot of what was bought                    |
| `payments`               | checkout_id, method, amount, status, simulated flag                                 | Events behind "paid"                           |
| `addresses`              | buyer, recipient, city, province, postal code                                       | Copied onto the order at checkout              |

Traps specific to this domain:

- **One checkout, several orders.** A cart spanning three sellers is one payment and three
  orders, each with its own status and shipping. Modelling it as one order breaks the seller
  area and status tracking.
- **Seller scope on every owned row.** `seller_id` sits directly on products, variants,
  movements, orders and (through the order) items, and every seller query filters by it. See
  step 8 of the `database-design` skill.
- **Price and name snapshots** on `order_items`; the shipping address is copied, not
  referenced. An order must not change when the seller edits the product or the buyer edits
  their address.
- **The cart holds no price of record.** Prices and stock are re-read at checkout; tell the
  buyer when something changed.
- **Stock as a ledger** with a maintained balance, decremented in the same transaction that
  creates the order, guarded so it cannot go negative.
- **Money as integer rupiah** (`bigint`, whole rupiah, currency column). Shipping, discount and
  totals are stored amounts, not recomputed.
- **Products with sales are deactivated, never deleted.**
- **Order numbers** are unique and human-readable; timestamps are UTC, displayed in the
  viewer's zone with the label (WIB, WITA, WIT).

## Key screens

- **Home / catalog entry** — start a search — search field first, category list, a product
  grid. Phone first.
- **Search results** — narrow and compare — grid of product tiles (chosen by recognition) with
  filters in a side panel on desktop and a sheet on phone; filter state in the URL.
- **Product detail** — decide — image gallery, price as the dominant element, variant
  selector, stock, seller line; attributes as a definition list.
- **Cart** — review before committing — list rows grouped under seller headings with
  per-seller subtotals.
- **Checkout** — complete the order — a single column in fixed order (address, shipping per
  seller, payment, summary); summary fixed alongside on desktop.
- **Order confirmation and order detail** — know what happens next — status steps per seller
  order, items as rows.
- **Buyer order history** — find an order — list rows with status tags.
- **Seller: orders** — process orders — dense table with status filter, split view to the
  order detail on desktop. Laptop and phone.
- **Seller: products** — maintain the catalog — table with inline stock and price, a form
  page for full editing.
- **Admin: sellers and categories** — oversee — tables. Desktop.

## Recommended stack and why

This is a default. The actual choice is made in phase 3 and recorded in an ADR
(`docs/architecture/adr/`).

| Concern     | Default                                                           | Why                                                                                             | Consider instead when                                                           |
| ----------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Framework   | Next.js (App Router), TypeScript strict                           | Server-rendered catalog pages for speed and search engines, authenticated areas in the same app | The catalog is static and tiny → content site with islands                      |
| Database    | PostgreSQL                                                        | Transactions and constraints for stock and orders; relational scoping by seller                 | —                                                                               |
| Data access | Drizzle ORM with SQL migrations                                   | Default; explicit queries make the seller filter visible                                        | Team prefers Prisma                                                             |
| Search      | PostgreSQL full-text search with indexes                          | Enough for a demo catalog; no extra service                                                     | Typo tolerance or very large catalogs are a named requirement → a search engine |
| Auth        | Auth.js or Better Auth, role on the user                          | Three roles, never hand-rolled                                                                  | The host provides auth                                                          |
| Validation  | Zod at every boundary                                             | Default                                                                                         | —                                                                               |
| Payment     | A simulated provider behind an adapter interface                  | The demo runs with no real credentials; a real gateway can replace it                           | A client project with a chosen gateway                                          |
| Images      | Local or object storage behind an adapter, fixed sizes            | Product images dominate page weight                                                             | —                                                                               |
| Styling     | Tailwind CSS v4 with `@rydeson/design-tokens`                     | Default                                                                                         | —                                                                               |
| Tests       | Vitest (totals, stock, permissions), Playwright (search to order) | Money and isolation are the risks                                                               | —                                                                               |

## Roles and permissions

| Role          | Can                                                                | Cannot                                                                                                      |
| ------------- | ------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| Guest         | Browse, search, view products, build a cart in the session         | Check out, see any order                                                                                    |
| Buyer         | Everything a guest can; check out; see own orders and addresses    | See other buyers' data; reach the seller area                                                               |
| Seller        | Manage own products, variants and stock; see and update own orders | See or change another seller's products or orders; see a buyer's other orders; change a paid order's prices |
| Administrator | Approve or suspend sellers, manage categories, view any order      | Place orders as a buyer; edit order amounts                                                                 |

Authorisation is checked on the server per record, as required by `.claude/rules/security.md`.

Demo account plan: one buyer, two sellers (so isolation can be shown by switching) and one
administrator, seeded with `example.com` addresses, listed in the README and offered as
"sign in as" choices on the login screen, labelled as demo accounts.

## Demo data plan

- **Fictional business:** "Pasar Contoh (Demo)", a marketplace for Indonesian UMKM products.
- **Sellers:** eight to twelve fictional stores in different cities (for example "Batik Contoh
  Lestari" in Pekalongan, "Kopi Contoh Lereng" in Bandung, "Dapur Contoh Bu Sari" in Makassar).
- **Products:** 150–300 across about ten categories, with generic names rather than real
  brands: kain batik tulis Rp 450.000, kopi arabika sangrai 200 g Rp 85.000, keripik tempe
  Rp 15.000, sambal bawang botol Rp 35.000, tas anyaman pandan Rp 120.000. Include variants,
  a long tail, a few out-of-stock and low-stock items.
- **Orders:** a few hundred over the last 90 days, dated relative to the seed run, across all
  statuses including cancelled, so seller and buyer histories are not empty.
- **Labelling:** a persistent "Demo — simulated data, no real transactions" bar; the payment
  step and confirmation state that payment is simulated.
- **Simulated:** payment (methods shown as "simulated bank transfer", "simulated QRIS",
  "simulated COD" with a button that resolves success or failure), shipping rates (flat or by
  province table, with generic courier names), tracking references, and notification emails
  (recorded in an outbox view, not sent).
- **Reset:** an idempotent, deterministic seed script restores the dataset; on a public demo,
  run it on a schedule and say so in the UI.

## Design direction notes

Buyers are on phones, impatient, comparing; sellers are busy and switching between this and
other work. For the buyer side: product images and price carry the page, type is comfortable,
filters are reachable with a thumb, and nothing sits between the buyer and the next step. For
the seller side: operational density, tables, status visible at a glance, few clicks per order.
Treat them as two areas with different density in one visual system.

What makes this type look generic: promotional banner carousels, badge clutter on tiles
("hot", "sale", flames), a rainbow of category colours, and a seller dashboard made of stat
cards. Avoid all four.

Staying on RYDESON tokens: neutrals, type and spacing unchanged; colour reserved for the one
action that advances the purchase and for order status (always with a text label). Character
comes from restraint, a strict tile grid, tabular prices, and the seller-grouped cart and
order views, which are the signature of a multi-seller product.

## Risks and traps

- **Permission leaks between sellers.** A seller changing an ID in a URL or request and seeing
  another seller's order is the defining failure. Enforce in the data-access layer, and test
  it for every seller endpoint.
- **Overselling.** Two buyers taking the last unit. Use a guarded decrement in one transaction;
  see the worked example in the `database-design` skill.
- **Double-submitted checkout.** A double tap or retry creates two orders. Use an idempotency
  key on the checkout.
- **Stale carts.** Price or stock changed since the item was added; re-validate at checkout.
- **Totals that do not add up.** Item lines, shipping per seller and grand total computed in
  different places. Compute once on the server, store, and display stored values.
- **Status transitions without rules.** Define allowed transitions per role (a seller cannot
  mark an unpaid order shipped).
- **Search that feels broken.** No results for a plural or a common misspelling; decide the
  minimum acceptable behaviour.
- **Scope growth.** Reviews, vouchers, chat and payouts each look small and are not.

## Scope for a first demonstrable version

In scope:

- Catalog, search with filters, product detail with variants.
- Cart grouped by seller; checkout with address, flat shipping, simulated payment.
- Buyer order history and status.
- Seller area: products, stock, orders with status updates.
- Three seeded roles with demo accounts; seller isolation tested.

Explicitly out of scope:

- Real payment gateway, real courier rates or tracking, real email or WhatsApp.
- Reviews, vouchers, wishlists, chat, returns and disputes.
- Seller payouts, platform fees, tax invoices.
- Seller self-registration and approval flow (sellers are seeded).
- Native mobile apps.

## Questions to settle in discovery

1. General marketplace or a niche (crafts, food, one region)? It decides categories, filters
   and product attributes.
2. Do products need variants (size, colour, weight) in the first version?
3. May a cart contain items from several sellers, and is shipping chosen per seller?
4. Is guest checkout allowed, or must buyers register?
5. Which order statuses exist, and who may move an order between them?
6. Is the administrator role part of the first version, or are sellers and categories seeded?
7. How is shipping cost simulated: flat per seller, or a table by province?
8. Interface language: Indonesian only, or bilingual?
