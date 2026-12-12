# Takar POS — API contract

**Revision 2 (multi-branch), slices 1, 2 and 3.** The contract as implemented and tested in
`apps/pos`.
Specification: [03-architecture.md, section 7](../../../docs/products/pos/03-architecture.md) and
[section 8](../../../docs/products/pos/03-architecture.md) for who may call what. Where this file
and the specification differ, the difference is listed under
[Differences](#differences-from-the-architecture-document).

What is **not here yet** is listed under [Later slices](#later-slices): attendance and notes,
promos, the log and outbox readers and the CSV export. Their rows in architecture 7.2 are
unchanged by the slices that are built.

All sample data is fictional demo data of the shop "Kopi Sudut Pagi".

## How the application uses the server

- **Pages read data on the server.** Every page is a Server Component that calls one query
  function from a feature's `queries.ts`. There is no read API for pages; the functions are
  listed under [Page queries](#page-queries).
- **Every mutation, and the one read the checkout repeats, is a JSON endpoint under `/api/v1`.**
- **Two roles:** `owner` and `staff`. A staff account belongs to exactly one branch; the owner
  belongs to none and sees every branch.

## Conventions

| Topic        | Rule                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Format       | JSON only. Property names are camelCase                                                                                                                                                                                                                                                                                                                                                                                                  |
| Money        | Integer whole rupiah in properties ending in `Amount`. Objects that carry money include `currency: "IDR"`. Never a float                                                                                                                                                                                                                                                                                                                 |
| Time         | Instants are ISO 8601 UTC strings. Business dates are `YYYY-MM-DD` in WIB (UTC+7)                                                                                                                                                                                                                                                                                                                                                        |
| Ids          | Lowercase UUID text. Stock-movement ids are integers                                                                                                                                                                                                                                                                                                                                                                                     |
| Request body | Non-GET requests must send `Content-Type: application/json`, also when the body is empty. At most 16 KB, counted while the body is read. Unknown properties are rejected                                                                                                                                                                                                                                                                 |
| Session      | A sealed cookie set by sign-in (`pos_session`; `__Host-pos_session` over HTTPS): `HttpOnly`, `SameSite=Lax`, `Path=/`. Ends after 4 hours of inactivity, and 24 hours after sign-in however active. Sign-out clears the browser's cookie; the seal itself stays valid until it expires, because sessions are stateless and cannot be revoked (ADR 0005). Anyone holding a copy of the cookie value keeps that session until it times out |
| Session body | The cookie carries `{ userId, role }` and **no branch**. The branch, the display name and both active flags are read from the database on every request (ADR 0010)                                                                                                                                                                                                                                                                       |
| CSRF         | Non-GET requests must carry an `Origin` header equal to `APP_ORIGIN`, and `Sec-Fetch-Site`, when present, must be `same-origin`. Browsers send both                                                                                                                                                                                                                                                                                      |
| Language     | Error messages follow the `pos_locale` cookie: `id` (default) or `en`. Codes never change with the language                                                                                                                                                                                                                                                                                                                              |
| Idempotency  | Every endpoint that creates a record takes a client-generated UUID in the body (`id`). The same id again returns the stored record with `200`                                                                                                                                                                                                                                                                                            |
| Cost         | **No staff-reachable response carries a cost, profit or margin field.** This is a property of the shapes, not a runtime filter (see [Cost confidentiality](#cost-confidentiality))                                                                                                                                                                                                                                                       |

### Response headers

Every `/api/v1` response, success or error:

| Header                 | Value                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------- |
| `Cache-Control`        | `no-store`                                                                                  |
| `X-Request-Id`         | UUID of this request; the same id is in the server log                                      |
| `X-Demo-Reset-At`      | Instant of the last data reset. When it changes, the client shows the reset notice once     |
| `X-Demo-Next-Reset-At` | Instant of the next hourly reset                                                            |
| `Retry-After`          | On `429` only: whole seconds to wait. For a cap, the seconds until the next reset           |
| `Set-Cookie`           | On sign-in, sign-out, language change, and when a session older than 5 minutes is refreshed |

### Errors

One shape, everywhere:

```json
{
  "error": {
    "code": "validation_failed",
    "message": "Ada isian yang belum benar. Periksa lagi, lalu kirim ulang.",
    "fields": { "items.0.quantity": "too_big" }
  }
}
```

- `code` is stable. `message` is ready to display, in the request's language.
- `fields` appears only with `validation_failed`. Keys are dotted request paths
  (`items.2.quantity`, `payment.amountReceived`); values are **reason codes**, not sentences.
  Texts for every reason code are in the message catalogue under `validation.<reason>`.

Errors any endpoint may return:

| Status | Code                | When                                                                                                                                            |
| ------ | ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 400    | `malformed_request` | Body is not JSON, or a non-GET request without the JSON content type                                                                            |
| 401    | `unauthenticated`   | No valid session                                                                                                                                |
| 401    | `session_invalid`   | The account behind the session is gone, is inactive, or its branch is inactive. **Never `403`**, so a deactivated session stops at this request |
| 403    | `forbidden`         | The role may never perform this action                                                                                                          |
| 403    | `origin_rejected`   | Origin check failed                                                                                                                             |
| 404    | `not_found`         | Unknown id, an id that is not a UUID, or a record outside the caller's branch scope                                                             |
| 413    | `payload_too_large` | Body over 16 KB. Reading stops at the limit; the response closes the connection                                                                 |
| 422    | `validation_failed` | A schema or field rule failed; `fields` is set                                                                                                  |
| 429    | `rate_limited`      | Per-client limit exceeded; `Retry-After` is set                                                                                                 |
| 500    | `internal_error`    | Unexpected fault. The message carries the request id; detail is only in the log                                                                 |

Checks run in this order, so the first failing one decides the answer: declared body size
(`Content-Length`) → Origin and content type (non-GET) → session → **actor loaded from the
database** → role → rate limit → path ids → body read, where a body without a declared length is
cut off at 16 KB → body schema → branch resolution → the operation.

Operation errors, raised by the services:

| Status | Code                      | When                                                                                                                                              |
| ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| 409    | `insufficient_stock`      | A branch, central or **petty-cash** balance is too low. The message names each product and its quantity, or the branch and its petty-cash balance |
| 409    | `cart_outdated`           | A product, a price, the branch's tax rate or the total has changed                                                                                |
| 409    | `sale_already_void`       | The sale is already void                                                                                                                          |
| 409    | `sale_number_exhausted`   | The branch and date counter passed 99.999 (unreachable in practice)                                                                               |
| 409    | `category_not_empty`      | The category still has products                                                                                                                   |
| 409    | `count_already_open`      | A count for that branch and business date is already waiting for the owner                                                                        |
| 409    | `count_already_settled`   | The count was settled already, possibly in another session                                                                                        |
| 409    | `expense_already_void`    | The expense is already void, possibly in another session                                                                                          |
| 409    | `deposit_already_open`    | A deposit is already submitted or confirmed for that branch and business date                                                                     |
| 409    | `deposit_already_decided` | The deposit was confirmed or rejected already, possibly in another session                                                                        |
| 409    | `expected_cash_changed`   | The FR-50 figure moved between the render and the request; the message states the new figure and the new variance                                 |
| 409    | `branch_inactive`         | The target branch accepts no new record                                                                                                           |
| 409    | `branch_not_empty`        | Delete refused: the message names what blocks it (sales, staff, stock, cash)                                                                      |
| 409    | `branch_protected`        | A seeded branch may not be deactivated or deleted                                                                                                 |
| 409    | `account_protected`       | A seeded account may not be deactivated                                                                                                           |
| 429    | `<area>_cap_reached`      | One of the fourteen per-area caps; `Retry-After` is the seconds until the reset                                                                   |
| 503    | `service_unavailable`     | `GET /api/v1/health` only: the database could not be read                                                                                         |

The cap codes in force are `sales_cap_reached`, `stock_entries_cap_reached`,
`products_cap_reached`, `categories_cap_reached`, `branches_cap_reached`,
`staff_accounts_cap_reached`, `supply_items_cap_reached`, `stock_counts_cap_reached`,
`expenses_cap_reached` and `deposits_cap_reached`. The other four areas exist in the database
and answer with the same shape when their slices land.

**A petty-cash top-up has no cap of its own.** The fourteen areas are fixed by a CHECK on
`visitor_counters.area`, so slice 3 could not add a fifteenth without a schema change; the
`changes` rate limit (30 per client per minute) and the Rp 100.000.000 balance ceiling are what
bound it. Recorded as an open issue rather than worked around.

### Branch scope

Every endpoint that touches a branch-owned record resolves one `BranchScope`, in one place
(`src/lib/scope.ts`):

| Actor | Reads                                                              | Writes                                                                                      |
| ----- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- |
| Staff | Always their own branch. Naming another branch answers **404**     | Always their own branch. A body naming another branch answers **404**; omitting it is fine  |
| Owner | The branch they name, several branches, or every branch by default | The branch they name. **422** `branchId: required` when a write needs one and none is given |

A record that exists at another branch is answered exactly like one that does not exist, so ids
cannot be probed (FR-41). An action the role may never perform answers `403`.

### Cost confidentiality

`hppAmount` and every profit or margin figure exist only on owner-only shapes. The checkout
catalogue carries no cost **for any role**, including the owner, because Kasir has no use for it.
`src/test/cost-tokens.test.ts` walks every staff-reachable endpoint and page query in both
languages and fails if a cost property name, a cost label or a seeded HPP value appears.

## Endpoints

### POST /api/v1/auth/sign-in

Auth: anonymous · Bucket: `signin` (10 per client per minute, 60 shared)
Request: `{ "signInName": string, "password": string }`
200: `{ "role": "owner" | "staff", "displayName": string, "branch": { "id", "code", "name" } | null, "redirectTo": string }`
Errors: 401 `invalid_credentials` · 422 `validation_failed` · 429 `rate_limited`
Notes: `branch` is `null` for the owner. An unknown name and a wrong password are
indistinguishable, and both cost one hash. An inactive account, and a staff account whose branch
is inactive, answer `invalid_credentials`. Sets the session cookie. `redirectTo` is `/dasbor` for
the owner and `/kasir` for staff.

### POST /api/v1/auth/sign-out

Auth: owner, staff · Bucket: none
Request: none (the JSON content type is still required)
204, and the session cookie is cleared.
Errors: 401 · 403 `origin_rejected`

### POST /api/v1/locale

Auth: anonymous · Bucket: `changes`
Request: `{ "locale": "id" | "en" }`
204, with `Set-Cookie: pos_locale=…; Max-Age=31536000; HttpOnly; SameSite=Lax`
Errors: 422 `validation_failed`

### GET /api/v1/health

Auth: anonymous · Bucket: none
200: `{ "status": "ok", "lastReset": { "at": string, "outcome": "running" | "succeeded" | "failed" } | null, "nextResetAt": string }`
Errors: 503 `service_unavailable`

### GET /api/v1/catalog?branchId=

Auth: owner, staff · Scope: both · Bucket: `reads`
200:

```json
{
  "branch": { "id": "…", "code": "DAG", "name": "Cabang Dago" },
  "businessDate": "2026-11-26",
  "currency": "IDR",
  "tax": { "enabled": false, "ratePercent": 11 },
  "categories": [{ "id": "…", "name": "Kopi", "sortOrder": 1 }],
  "products": [
    {
      "id": "…",
      "sku": "RTI-001",
      "name": "Croissant Mentega",
      "categoryId": "…",
      "priceAmount": 18000,
      "trackStock": true,
      "stockOnHand": 12
    }
  ],
  "activePromos": []
}
```

Errors: 401 · 404 `not_found` (another branch, for staff; an unknown branch) ·
409 `branch_inactive` · 422 `branchId: required` (owner without `branchId`)
Notes: active products only; `stockOnHand` is **that branch's** balance and `null` when stock is
not tracked. **No cost field for any role.** `activePromos` is always empty until slice 5.

### POST /api/v1/sales

Auth: owner, staff · Scope: both · Bucket: `sales` (20 per minute) · Cap: `sales` (2.000)
Request:

```json
{
  "id": "<client UUID>",
  "branchId": "<owner only; staff may omit it or send their own>",
  "items": [{ "productId": "…", "quantity": 2, "unitPriceAmount": 18000 }],
  "discount": { "type": "percent", "value": 10 },
  "payment": { "method": "cash", "amountReceived": 50000 },
  "expected": { "taxRatePercent": null, "totalAmount": 32400 }
}
```

201: `{ "sale": Sale }`; a replay of the same `id` answers 200 with the stored sale.
Errors: 401 · 404 (another branch) · 409 `insufficient_stock` · 409 `cart_outdated` ·
409 `branch_inactive` · 409 `sale_number_exhausted` · 422 `validation_failed` ·
429 `rate_limited` · 429 `sales_cap_reached`
Notes: 1 to 50 lines, each product at most once, quantity 1 to 99. `discount` is `null` or one
percentage (1–100) or one rupiah amount (1 to the subtotal). `payment.method` is `cash` with
`amountReceived`, or `qris_sim`. `expected` is what the screen showed: a different tax rate or
total answers `cart_outdated`. The sale is recorded against the branch of the session whatever the
body contains. Every line stores the HPP in force at completion, which is **not** returned.

`Sale`:

```json
{
  "id": "…",
  "saleNumber": "DAG-261126-0047",
  "branch": { "id": "…", "code": "DAG", "name": "Cabang Dago" },
  "businessDate": "2026-11-26",
  "completedAt": "2026-11-26T15:26:20.000Z",
  "status": "completed",
  "completedBy": { "role": "staff", "displayName": "Staf Dago (Demo)" },
  "items": [
    {
      "lineNumber": 1,
      "productId": "…",
      "productName": "Bolu Pisang",
      "productSku": "RTI-004",
      "unitPriceAmount": 14000,
      "quantity": 2,
      "lineTotalAmount": 28000
    }
  ],
  "subtotalAmount": 28000,
  "discount": null,
  "promoDiscountAmount": 0,
  "taxRatePercent": null,
  "taxAmount": 0,
  "totalAmount": 28000,
  "currency": "IDR",
  "payment": { "method": "cash", "amountReceived": 78000, "changeAmount": 50000 },
  "void": null
}
```

`discount`, when present, is `{ "type", "value", "amount" }`. `void`, when present, is
`{ "at", "by": { "role", "displayName" }, "reason" }`. The transaction number is
`CODE-YYMMDD-NNNN`: the branch's code, the WIB business date, and that branch and date's counter,
which the hourly reset raises and never lowers (ADR 0011).

### POST /api/v1/sales/{id}/void

Auth: owner · Scope: record · Bucket: `changes`
Request: `{ "reason": "wrong_item" | "wrong_quantity" | "customer_cancelled" | "test_transaction" }`
200: `{ "sale": Sale }` with `status: "void"`
Errors: 401 · 403 (staff) · 404 `not_found` · 409 `sale_already_void` · 422 `validation_failed`
Notes: irreversible and whole-sale. Each tracked line returns to **that sale's branch** as a new
`void` movement; the original sale and its movements stay. A second request answers 409 and
changes nothing.

### POST /api/v1/branches

Auth: owner · Bucket: `changes` · Cap: `branches` (8 in total, the seeded four included)
Request: `{ "id": "<client UUID>", "code": string, "name": string, "city": string, "taxEnabled": boolean, "taxRatePercent": integer }`
201: `{ "branch": Branch }`; a replay of the same `id` answers 200
Errors: 401 · 403 · 422 `validation_failed` (`code: code_taken`, `name: name_taken`) ·
429 `branches_cap_reached`
Notes: `code` is 2 to 8 letters and digits, stored upper case, unique, and never `CENTRAL`;
it is fixed at creation because it is printed on every transaction number. `name` is 2 to 60
characters, unique ignoring case. `taxRatePercent` is 1 to 25 and is stored even when
`taxEnabled` is false. The new branch starts active and unprotected, with a zero balance for
every tracked product and a petty-cash account at 0.

`Branch`: `{ "id", "code", "name", "city", "isActive", "isProtected", "tax": { "enabled", "ratePercent" } }`

### PATCH /api/v1/branches/{id}

Auth: owner · Scope: record · Bucket: `changes`
Request: any of `{ "name", "city", "isActive", "taxEnabled", "taxRatePercent" }`, at least one
200: `{ "branch": Branch }`
Errors: 401 · 403 · 404 · 409 `branch_protected` · 422 `validation_failed`
Notes: this is where the **per-branch tax** is changed (FR-36); it applies to sales completed
afterwards and moves no stored figure. The code cannot be changed. A seeded branch may be renamed
but not activated or deactivated.

### DELETE /api/v1/branches/{id}

Auth: owner · Scope: record · Bucket: `changes`
204
Errors: 401 · 403 · 404 · 409 `branch_protected` · 409 `branch_not_empty`
Notes: only a branch with no sale, staff account, stock movement, count or cash record can be
deleted. The message names which of those blocks it. Its zero balance rows go with it.

### POST /api/v1/staff

Auth: owner · Scope: body · Bucket: `changes` · Cap: `staff_accounts` (24 in total, the seeded five included)
Request: `{ "id": "<client UUID>", "displayName": string, "signInName": string, "branchId": "…", "password": string }`
201: `{ "account": StaffAccount }`; a replay of the same `id` answers 200
Errors: 401 · 403 · 422 `validation_failed` (`signInName: sign_in_name_taken`,
`branchId: not_found`, `branchId: branch_inactive`) · 429 `staff_accounts_cap_reached`
Notes: `role` is **not** part of any request: this endpoint always writes `role = "staff"`, and the
database allows exactly one owner row. `signInName` is 3 to 120 characters, lower case, no spaces,
unique ignoring case. `password` is 8 to 200 characters and is stored only as a bcrypt hash.

`StaffAccount`: `{ "id", "displayName", "signInName", "role", "branchId", "branchName", "isActive", "isProtected" }` — never a hash.

### PATCH /api/v1/staff/{id}

Auth: owner · Scope: record · Bucket: `changes`
Request: any of `{ "displayName", "branchId", "isActive" }`, at least one
200: `{ "account": StaffAccount }`
Errors: 401 · 403 · 404 · 409 `account_protected` · 422 `validation_failed`
Notes: moving a staff member changes what they create and what they may read **from their next
request**; records they created before keep their original branch. A deactivated account cannot
sign in and its existing session answers `401 session_invalid` at the next request. The owner's own
row is not a staff account and answers 404. No endpoint changes a password or a role.

### POST /api/v1/products

Auth: owner · Bucket: `changes` · Cap: `products` (200)
Request:

```json
{
  "name": "Es Kopi Susu",
  "sku": "KOP-010",
  "categoryId": "…",
  "priceAmount": 18000,
  "hppAmount": 6500,
  "trackStock": true,
  "lowStockThreshold": 6,
  "isActive": true
}
```

201: `{ "product": Product }`
Errors: 401 · 403 · 422 `validation_failed` (`sku: sku_taken`, `categoryId: not_found`,
`lowStockThreshold: required` or `not_applicable`) · 429 `products_cap_reached`
Notes: `sku` is 3 to 20 characters of `A-Z 0-9 -`, uppercased on the way in, unique.
`lowStockThreshold` is required when `trackStock` is true and must be `null` otherwise.
`trackStock` is fixed at creation. A tracked product is created with a zero balance at **every**
branch. `hppAmount` above `priceAmount` is accepted and recorded; the screen warns.

`Product`: `{ "id", "sku", "name", "categoryId", "categoryName", "priceAmount", "hppAmount", "hppSource", "currency", "trackStock", "stockTotal", "lowStockThreshold", "isActive" }`
— **owner-only**, because of `hppAmount`. `stockTotal` is the sum over every branch, `null` when
stock is not tracked. `hppSource` is `manual` in slice 1 and `recipe` from slice 2.

### PATCH /api/v1/products/{id}

Auth: owner · Bucket: `changes`
Request: any of `{ "name", "sku", "categoryId", "priceAmount", "hppAmount", "lowStockThreshold", "isActive" }`
200: `{ "product": Product }`
Errors: 401 · 403 · 404 · 422 `validation_failed` (`trackStock: unknown_field` if sent)
Notes: a price or HPP change applies to the next sale; stored sales, receipts, reports, profit and
margin are unchanged. A deactivated product leaves the checkout catalogue and stays in history.

### POST /api/v1/categories · PATCH /api/v1/categories/{id} · DELETE /api/v1/categories/{id}

Auth: owner · Bucket: `changes` · Cap: `categories` (30, on create)
Request (create and rename): `{ "name": string }` — 2 to 30 characters, unique ignoring case
201 / 200: `{ "category": { "id", "name", "sortOrder" } }` · 204 on delete
Errors: 401 · 403 · 404 · 409 `category_not_empty` · 422 `validation_failed` (`name: name_taken`) ·
429 `categories_cap_reached`

### POST /api/v1/product-stock-movements

Auth: owner · Scope: body · Bucket: `changes` · Cap: `stock_entries` (2.000)
Request, a stock-in:

```json
{ "id": "<client UUID>", "branchId": "…", "productId": "…", "type": "stock_in", "quantity": 12 }
```

Request, an adjustment:

```json
{
  "id": "<client UUID>",
  "branchId": "…",
  "productId": "…",
  "type": "adjustment",
  "direction": "decrease",
  "quantity": 2,
  "reason": "damaged"
}
```

201: `{ "movement": StockMovement, "quantityOnHand": integer }`; a replay of the same `id`
answers 200 with the same movement and the balance as it was right after it.
Errors: 401 · 403 · 404 (unknown branch) · 409 `branch_inactive` · 409 `insufficient_stock`
(an adjustment that would go below 0, with the current balance in the message) ·
422 `validation_failed` (`productId: not_found` or `not_tracked`, `quantity: stock_above_maximum`) ·
429 `stock_entries_cap_reached`
Notes: `quantity` is 1 to 9.999 and the resulting balance at most 99.999. `reason` is one of
`stock_count`, `damaged`, `lost`, `other` and is required for an adjustment only.
Renamed from `POST /api/v1/stock-movements` in revision 2, now that a second ledger exists.

`StockMovement`: `{ "id": integer, "branchId", "productId", "type", "quantityDelta", "reason", "saleId", "saleNumber", "user": { "role", "displayName" }, "createdAt", "balanceAfter" }`

### PUT /api/v1/products/{id}/recipe

Auth: owner · Bucket: `changes`
Request:

```json
{
  "hppSource": "recipe",
  "components": [{ "supplyItemId": "…", "quantityPerUnit": 18 }]
}
```

200: `{ "recipe": { "productId", "hppSource", "components": RecipeComponent[] }, "derivedHppAmount": integer, "hppAmount": integer }`
Errors: 401 · 403 · 404 (unknown product) ·
422 `validation_failed` (`components: required` when `hppSource` is `recipe` and the list is
empty; `components.<i>.supplyItemId: not_found` · `duplicate` · `item_inactive`)
Notes: `PUT`, not `PATCH` — the components are replaced as a set, so a removed row is removed by
sending the set without it. At most 30 components, each quantity 1 to 9.999.
`hppSource: "recipe"` writes `products.hpp_amount = derivedHppAmount` at once and it applies to
the next sale; `manual` keeps the components and leaves the entered cost alone.
**A recipe consumes no ingredient stock, ever** (FR-44): ingredient stock moves only through a
distribution or a confirmed count.

`RecipeComponent`: `{ "supplyItemId", "name", "unit", "quantityPerUnit", "costPerUnitAmount", "lineCostAmount" }`

### POST /api/v1/supply-items

Auth: owner · Bucket: `changes` · Cap: `supply_items` (100, a total including the seeded items)
Request:

```json
{
  "id": "<client UUID>",
  "name": "Biji Kopi Arabika",
  "unit": "gram",
  "costPerUnitAmount": 180,
  "lowStockThreshold": 120,
  "isActive": true
}
```

201: `{ "item": SupplyItem }`; a replay of the same `id` answers 200 with the stored item.
Errors: 401 · 403 · 422 `validation_failed` (`name: name_taken` · `invalid_characters`) ·
429 `supply_items_cap_reached`
Notes: `unit` is one of `gram`, `millilitre`, `piece`, `pack`. Creating an item also creates its
balance row at the central store and at every branch, at 0, in the same transaction.
Items are business-wide: there is no branch to name.

### PATCH /api/v1/supply-items/{id}

Auth: owner · Bucket: `changes`
Request: any of `{ "name", "unit", "costPerUnitAmount", "lowStockThreshold", "isActive" }`
200: `{ "item": SupplyItem, "rewrittenProductCount": integer }`
Errors: 401 · 403 · 404 · 422 `validation_failed` (`name: name_taken`)
Notes: **a change of `costPerUnitAmount` rewrites the HPP of every product whose
`hppSource = "recipe"` and whose recipe holds this item**, in the same transaction;
`rewrittenProductCount` says how many, and the screen states it. Stored sale lines never move:
each carries its own cost snapshot (FR-42).

`SupplyItem`: `{ "id", "name", "unit", "costPerUnitAmount", "currency": "IDR", "lowStockThreshold", "isActive", "recipeCount" }`

### POST /api/v1/supply-stock-movements

Auth: owner · Scope: body · Bucket: `changes` · Cap: `stock_entries` (2.000)
Request, a stock-in at the central store:

```json
{
  "id": "<client UUID>",
  "location": { "kind": "central" },
  "supplyItemId": "…",
  "type": "stock_in",
  "quantity": 900
}
```

Request, an adjustment at one branch:

```json
{
  "id": "<client UUID>",
  "location": { "kind": "branch", "branchId": "…" },
  "supplyItemId": "…",
  "type": "adjustment",
  "direction": "decrease",
  "quantity": 120,
  "reason": "other"
}
```

201: `{ "movement": SupplyMovement, "quantityOnHand": integer }`; a replay of the same `id`
answers 200 with the same movement and the balance as it was right after it.
Errors: 401 · 403 · 404 (unknown branch) · 409 `branch_inactive` · 409 `insufficient_stock`
(an adjustment that would go below 0, with the current balance in the message) ·
422 `validation_failed` (`supplyItemId: not_found`, `quantity: supply_above_maximum`) ·
429 `stock_entries_cap_reached`
Notes: the location is a `location` object and not a `branchId`, because the central store is a
`stock_location` and not a branch (ADR 0008). `quantity` is 1 to 9.999 and the resulting balance
at most 99.999. `reason` is one of `stock_count`, `damaged`, `lost`, `other`, required for an
adjustment only.

`SupplyMovement`: `{ "id": integer, "stockLocation", "supplyItemId", "type", "quantityDelta", "reason", "distributionId", "user": { "role", "displayName" }, "createdAt", "balanceAfter" }`
`type` is one of `stock_in`, `adjustment`, `distribution_out`, `distribution_in`.

### POST /api/v1/distributions

Auth: owner · Scope: body · Bucket: `changes` · Cap: `stock_entries` (one per line)
Request:

```json
{
  "id": "<client UUID>",
  "branchId": "…",
  "direction": "to_branch",
  "lines": [{ "supplyItemId": "…", "quantity": 180 }]
}
```

201: `{ "distribution": Distribution }`; a replay of the same `id` answers 200 with the stored
record and moves nothing a second time.
Errors: 401 · 403 · 404 (unknown branch) · 409 `branch_inactive` ·
409 `insufficient_stock` (**the whole distribution is refused and nothing moves**; the message
names every item that was short and its balance) ·
422 `validation_failed` (`lines.<i>.supplyItemId: not_found` · `duplicate` · `item_inactive`) ·
429 `stock_entries_cap_reached`
Notes: `direction` is `to_branch` (central → branch) or `to_central` (branch → central). 1 to 50
lines, each quantity 1 to 9.999. Per line the server writes one negative movement at the source
and one positive movement at the destination, both carrying `distribution_id`, so the two ledgers
always sum to the same total. A distribution cannot be edited; a mistake is corrected with a
reverse distribution.

`Distribution`: `{ "id", "reference", "direction", "branchId", "branchName", "branchCode", "createdBy": { "role", "displayName" }, "createdAt", "lines": [{ "supplyItemId", "name", "unit", "quantity" }], "itemCount" }`
`reference` is the first eight characters of the id, uppercased: the one string both ledgers show.

### POST /api/v1/stock-counts

Auth: **staff only** · Scope: session · Bucket: `changes` · Cap: `stock_counts` (200)
Request:

```json
{
  "id": "<client UUID>",
  "branchId": "…",
  "lines": [{ "productId": "…", "countedQuantity": 24 }]
}
```

201: `{ "count": StockCount, "variances": StockCountLine[] }`; a replay of the same `id` answers
200 with the stored count.
Errors: 401 · **403 for an owner session** · 404 (a `branchId` other than the session's) ·
409 `branch_inactive` · 409 `count_already_open` ·
422 `validation_failed` (`lines.<i>.productId: not_found` · `duplicate`;
`lines.<i>.countedQuantity: variance_too_large`) · 429 `stock_counts_cap_reached`
Notes: the owner settles a count and never submits one (architecture 8.5), so this is the one
endpoint a staff session may call and the owner may not. `branchId` is optional and must equal
the session's branch; the business date is the server's. **The submission changes no balance**:
each line stores the counted quantity beside the quantity on record, and a line whose two
figures differ becomes a variance. 1 to 200 lines, each count 0 to 9.999; a subset of the
branch's tracked products is accepted, and the screen asks for all of them.
`variance_too_large` refuses a difference beyond ±9.999, which no single adjustment could carry.

### POST /api/v1/stock-counts/{id}/decide

Auth: owner · Scope: record · Bucket: `changes` · Cap: `stock_entries` (one per confirmed variance)
Request: `{ "decisions": [{ "productId": "…", "decision": "confirm" }] }`
200: `{ "count": StockCount, "movements": StockMovement[] }`
Errors: 401 · 403 · 404 (unknown count, or one of another branch) ·
409 `count_already_settled` · 409 `insufficient_stock` (the branch balance moved under the count
and a confirmed difference can no longer be applied; nothing is settled) ·
422 `validation_failed` (`decisions: incomplete` · `duplicate` · `not_found` ·
`stock_above_maximum`) · 429 `stock_entries_cap_reached`
Notes: the decisions must name **exactly** the lines with a non-zero variance. A confirmed
variance writes one adjustment movement with `reason: "stock_count"` carrying the count's id, so
the movement records both the staff count and the owner's confirmation; a rejected one changes
nothing and stays visible to the branch; a line counted as expected is confirmed with no
movement. The whole decision is one transaction, and the transition is guarded, so a second
decision answers `409` rather than adjusting the same stock twice.

`StockCount`: `{ "id", "branchId", "branchName", "branchCode", "businessDate", "status", "submittedBy": { "role", "displayName" }, "submittedAt", "settledBy": … | null, "settledAt": … | null, "lines": StockCountLine[], "varianceCount", "confirmedCount", "rejectedCount" }`
`StockCountLine`: `{ "productId", "sku", "name", "countedQuantity", "recordedQuantity", "variance", "decision" }` — **no cost field**: the branch reads this shape.
`status` is `pending` or `settled`; `decision` is `pending`, `confirmed` or `rejected`.

### POST /api/v1/expenses

Auth: staff (own branch) and owner (any branch) · Scope: both · Bucket: `changes` · Cap: `expenses` (500)
Request:

```json
{
  "id": "<client UUID>",
  "branchId": "…",
  "category": "packaging",
  "amount": 25000,
  "source": "till",
  "note": "Gelas plastik"
}
```

201: `{ "expense": Expense }`; a replay of the same `id` answers 200 with the stored expense.
Errors: 401 · 404 (a `branchId` other than the session's, for staff) · 409 `branch_inactive` ·
409 `insufficient_stock` (`source: "petty_cash"` and the balance is too low; the message states
the branch's balance) · 422 `validation_failed` (`branchId: required` for the owner;
`amount: too_small` · `too_big`; `category: invalid_value`; `note: too_big` ·
`invalid_characters`) · 429 `expenses_cap_reached`
Notes: `category` is one of `ingredients`, `packaging`, `transport`, `utilities`, `repairs`,
`staff_meal`, `other`. `amount` is Rp 1 to Rp 50.000.000. `source` is `till` or `petty_cash`;
`petty_cash` moves that branch's balance in the same transaction under the guarded update, and
a balance that would go below 0 refuses the whole request and records **nothing**. `note` is 0
to 200 characters. The business date is the server's WIB date and is never in the request.

`Expense`: `{ "id", "branchId", "branchName", "branchCode", "businessDate", "category", "amount", "currency", "source", "note", "status", "recordedBy": { "role", "displayName" }, "recordedAt", "voidedBy": … | null, "voidedAt": … | null, "voidReason": … | null }`
`status` is `recorded` or `void`.

### PATCH /api/v1/expenses/{id}

Auth: owner · Scope: record · Bucket: `changes`
Request: any of `{ "category", "amount", "source", "note" }`, at least one
200: `{ "expense": Expense }`
Errors: 401 · 403 · 404 (unknown expense) · 409 `expense_already_void` ·
409 `insufficient_stock` (a change from `till` to `petty_cash` the balance cannot cover) ·
422 `validation_failed` (`amount: petty_cash_locked` · `source: petty_cash_locked`)
Notes: the branch and the business date are **not** editable — a trigger refuses a change of
`branch_id` (FR-39) and a wrong date is corrected by voiding and recording again.

**The amount and the source of an expense already paid from petty cash are locked**
(`petty_cash_locked`). `petty_cash_entries` is append-only and holds at most one `expense` row
per expense, so the money it took out cannot be amended without inventing a second kind of
ledger row; the correction is a void — which appends the reversal — and a new expense. A
`till` expense may be edited freely, including a move **to** `petty_cash`, which charges the
balance now under the same guard.

### POST /api/v1/expenses/{id}/void

Auth: owner · Scope: record · Bucket: `changes`
Request: `{ "reason": string }` — 3 to 200 characters
200: `{ "expense": Expense }`
Errors: 401 · 403 · 404 · 409 `expense_already_void` · 422 `validation_failed`
Notes: `recorded → void` only, guarded, so a second void answers `409` rather than paying the
money back twice. A voided petty-cash expense appends its `expense_void` reversal in the same
transaction and the branch's balance returns to what it was. A voided expense no longer counts
towards the expected cash of its branch and date (FR-50), which is why the deposit decision
recomputes that figure.

### POST /api/v1/petty-cash-entries

Auth: owner · Scope: body · Bucket: `changes` · Cap: none (see the note under the error table)
Request: `{ "id": "<client UUID>", "branchId": "…", "amount": 500000, "note": "" }`
201: `{ "entry": PettyCashEntry, "balanceAmount": integer }`; a replay of the same `id` answers
200 with the stored entry.
Errors: 401 · 403 · 404 (unknown branch) · 409 `branch_inactive` ·
422 `validation_failed` (`branchId: required`; `amount: too_small` · `too_big` ·
`petty_cash_above_maximum`)
Notes: a top-up is the only way money goes **into** petty cash, and an expense with
`source: "petty_cash"` is the only way it comes out — there is no endpoint that takes money out
directly, which is what makes the ledger readable. One branch may hold at most
Rp 100.000.000 (`petty_cash_above_maximum`). `amount` is Rp 1 to Rp 50.000.000.

`PettyCashEntry`: `{ "id", "branchId", "branchName", "kind", "amountDelta", "currency", "expenseId": … | null, "note", "recordedBy": { "role", "displayName" }, "createdAt", "balanceAfter" }`
`kind` is `top_up`, `expense` or `expense_void`; `amountDelta` is signed; `id` is an integer.

### POST /api/v1/deposits

Auth: **staff only** · Scope: session · Bucket: `changes` · Cap: `deposits` (200)
Request:

```json
{
  "id": "<client UUID>",
  "amount": 1160000,
  "note": "",
  "surplusReason": "…",
  "expectedCashAmount": 1165000
}
```

201: `{ "deposit": Deposit }`; a replay of the same `id` answers 200 with the stored deposit.
Errors: 401 · **403 for an owner session** · 404 (a `branchId` other than the session's) ·
409 `branch_inactive` · 409 `deposit_already_open` · 409 `expected_cash_changed` ·
422 `validation_failed` (`amount: too_big`; `surplusReason: required` · `too_small`) ·
429 `deposits_cap_reached`
Notes: the owner confirms a deposit and never submits one (architecture 8.5), so this is the
second endpoint a staff session may call and the owner may not. The branch and the business
date come from the session and the server clock and are not in the request (flow 2 4c);
`branchId` may be sent and must then equal the session's branch.

`amount` is Rp 0 to Rp 100.000.000. `expectedCashAmount` is the FR-50 figure the screen showed:
**cash sales of that branch and date minus its non-void expenses paid from the till.** The
server recomputes it inside the transaction and answers `409 expected_cash_changed` with the
new figure when it has moved, so the stored snapshot — which the database ties to
`varianceAmount` with a CHECK — is always a figure that was true at the moment of submission.

`surplusReason` (3 to 200 characters) is **required** when the amount is more than
Rp 1.000.000 above the day's cash sales, or is 0 on a day that took cash (flow 2 4b). Rp 0 on a
day with no cash sales needs no reason.

One live deposit per branch and business date: a second one answers `409 deposit_already_open`.
A **rejected** deposit does not occupy the date, so the branch may send a corrected one.

`Deposit`: `{ "id", "branchId", "branchName", "branchCode", "businessDate", "amount", "currency", "note", "status", "expectedCashAmount", "varianceAmount", "surplusReason": … | null, "rejectReason": … | null, "submittedBy": { "role", "displayName" }, "submittedAt", "decidedBy": … | null, "decidedAt": … | null }`
`status` is `submitted`, `confirmed` or `rejected`; `expectedCashAmount` and `varianceAmount`
are signed, and `varianceAmount = amount − expectedCashAmount`.

### POST /api/v1/deposits/{id}/decide

Auth: owner · Scope: record · Bucket: `changes`
Request: `{ "decision": "confirm" | "reject", "rejectReason": "short", "expectedCashAmount": 1165000 }`
200: `{ "deposit": Deposit }`
Errors: 401 · 403 · 404 (unknown deposit, or one of another branch) ·
409 `deposit_already_decided` · 409 `expected_cash_changed` ·
422 `validation_failed` (`rejectReason` is required for `reject` and refused for `confirm`)
Notes: two guards, in this order.

1. **The recompute guard.** `expectedCashAmount` is the figure `/setoran-kas/{id}` rendered.
   The server computes the FR-50 arithmetic again inside the transaction and answers
   `409 expected_cash_changed` when a voided sale or a late expense has moved it; the message
   carries the new figure and the new variance, nothing is decided, and the page recomputes in
   place so the owner confirms a figure that is still true (flow 3 3c).
2. **The transition guard.** `UPDATE deposits SET … WHERE id = ? AND status = 'submitted'`;
   zero rows means another session decided it already (`409 deposit_already_decided`).

`rejectReason` is one of `short`, `surplus`, `wrong_date`, `duplicate`, `other`.

The stored `expectedCashAmount` and `varianceAmount` are **not** rewritten by the decision:
they record what was true when the branch handed the money over, and the decision screen shows
today's recomputed figure beside them.

Both deposit endpoints append one `message_outbox` row inside their transaction —
`deposit_submitted` to the owner and `deposit_decided` to the branch's staff — with the message
text rendered from the catalogue in the actor's language. `status` is the literal `not_sent`
and its CHECK admits no other value; nothing in the API can read or send one (ADR 0009).

### POST /api/v1/attendance

Auth: **staff only** · Scope: session · Bucket: `changes` · Cap: `attendance` (500)
Request:

```json
{
  "id": "<client UUID>",
  "branchId": "…",
  "kind": "clock_in",
  "photoMarker": "foto_simulasi"
}
```

201: `{ "record": AttendanceRecord }`; a replay of the same `id` answers 200 with the stored
record.
Errors: 401 · **403 for an owner session** · 404 (a `branchId` other than the session's) ·
409 `branch_inactive` · 409 `attendance_already_recorded` · 409 `clock_in_required` ·
422 `validation_failed` · 429 `attendance_cap_reached`

Notes. **There is no image property in this request, and an unknown key is refused, not
ignored** (NFR-15, FR-54). The body is a strict object of exactly the four properties above;
`image`, `photo`, `photoData`, `frame`, a data URL or a multipart body each answer
`422 validation_failed` and store nothing, and a body over 16 KB answers `413` before it is
parsed. `photoMarker` is one of two literals and carries no data. No table in the schema has a
column of any type that could hold an image, and no code path reads a camera frame: the
preview is assigned to `<video srcObject>` and never drawn into a canvas (ADR 0009,
architecture 10.4 item 2).

`kind` is `clock_in` or `clock_out`; `photoMarker` is `foto_simulasi` (the browser-only
preview ran) or `tanpa_foto` (the camera was unavailable or the permission was refused —
**the record still exists**, FR-53).

**A shift is the WIB business date** the rest of the application uses (`domain/people`,
architecture section 1): the PRD excludes a shift entity, so "once each per shift" is "once
each per business date". One `clock_in` and one `clock_out` per staff account per business
date; a second of either answers `409 attendance_already_recorded` **with the time of the
first one in the message**, and a `clock_out` with no `clock_in` answers
`409 clock_in_required`. `UNIQUE (staff_user_id, business_date, kind)` is the backstop.

The staff account, the branch, the business date and the instant all come from the session and
the server clock; `staffUserId`, `businessDate` and `recordedAt` are not request properties and
sending one answers 422 (flow 7 3b). `branchId` may be sent and must then equal the session's.

**The record cannot be edited or deleted by any role.** There is no `PATCH` and no `DELETE`
here or anywhere; `attendance_records_no_update` aborts every update and
`attendance_records_no_delete` every delete outside the hourly reset.

`AttendanceRecord`: `{ "id", "branchId", "branchName", "branchCode", "staffUserId", "staffDisplayName", "businessDate", "kind", "recordedAt", "photoMarker" }`

### POST /api/v1/staff-notes

Auth: **staff only** · Scope: session · Bucket: `changes` · Cap: `notes` (200)
Request: `{ "id": "<client UUID>", "branchId": "…", "body": string }`
201: `{ "note": StaffNote }`; a replay of the same `id` answers 200 with the stored note.
Errors: 401 · **403 for an owner session** · 404 (a `branchId` other than the session's) ·
409 `branch_inactive` · 422 `validation_failed` (`body: too_small` · `too_big` ·
`invalid_characters`) · 429 `notes_cap_reached`
Notes: `body` is 10 to 500 characters and accepts only letters, digits, spaces and
`. , - ( ) / & ' %` (FR-23). Runs of whitespace are collapsed **before** the length is
measured, so the form's counter, the schema and the column's CHECK measure the same string.
The author and the branch come from the session. The owner writes no notes (architecture 8.5).

`StaffNote`: `{ "id", "branchId", "branchName", "branchCode", "body", "author": { "role", "displayName" }, "createdAt", "businessDate", "readBy": … | null, "readAt": … | null }`

**No slice 4 endpoint appends a `message_outbox` row, and none should.** Architecture 10.4's
event table gives `no_clock_in` to **the seed only**: nothing in a request can notice that a
shift did not start, and the PRD asks for no job that would. The seed writes exactly one such
row — for the one seeded date with no clock-in — with `status = 'not_sent'`, as its CHECK
insists. Attendance and notes themselves name no outbox event at all.
`businessDate` is the WIB date of `createdAt`, derived at read time: `staff_notes` stores the
instant only.

### POST /api/v1/staff-notes/{id}/read

Auth: owner · Scope: record · Bucket: `changes`
Request: none — but still `Content-Type: application/json` and the `Origin` header, as every
mutation does (see Conventions); a `POST` without them answers `400 malformed_request`
200: `{ "note": StaffNote }`
Errors: 401 · 403 · 404 (unknown note) · 409 `note_already_read`
Notes: a **guarded transition**, not an idempotent write.
`UPDATE staff_notes SET read_by_id = ?, read_at = ? WHERE id = ? AND read_at IS NULL`; zero
rows means another session marked it read already and the second attempt answers `409` with
nothing changed, so the record of who read it first and when cannot be overwritten (FR-52).
**Nothing unmarks a note**, and no endpoint edits or deletes one. Staff hold no permission for
this route at all, so a staff session answers 403 rather than 404 — the note is their own
branch's and its existence is not a secret from them; the action is.

### What the real reading of decision (a) would change

PRD FR-54 and NFR-15 also describe the **real** reading, in which the photograph is personal
data: stored server-side, visible only to the owner, deleted automatically 30 days after
capture while the attendance record itself remains. **None of that is built**, and this is what
it would change:

- A request property and a transport. `POST /api/v1/attendance` would take an image — as a
  separate `PUT /api/v1/attendance/{id}/photo` with a binary body rather than base64 in JSON,
  because the 16 KB body limit and the JSON-only content-type check exist precisely to make the
  current endpoint incapable of carrying one. Size, type and dimensions would be validated,
  the stored filename generated, and the file written outside the web root (security rules).
- Two columns and a job. `attendance_records` would gain a storage key and a `photo_delete_at`
  instant; a scheduled job would delete the files and clear the key 30 days after capture,
  leaving the record. The demo has exactly one scheduled job today (the hourly reset) and no
  queue, so this is a second one, with its own run history.
- An authenticated read route. `GET /api/v1/attendance/{id}/photo`, owner-only, no caching,
  and absent from every export (NFR-15). The owner's monitor would render it instead of the
  placeholder.
- A different deployment. A writable volume for images with its own quota, a body limit at the
  proxy for that one path, and a backup and retention statement. `docs/deployment` would stop
  being "no egress, no writable path but the database".
- A different privacy position. BR-6 ("no real person's photograph, phone number or name is
  stored by the public demo") would no longer hold, so the real reading cannot be the public
  demo — it is a separate brief, as PRD owner decision 1 says.

Until then the marker is the whole of it, and the contract above is what makes "zero bytes of
camera image data reach the server" checkable rather than promised.

### PATCH /api/v1/settings

Auth: owner · Bucket: `changes`
Request: any of `{ "businessName": string, "lowStockDefault": integer }`, at least one
200: `{ "settings": { "businessName", "city", "timezone", "currency", "lowStockDefault" } }`
Errors: 401 · 403 · 422 `validation_failed`
Notes: **the tax setting is not here.** It belongs to the branch:
`PATCH /api/v1/branches/{id}` (FR-36, ADR 0008). `lowStockDefault` only prefills the product form.

### GET /api/v1/reports/transactions.csv

Auth: owner · Scope: body (the branch selection is in the query) · Bucket: `reads`
Request: `?from=YYYY-MM-DD&to=YYYY-MM-DD&branchIds=<uuid>&branchIds=<uuid>`, all optional.
Both dates default to today; `branchIds` may be repeated or comma-separated, and none means
every branch. Validated by a `strictObject`, so an **undeclared** parameter is refused rather
than ignored: `?status=void` answers `422 unknown_field` instead of quietly exporting everything.
200: `text/csv; charset=utf-8` with
`Content-Disposition: attachment; filename="transaksi-takar-pos-<from>-<to>.csv"`,
`X-Content-Type-Options: nosniff` and `Cache-Control: no-store`
Errors: 401 · 403 (any staff session, whatever branch it names) · 422 `validation_failed` with
`from`/`to`/`branchIds` and one of `range_invalid_date`, `range_end_before_start`,
`range_outside_history`, `range_too_long`, `invalid_format`, `unknown_field`
Notes: **the only endpoint that does not answer JSON**, and the only one whose body carries a
cost figure, which is why `reports.view` gates it — architecture 8.5 puts the CSV export in the
same row as the report it is a file of, so it needs no permission of its own.

The file: a UTF-8 **byte-order mark**, a header row in the language of the `pos_locale` cookie,
then one row per transaction in the range, ordered by business date and then by the instant of
sale. Fourteen columns, in FR-60's order: branch (name and code), number, business date, time
in WIB, account, status, subtotal, discount, promo discount, tax, total, payment method, cost
of goods, gross profit. Amounts are whole numbers with no thousands separator; gross profit may
be negative. Rows end with CRLF.

Two properties the format itself does not give, both tested on the served bytes
(`src/features/reports/export.test.ts`):

- **Injection-safe.** A text field beginning `=`, `+`, `-`, `@`, a tab or a carriage return is
  prefixed with an apostrophe, so a branch a visitor renamed to `=HYPERLINK("…","klik")` is
  inert when the file is opened. Quoting alone does not do this: a spreadsheet strips the quotes
  before it decides. The guard applies to text cells only — a negative gross profit has to stay
  a number a spreadsheet can sum, and the numeric cells are built from integers here and so
  cannot carry a formula.
- **Readable in Excel.** Without the byte-order mark, Excel on Windows reads the file in the
  system code page and "Cabang Antapani" arrives as mojibake. Note that `Response.text()` and a
  default `TextDecoder` both _strip_ a leading U+FEFF, so a test that reads the file either of
  those ways cannot see the mark; the bytes carry it.

Voided transactions are included, with the status named, and with their own stored figures.
Summing the rows whose status is "Selesai" / "Completed" reproduces the Laporan totals for the
same range and branches; summing every row does not. `/kelola-data` says so on the screen.

## Page queries

Pages are Server Components. Each calls `requirePageSession(permission)` — which loads the actor
from the database, so a moved or deactivated account is caught at this request — and then exactly
one query function. A page outside the role's permissions is a redirect to `/tidak-diizinkan`; a
record outside the branch scope renders the not-found page with HTTP 404.

| Path                                   | Permission                 | Query                                                             | Branch scope                  |
| -------------------------------------- | -------------------------- | ----------------------------------------------------------------- | ----------------------------- |
| `/`                                    | public                     | Redirect: none → `/masuk`; staff → `/kasir`; owner → `/dasbor`    | —                             |
| `/masuk`                               | public                     | `auth.listDemoAccounts()`                                         | —                             |
| `/tidak-diizinkan`                     | `session.signOut`          | None                                                              | —                             |
| `/tidak-ditemukan`                     | `session.signOut`          | None                                                              | —                             |
| `/kasir`                               | `checkout.use`             | `checkout.getCatalog(branchId, clock)`                            | session, or `?cabang=`        |
| `/riwayat`                             | `sales.list`               | `sales.listSales(params, scope, clock)`                           | session                       |
| `/riwayat/[id]`                        | `sales.view`               | `sales.getSale(id, scope)`                                        | record                        |
| `/transaksi`                           | `sales.list`               | `sales.listSales(params, scope, clock)`                           | `?cabang=`, else all          |
| `/transaksi/[id]`                      | `sales.view`               | `sales.getSale(id, scope)`                                        | record                        |
| `/dasbor`                              | `dashboard.view`           | `reports.getDashboard(scope, clock)`                              | all                           |
| `/laporan`                             | `reports.view`             | `reports.getReport(params, scope, clock)`                         | all, or named branches        |
| `/produk`, `/produk/baru`              | `catalog.manage`           | `catalog.listProductsAndCategories()`                             | —                             |
| `/produk/[id]`                         | `catalog.manage`           | `catalog.getProduct(id)`                                          | —                             |
| `/produk/[id]/resep`                   | `catalog.manage`           | `catalog.getRecipe(id)`                                           | —                             |
| `/bahan`, `/bahan/baru`                | `catalog.manage`           | `catalog.listSupplyItemsWithLimits()` + central balances          | —                             |
| `/bahan/[id]`                          | `catalog.manage`           | `catalog.getSupplyItem(id)` + its balances                        | —                             |
| `/stok-harian`                         | `stock.count`              | `stock.getDailyCountSheet(branchId, clock)` + branch supplies     | session                       |
| `/monitor-stok`                        | `stock.manage`             | `stock.getMonitor(scope)` + `stock.listPendingCountSummaries`     | `?cabang=`, else all          |
| `/monitor-stok/bahan`                  | `stock.manage`             | `supply.getSupplyMonitor(scope, …)`                               | `?cabang=`, `pusat`, else all |
| `/monitor-stok/pusat/[supplyItemId]`   | `stock.manage`             | `supply.getSupplyCard(scope, location, itemId, page, …)`          | `?lokasi=`, else central      |
| `/monitor-stok/hitungan/[id]`          | `stock.manage`             | `stock.getStockCount(scope, id)`                                  | record                        |
| `/distribusi/baru`                     | `stock.manage`             | `supply.getDistributionSheet()`                                   | — (the branch is a field)     |
| `/distribusi/[id]`                     | `stock.manage`             | `supply.getDistribution(scope, id)`                               | record                        |
| `/monitor-stok/[branchId]/[productId]` | `stock.manage`             | `stock.getProductCard(scope, branchId, productId, page)`          | the branch named in the path  |
| `/pengeluaran`                         | `cash.branchExpenses`      | `cash.getBranchExpenseSheet(branchId, scope, clock)`              | session                       |
| `/setor-kas`                           | `cash.submitDeposit`       | `cash.getDepositSheet(branchId, scope, clock)`                    | session                       |
| `/petty-cash`                          | `cash.managePettyCash`     | `cash.getPettyCash(scope, page, clock)`                           | `?cabang=`, else all          |
| `/kelola-pengeluaran`                  | `cash.manageExpenses`      | `cash.listExpenses(params, scope, clock)`                         | `?cabang=`, else all          |
| `/setoran-kas`                         | `cash.decideDeposit`       | `cash.listDeposits(params, scope, clock)`                         | `?cabang=`, else all          |
| `/setoran-kas/[id]`                    | `cash.decideDeposit`       | `cash.getDepositDecision(scope, id)`                              | record                        |
| `/absensi`                             | `people.recordAttendance`  | `people.getAttendanceToday(branchId, userId, name, scope, clock)` | session                       |
| `/catatan-karyawan`                    | `people.manageNotes`       | `people.listNotes(params, scope, clock)`                          | `?cabang=`, else all          |
| `/absensi-karyawan`                    | `people.monitorAttendance` | `people.listAttendance(params, scope, clock)`                     | `?cabang=`, else all          |
| `/kelola-cabang`                       | `branches.manage`          | `branches.list()`                                                 | all                           |
| `/kelola-cabang/baru`                  | `branches.manage`          | `branches.list()`                                                 | all                           |
| `/kelola-cabang/[id]`                  | `branches.manage`          | `branches.list()`, the record from it                             | record                        |
| `/kelola-staff`, `/kelola-staff/baru`  | `staff.manage`             | `staff.listStaffAccounts()`                                       | all                           |
| `/kelola-staff/[id]`                   | `staff.manage`             | `staff.listStaffAccounts()`, the record from it                   | record                        |
| `/pengaturan`                          | `settings.manage`          | `settings.getSettings()`                                          | —                             |
| `/pengaturan/pesan`                    | `outbox.read`              | `outbox.listOutbox(params, scope, clock, locale)`                 | `?cabang=`, else all          |
| `/kelola-data`                         | `reports.view`             | `branches.listSelectable(actor)` — the file is the endpoint's     | —                             |
| `/log-aktivitas`                       | `activity.read`            | `activity.listActivity(params, scope, clock)`                     | `?cabang=`, else all          |

URL parameters are validated with Zod; an invalid one renders the page's error state with a
message, never a 500. `/riwayat` and `/transaksi` accept `from`, `to`, `status`, `number`,
`page`, and `/transaksi` also `cabang`; `/laporan` accepts `from`, `to` and `branchIds`;
`/monitor-stok` and `/monitor-stok/bahan` accept `cabang` and `page`, where `cabang=pusat` is the
central store; `/monitor-stok/pusat/[supplyItemId]` accepts `lokasi` (a branch id, else the
central store) and `page`; `/produk` accepts `tampilan=kategori`; `/kelola-pengeluaran` accepts
`cabang`, `from`, `to`, `kategori`, `sumber` and `page`; `/setoran-kas` accepts `cabang`,
`status` and `page`; `/petty-cash` accepts `cabang` and `page`; `/catatan-karyawan` accepts
`cabang`, `from`, `to`, `status` (`unread` or `read`) and `page`; `/absensi-karyawan` accepts
`cabang`, `from`, `to`, `staf` (a staff account id) and `page`; `/log-aktivitas` accepts
`cabang`, `from`, `to`, `action`, `akun` (an account id) and `page`; `/pengaturan/pesan` accepts
`cabang`, `from`, `to`, `event` and `page`; `/kelola-data` accepts `from`, `to` and `branchIds`.
`/absensi` takes none: it is always the signed-in account at the branch of the session, today.

**Paging past the last page.** `/log-aktivitas` and `/pengaturan/pesan` clamp the page to the
last one and report both figures: the page shown and the page asked for, so the screen states
that the address was adjusted. `/transaksi?page=9999` instead honours the number and prints
"Menampilkan 499.901–1.234 dari 1.234" — a range that cannot exist (QA open item, slice 1).
The two slice-6 readers were built the other way on purpose; `/transaksi` is unchanged, because
changing it is a fix to slice 1's screens and not part of this slice.

Three pages read **two** query functions, because the two halves belong to different features
and the central store is not a branch (ADR 0008): `/bahan` adds the central balances from
`features/supply` to the items from `features/catalog`, `/stok-harian` adds the branch's
ingredient balances to its product count sheet, and `/pengeluaran` adds the branch's staff
notes and the form that writes one (`people.listBranchNotes`) in its footer, which is where
04-ui-plan.md §20 assumption 4 puts FR-52's staff half. None of the three carries a cost.

## Permission matrix

| Operation                                              | Anonymous | Staff               | Owner              |
| ------------------------------------------------------ | --------- | ------------------- | ------------------ |
| Sign-in page, language, health                         | yes       | yes                 | yes                |
| Sign out                                               | —         | yes                 | yes                |
| Kasir: catalogue, complete a sale                      | no        | own branch          | any branch         |
| Transaction history, detail, receipt                   | no        | own branch          | all                |
| Void a transaction                                     | no        | no (403)            | yes                |
| Branch stock: monitor and stock card                   | no        | no (403)            | all                |
| Stock-in and adjustment, products and supplies         | no        | no (403)            | yes                |
| Products, prices, HPP, categories, recipes             | no        | no (403)            | yes                |
| Ingredient and packaging items, their cost             | no        | no (403)            | yes                |
| Central and branch supply balances, supply card        | no        | own branch, no cost | all, with central  |
| Distribution in either direction                       | no        | no (403)            | yes                |
| Daily stock count: submit                              | no        | own branch          | **no (403)**       |
| Expenses: record                                       | no        | own branch          | any branch         |
| Expenses: own branch screen and its petty-cash balance | no        | own branch          | **no (403)**       |
| Expenses: edit, void, every branch's list              | no        | no (403)            | yes                |
| Petty cash: balances, ledger, top-up                   | no        | no (403)            | all                |
| Deposit: submit                                        | no        | own branch          | **no (403)**       |
| Deposit: queue, decision, confirm or reject            | no        | no (403)            | all                |
| Daily stock count: confirm or reject a variance        | no        | no (403)            | yes                |
| Branches, staff accounts, business settings            | no        | no (403)            | yes                |
| Attendance: clock in and out                           | no        | own, own branch     | **no (403)**       |
| Attendance: the monitor across branches                | no        | no (403)            | all                |
| Attendance: own records, today and the last seven days | no        | own account         | — (on the monitor) |
| Staff notes: write                                     | no        | own branch          | **no (403)**       |
| Staff notes: read own branch's, read-only              | no        | own branch          | all                |
| Staff notes: mark one read                             | no        | **no (403)**        | yes                |
| Dashboard, report, cost of goods, profit, margin       | no        | **no (403)**        | yes                |
| CSV export of the transaction report                   | no        | **no (403)**        | yes                |
| Activity log: read, filter, page                       | no        | **no (403)**        | yes                |
| Simulated message outbox: read                         | no        | **no (403)**        | yes                |
| Send, resend or delete a message; edit the log         | no        | no                  | **no**             |
| Change a password, delete a record of another kind     | no        | no                  | no                 |

Staff reach the product stock of their own branch through the checkout catalogue
(`stockOnHand` per product) and through the count sheet on `/stok-harian`, not through
`/monitor-stok`, which is the owner's and names every branch. The same screen carries the
branch's ingredient and packaging balances (F-14), read-only and without a cost.

Five permissions the owner does **not** hold: `stock.count`, `cash.branchExpenses`,
`cash.submitDeposit`, `people.recordAttendance` and `people.writeNote`. A branch reports what
is on its shelves, hands its cash over, clocks itself in and writes to the owner; the owner
settles the first two, reads the last two and does none of them (architecture 8.5).
`src/test/isolation.test.ts` drives that from both sides — every owner-only route against a
staff session, and every staff-only route against an owner session.

Staff read their own branch's notes read-only, in the footer of `/pengeluaran`: FR-52 gives
them the read and the write, the owner's six staff menus have no "Catatan" entry, and
architecture 7.3 declares no staff note route, so 04-ui-plan.md §20 assumption 4 is followed
rather than a seventh staff page invented. A staff session has no mark-read control and
`POST /api/v1/staff-notes/{id}/read` answers it 403.

Staff read their own branch's petty-cash **balance** on `/pengeluaran`, where it is the figure
a petty-cash expense is judged against; `/petty-cash` is the owner's screen and names every
branch. That is architecture 7.3 and 8.5; 04-ui-plan.md §13.18's heading says "owner (all),
staff read own" and is resolved this way, flagged for the designer.

## Rate limits and caps

Four buckets per client address, in fixed 60-second windows:

| Bucket    | Per minute         | Applies to                                                      |
| --------- | ------------------ | --------------------------------------------------------------- |
| `signin`  | 10, plus 60 shared | `POST /auth/sign-in`, every attempt, counted before any hashing |
| `sales`   | 20                 | `POST /sales`, every attempt including replays                  |
| `changes` | 30                 | Every other non-GET endpoint except sign-out                    |
| `reads`   | 300                | Page renders and `GET /catalog`                                 |

Fourteen per-area caps between two resets, each with its own `429 <area>_cap_reached` and a
`Retry-After` of the seconds until the next reset. Slices 1 to 4 enforce twelve of them:
`sales` 2.000, `stock_entries` 2.000, `products` 200, `categories` 30, `branches` 8,
`staff_accounts` 24, `supply_items` 100, `stock_counts` 200, `expenses` 500, `deposits` 200,
`attendance` 500, `notes` 200. The five areas that cap a **total** — branches, staff accounts,
products, categories, supply items — count the seeded rows as well, because the reset puts the
counters back to 0. `attendance` and `notes` cap only what a visitor creates: the seed writes
about 450 attendance rows and about a dozen notes, and the counters start a cycle at 0.

`stock_entries` counts every owner stock movement: a product or supply stock-in, an adjustment,
**each distribution line**, and **each confirmed count variance**. Sale and void movements are
not counted; the `sales` cap bounds those.

## Demo accounts

Published on the sign-in page and here. Passwords are public by design; they protect nothing and
are stored only as bcrypt hashes.

| Sign-in name                  | Password          | Role  | Branch                                                                    |
| ----------------------------- | ----------------- | ----- | ------------------------------------------------------------------------- |
| `pemilik@example.com`         | `demo-pemilik`    | owner | —                                                                         |
| `staf.dago@example.com`       | `demo-dago`       | staff | Cabang Dago (DAG)                                                         |
| `staf.buahbatu@example.com`   | `demo-buahbatu`   | staff | Cabang Buah Batu (BBT), tax on                                            |
| `staf.antapani@example.com`   | `demo-antapani`   | staff | Cabang Antapani (ANT)                                                     |
| `staf.cihampelas@example.com` | `demo-cihampelas` | staff | Cabang Cihampelas (CHP) — **both deactivated**, so the refusal is visible |

## Later slices

These rows of architecture 7.2 are specified and **not implemented yet**. No part of this contract
changes when they land; they only add endpoints.

| Slice | Endpoints                                                                                        |
| ----- | ------------------------------------------------------------------------------------------------ |
| 5     | `/promos`, `/promos/{id}`, and the `promo` property of `POST /sales`                             |
| 6     | **Done.** `GET /reports/transactions.csv`, `/kelola-data`, `/log-aktivitas`, `/pengaturan/pesan` |

## Differences from the architecture document

Each one is a deliberate decision taken while building slices 1 to 6.

| Difference                                                                                                                                                                                                                                                                          | Why                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /sales` has no `promo` property yet                                                                                                                                                                                                                                           | Promos are slice 5 and no promo can exist before them, so a `promoId` could only ever be refused. A strict body answers `422 unknown_field` until then; `promoDiscountAmount` is already in the response                                                                                                                                               |
| Cap codes are `<area>_cap_reached` for all fourteen areas, which renames revision 1's `stock_entry_cap_reached`, `product_cap_reached` and `category_cap_reached`                                                                                                                   | One rule for fourteen areas instead of three hand-written names. `/api/v1` has exactly one consumer, this application's own browser code                                                                                                                                                                                                               |
| `resolveWriteBranch` is pure: it answers `404` for another branch and `422` when the owner names none, and the service answers `404`/`409 branch_inactive` after reading the branch                                                                                                 | The architecture put all four answers in the one function; keeping existence and the active flag inside the transaction is what makes them correct under concurrency                                                                                                                                                                                   |
| `BranchScope` has a third shape, `{ kind: 'some', branchIds }`                                                                                                                                                                                                                      | Architecture 8.3's own table allows the owner to select several branches for a report; two shapes could not express it                                                                                                                                                                                                                                 |
| The owner's product list reports `stockTotal` (the sum over branches) rather than `stockOnHand`                                                                                                                                                                                     | Stock is per branch now, so one figure on a product needs a name that says what it is                                                                                                                                                                                                                                                                  |
| `features/checkout/repository.ts` and `features/checkout/service.ts` read `products.hpp_amount`, which module rule 7 reserves for `reports` and `catalog`                                                                                                                           | FR-42's snapshot has to be written by the sale itself. The cost never reaches a checkout response, which `src/test/cost-tokens.test.ts` asserts over every staff-reachable route                                                                                                                                                                       |
| `activity/repository.appendActivity` is imported by `branches`, `staff`, `catalog` and `settings` as well as the operational features                                                                                                                                               | FR-61 covers their changes too; architecture 4's arrow table listed only the operational features                                                                                                                                                                                                                                                      |
| `staff` imports `auth/service.hashPassword`                                                                                                                                                                                                                                         | The bcrypt work factor lives with the rest of the authentication, and no `await` may happen inside a transaction                                                                                                                                                                                                                                       |
| Staff transaction history covers every business date of their branch, not only today                                                                                                                                                                                                | Revision 2 scopes staff by branch rather than by day (PRD F-5). `sales.viewAnyDate` is gone from the permission list                                                                                                                                                                                                                                   |
| `/monitor-stok/bahan` and `/monitor-stok/hitungan/[id]` are new routes, not in architecture 7.3                                                                                                                                                                                     | The supply balance list is the UI plan's second sub-view of Monitor Stok (§13.15) and needs its own address to be registered, scoped and tested like any other page; the count decision screen is described in §13.15 with "a link to the count" but was given no path. Both sit under the Monitor Stok menu                                           |
| `/bahan/baru` is a page, as `/produk/baru` is                                                                                                                                                                                                                                       | Architecture 7.3 lists `/bahan` and `/bahan/[id]` only. A create form on its own address is the pattern slice 1 established for products, branches and staff                                                                                                                                                                                           |
| `POST /api/v1/stock-counts` accepts an optional `branchId` although its scope is `session`                                                                                                                                                                                          | `resolveWriteBranch` is the one place that decides a write's branch, and it answers `404` for another branch. Accepting the field is what makes that answer testable from the route registry rather than unreachable                                                                                                                                   |
| A submitted count may cover a subset of the branch's tracked products                                                                                                                                                                                                               | The screen asks for every row, but a product added between render and submission must not make the count unsendable. Every line is still checked to be tracked and held at that branch                                                                                                                                                                 |
| A count line whose difference is beyond ±9.999 is refused at submission (`variance_too_large`)                                                                                                                                                                                      | One movement carries at most 9.999, so the owner could never confirm such a line. Refusing it at submission tells the branch at once instead of after the owner tries                                                                                                                                                                                  |
| `features/supply` reads `supply_items` (name, unit, threshold) although `features/catalog` owns the table                                                                                                                                                                           | The same shape as `features/auth` reading `users`: writes belong to one feature, reads to both. The per-unit cost column is never named outside `catalog` and `reports`, which `cost-tokens.test.ts` asserts                                                                                                                                           |
| The staff-reachable branch supply balances live on `/stok-harian`, a screen UI plan §13.4 describes as the count sheet alone                                                                                                                                                        | F-14 requires that staff see their branch's ingredient and packaging stock, and the counter shell has seven fixed destinations. Adding a read-only section to the branch's one stock screen was the smallest honest place for it; flagged for the designer                                                                                             |
| The amount and the source of an expense paid from petty cash cannot be edited (`petty_cash_locked`); the correction is a void and a new expense                                                                                                                                     | FR-48 gives the owner an edit, and `petty_cash_entries` is append-only with `UNIQUE (expense_id, kind)`: the money a petty-cash expense took out cannot be amended without a second kind of ledger row. Voiding appends the reversal, which keeps invariant C provable                                                                                 |
| `POST /api/v1/deposits` also carries `expectedCashAmount` and can answer `409 expected_cash_changed`, which architecture 5.2 asks for only on the decision                                                                                                                          | The stored snapshot is tied to the variance by a CHECK, so it has to be a figure that was true when the deposit was taken. The same guard on both ends means the snapshot is never a figure nobody saw                                                                                                                                                 |
| The decision does **not** rewrite `expected_cash_amount` or `variance_amount`                                                                                                                                                                                                       | §6.3 calls the column a snapshot and flow 3 2 shows "the submitted figure and the snapshot" beside the recomputed one. Rewriting it would lose what the branch deposited against                                                                                                                                                                       |
| `requiresSurplusReason` asks for a reason on an amount of 0 only when the day took cash                                                                                                                                                                                             | Flow 2 4b asks for a reason on any amount of 0; 04-ui-plan.md 13.6 says a day with no cash sales may deposit Rp 0 with the button available. This reconciles the two                                                                                                                                                                                   |
| A petty-cash top-up consumes no per-area cap                                                                                                                                                                                                                                        | `visitor_counters.area` is fixed by a CHECK at fourteen values and §10.3 lists no area for petty cash. The `changes` rate limit and the balance ceiling bound it; adding an area needs a schema change (open issue)                                                                                                                                    |
| `/pengeluaran` and `/setor-kas` are **staff-only** pages, and `cash.recordExpense` is the only cash permission both roles hold                                                                                                                                                      | Architecture 7.3 marks both pages role S and 04-ui-plan.md 11.1 puts the owner in the counter shell for Kasir alone. The owner records an expense for a branch from `/kelola-pengeluaran`, which 13.20 describes                                                                                                                                       |
| `features/cash/repository.ts` reads `sales`, and `features/reports/repository.ts` reads `expenses`, `petty_cash_entries` and `deposits`                                                                                                                                             | The FR-50 arithmetic starts from cash takings, and FR-59 puts sales, cost and spending beside each other. Writes stay with the feature that owns each table, as `features/supply` reads `supply_items` without writing it                                                                                                                              |
| `domain/integrations.ts` no longer holds `EXPENSE_CATEGORIES`                                                                                                                                                                                                                       | Slice 1 put a seven-value list there whose values (`gaji`, `sewa`) were not the ones the database CHECK admits. The list now lives in `domain/cash.ts` with the enumeration the schema uses, and both message catalogues were rekeyed to it                                                                                                            |
| **Slice 4.** FR-52 gives branch staff a note to write and their own branch's notes to read, but the owner's six staff menus have no "Catatan" entry and architecture 7.3 declares no staff note page. The form and the branch's read-only list live in the footer of `/pengeluaran` | 04-ui-plan.md §20 assumption 4 asks for exactly that. The alternative is a seventh staff destination and a ninth tab-bar entry, which is a scope decision, not a build one. Flagged for the owner and the designer                                                                                                                                     |
| **Slice 4.** `POST /api/v1/attendance` and `POST /api/v1/staff-notes` accept an optional `branchId` although their scope is `session`                                                                                                                                               | The same reason `POST /api/v1/stock-counts` does: `resolveWriteBranch` is the one place that decides a write's branch and answers `404` for another one, and accepting the field is what makes that answer testable from the route registry rather than unreachable                                                                                    |
| **Slice 4.** `/absensi` shows the staff member's own last seven days; architecture 7.3 names only `people.getAttendanceToday`                                                                                                                                                       | 04-ui-plan.md §13.8 item 5 asks for the week's table on that screen. It is the same query function, returning today plus the week, so the "exactly one query per page" rule still holds                                                                                                                                                                |
| **Slice 4.** The counter tab bar's four tabs are **declared** in `components/navigation.ts` rather than derived from "has this slice built it"                                                                                                                                      | Deriving them from `href !== null` was correct for slices 1–2 and drifted in slice 3: `/pengeluaran` going live made a sixth bar item, and `/absensi` would have made a seventh, at 51 px each. 04-ui-plan.md §11.1 fixes four tabs plus "Lainnya", and the data now says so                                                                           |
| **Slice 4.** A fourth invariant, **A**, joins the three ledger ones in `src/db/integrity.ts` and runs inside the reset transaction                                                                                                                                                  | Three rules of FR-52 and FR-53 cross rows and cannot be constraints: a clock-out with no clock-in, a note read by an account that is not the owner, and an instant outside the business date beside it. The last one would make every date-filtered attendance read wrong with nothing else noticing                                                   |
| **Slice 4.** No runtime endpoint appends an outbox message                                                                                                                                                                                                                          | Architecture 10.4's table gives `no_clock_in` to **the seed only**: nothing in a request can notice that a shift did not start, and a job to do it is not in the PRD. The seed writes one such row for the one seeded date with no clock-in, `status = 'not_sent'`                                                                                     |
| **Slice 6.** The CSV export takes `reports.view` rather than a permission of its own                                                                                                                                                                                                | Architecture 8.5's matrix puts "Dashboard, reports, margin, CSV export" in one row, so the export is gated exactly as `/laporan` is. Two new permissions were added, `activity.read` and `outbox.read`, because "Activity log, message outbox" is its own row                                                                                          |
| **Slice 6.** `/kelola-data` is registered with `scope: 'none'`, although its form submits `branchIds`                                                                                                                                                                               | The branch selection is a filter on the **file**, applied by the endpoint; the page itself reads no branch-owned data, only the branch list the checkbox group offers. Giving it `both` would make the isolation suite look for a branch scope the page does not have                                                                                  |
| **Slice 6.** `RouteResult` gained an optional `file`, and `defineRoute` answers `text/csv` for it                                                                                                                                                                                   | The wrapper could only build JSON. The alternative — a route handler outside the wrapper — would lose the session, the role check, the rate limit, the request log and the standard headers for the one endpoint that serves a cost figure. The file name is validated against `^[0-9A-Za-z-]+\.[0-9A-Za-z]+$` before it reaches `Content-Disposition` |
| **Slice 6.** The activity log's `branch_id` is read as **three** places, not two: a branch, the central store, or the business as a whole                                                                                                                                           | 04-ui-plan.md §13.27 asks for both "Pusat" and "Seluruh usaha" from one nullable column. A null whose action is in `BUSINESS_WIDE_ACTIONS` is business-wide; any other null is the central store, which is what a supply movement at `stock_location = 'central'` really is. No column was added                                                       |
| **Slice 6.** A branch scope on either reader **excludes** the entries and messages that belong to no branch                                                                                                                                                                         | A business-wide change and a central-store movement did not happen at the branch the owner selected, and listing them under its name would be a false statement about where they happened. The whole-business scope shows all three kinds                                                                                                              |
| **Slice 6.** The outbox shows the **stored** message text, not a re-render in the reading language                                                                                                                                                                                  | Architecture 10.4: the text is composed at append time in the actor's language, because what the owner must be able to check is the message as it would have gone out. A row in the other language is labelled as such and the note under the table says why. The event, the recipient and every label are in the reading language                     |
| **Slice 6.** `OutboxMessageView` has **no** `status` property, although the column exists                                                                                                                                                                                           | Its CHECK admits the single value `not_sent`. A field in the shape would invite a reader to branch on it as though another value were possible; the screen states the fact in words instead. ADR 0009's point 1, restated in the type                                                                                                                  |
| **Slice 6.** No new migration and no new index                                                                                                                                                                                                                                      | `activity_log` already has `activity_log_created_at_index` and both tables have their `branch_id` index. `message_outbox` is bounded by seven event kinds and the per-area caps, so a `created_at` index on it would be speculative, which `.claude/rules/database-conventions.md` forbids                                                             |
| **Slice 6.** `components/navigation.ts` no longer admits a destination without an `href`, and `components/later-slice.tsx` is gone                                                                                                                                                  | `/kelola-data` and `/log-aktivitas` were the last two disabled menus, so every branch that rendered an `aria-disabled` entry became unreachable. Slice 5 had already emptied the counter half, which is why the brown band was printing a stray "— belum tersedia di slice ini" with nothing before it                                                 |
| **Slice 6.** `RangePicker` gained optional `action` and `submitLabel`                                                                                                                                                                                                               | `/kelola-data`'s one action is "Unduh CSV", pointed at the endpoint, so the range and the branch ticks submit straight to the file rather than filtering a screen first. The preset links still address the page, because a preset loads a screen                                                                                                      |
| **Slice 6.** `BranchCheckboxes` takes the shared `ScopeBranch` rather than `features/branches`'s `Branch`                                                                                                                                                                           | `Branch` is assignable to it, a presentation component needs four fields, and `features/reports` stops reaching into another feature for a type                                                                                                                                                                                                        |
| The page set is slice 1's twenty-three paths plus slice 2's nine, slice 3's six and slice 4's three, not architecture 7.3's thirty                                                                                                                                                  | The seven that are missing belong to slices 2–6; the owner's index shows them as unavailable. Revision 1's `/penjualan` and `/stok` became `/riwayat`, `/transaksi` and `/monitor-stok` in UI plan §13                                                                                                                                                 |
