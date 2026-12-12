import 'server-only';
import { sql } from 'drizzle-orm';
import type { Executor } from './client';

/**
 * The ledger invariants of architecture 6.4, as queries, and the order in which the hourly
 * reset must empty the tables. Slice 4 adds a fourth, **invariant A**, which is not a ledger
 * but has the same shape: a rule the schema cannot express as a constraint, checked by one
 * query inside the reset transaction.
 *
 * Each invariant query returns one row per disagreement and nothing when the data is
 * consistent. All three run inside the reset transaction before it commits (the reset throws
 * on any row, which rolls the whole reset back and leaves the previous data — NFR-4), and in
 * the integration and concurrency tests.
 *
 * They live beside the schema rather than in a feature, because they describe the schema's
 * invariants and are called by `features/demo` and by tests, not by one owning feature.
 */

export type LedgerProblem = {
  /** Which invariant failed. */
  problem: string;
  /** `'central'` for the central supply store, otherwise the branch id. */
  location: string;
  /** The product, supply item or `'-'` for petty cash. */
  itemId: string;
  /** The maintained balance, or null when no balance row exists. */
  balance: number | null;
  /** The sum of the ledger for that location and item. */
  ledger: number;
};

/**
 * **Invariant P.** For every row of `product_stock`, `quantity_on_hand` equals the sum of
 * that branch's movements for that product; no movement exists for an untracked product;
 * no movement exists for a (branch, product) pair without a balance row; and no balance row
 * exists for an untracked product.
 */
export function findProductStockMismatches(executor: Executor): LedgerProblem[] {
  return executor.all<LedgerProblem>(sql`
    SELECT 'product_balance_disagrees_with_ledger' AS problem,
           stock.branch_id AS location, stock.product_id AS itemId,
           stock.quantity_on_hand AS balance,
           COALESCE((SELECT SUM(movement.quantity_delta) FROM product_stock_movements AS movement
                      WHERE movement.branch_id = stock.branch_id
                        AND movement.product_id = stock.product_id), 0) AS ledger
      FROM product_stock AS stock
     WHERE stock.quantity_on_hand <>
           COALESCE((SELECT SUM(movement.quantity_delta) FROM product_stock_movements AS movement
                      WHERE movement.branch_id = stock.branch_id
                        AND movement.product_id = stock.product_id), 0)
    UNION ALL
    SELECT 'product_movement_for_untracked_product', movement.branch_id, movement.product_id,
           NULL, SUM(movement.quantity_delta)
      FROM product_stock_movements AS movement
      JOIN products ON products.id = movement.product_id
     WHERE products.track_stock = 0
     GROUP BY movement.branch_id, movement.product_id
    UNION ALL
    SELECT 'product_movement_without_balance_row', movement.branch_id, movement.product_id,
           NULL, SUM(movement.quantity_delta)
      FROM product_stock_movements AS movement
     WHERE NOT EXISTS (SELECT 1 FROM product_stock AS stock
                        WHERE stock.branch_id = movement.branch_id
                          AND stock.product_id = movement.product_id)
     GROUP BY movement.branch_id, movement.product_id
    UNION ALL
    SELECT 'product_balance_row_for_untracked_product', stock.branch_id, stock.product_id,
           stock.quantity_on_hand, 0
      FROM product_stock AS stock
      JOIN products ON products.id = stock.product_id
     WHERE products.track_stock = 0
  `);
}

/**
 * **Invariant S.** For every row of `supply_stock`, `quantity_on_hand` equals the sum of the
 * movements at that `stock_location`, and no movement exists at a location without a balance
 * row. The central store and every branch are checked by the same query.
 *
 * Slice 2 added a third clause, the one FR-46 depends on: **the two halves of a distribution
 * cancel**. A distribution moves a quantity out of one location and into another under one
 * reference, so the sum of its movements for one item is 0 and the two ledgers together hold
 * the same total before and after it.
 */
export function findSupplyStockMismatches(executor: Executor): LedgerProblem[] {
  return executor.all<LedgerProblem>(sql`
    SELECT 'supply_balance_disagrees_with_ledger' AS problem,
           stock.stock_location AS location, stock.supply_item_id AS itemId,
           stock.quantity_on_hand AS balance,
           COALESCE((SELECT SUM(movement.quantity_delta) FROM supply_stock_movements AS movement
                      WHERE movement.stock_location = stock.stock_location
                        AND movement.supply_item_id = stock.supply_item_id), 0) AS ledger
      FROM supply_stock AS stock
     WHERE stock.quantity_on_hand <>
           COALESCE((SELECT SUM(movement.quantity_delta) FROM supply_stock_movements AS movement
                      WHERE movement.stock_location = stock.stock_location
                        AND movement.supply_item_id = stock.supply_item_id), 0)
    UNION ALL
    SELECT 'supply_movement_without_balance_row', movement.stock_location,
           movement.supply_item_id, NULL, SUM(movement.quantity_delta)
      FROM supply_stock_movements AS movement
     WHERE NOT EXISTS (SELECT 1 FROM supply_stock AS stock
                        WHERE stock.stock_location = movement.stock_location
                          AND stock.supply_item_id = movement.supply_item_id)
     GROUP BY movement.stock_location, movement.supply_item_id
    UNION ALL
    SELECT 'distribution_halves_do_not_cancel', movement.distribution_id,
           movement.supply_item_id, NULL, SUM(movement.quantity_delta)
      FROM supply_stock_movements AS movement
     WHERE movement.distribution_id IS NOT NULL
     GROUP BY movement.distribution_id, movement.supply_item_id
    HAVING SUM(movement.quantity_delta) <> 0
  `);
}

/**
 * **Invariant C.** For every row of `petty_cash_accounts`, `balance_amount` equals the sum of
 * `amount_delta` for that branch, and no entry exists for a branch without an account row.
 *
 * Slice 3 added the three clauses FR-49 depends on, which tie the ledger to the expenses that
 * caused it: an expense paid from petty cash has exactly one `expense` entry, a voided one
 * also has its `expense_void` reversal, and an expense paid from the till has no entry at all.
 * `UNIQUE (expense_id, kind)` already forbids a second row of either kind, so these clauses
 * complete the correspondence in both directions.
 */
export function findPettyCashMismatches(executor: Executor): LedgerProblem[] {
  return executor.all<LedgerProblem>(sql`
    SELECT 'petty_cash_balance_disagrees_with_ledger' AS problem,
           account.branch_id AS location, '-' AS itemId,
           account.balance_amount AS balance,
           COALESCE((SELECT SUM(entry.amount_delta) FROM petty_cash_entries AS entry
                      WHERE entry.branch_id = account.branch_id), 0) AS ledger
      FROM petty_cash_accounts AS account
     WHERE account.balance_amount <>
           COALESCE((SELECT SUM(entry.amount_delta) FROM petty_cash_entries AS entry
                      WHERE entry.branch_id = account.branch_id), 0)
    UNION ALL
    SELECT 'petty_cash_entry_without_account_row', entry.branch_id, '-', NULL,
           SUM(entry.amount_delta)
      FROM petty_cash_entries AS entry
     WHERE NOT EXISTS (SELECT 1 FROM petty_cash_accounts AS account
                        WHERE account.branch_id = entry.branch_id)
     GROUP BY entry.branch_id
    UNION ALL
    SELECT 'petty_cash_expense_without_entry', expense.branch_id, expense.id, NULL,
           -expense.amount
      FROM expenses AS expense
     WHERE expense.source = 'petty_cash'
       AND NOT EXISTS (SELECT 1 FROM petty_cash_entries AS entry
                        WHERE entry.expense_id = expense.id AND entry.kind = 'expense')
    UNION ALL
    SELECT 'voided_petty_cash_expense_without_reversal', expense.branch_id, expense.id, NULL,
           expense.amount
      FROM expenses AS expense
     WHERE expense.source = 'petty_cash' AND expense.status = 'void'
       AND NOT EXISTS (SELECT 1 FROM petty_cash_entries AS entry
                        WHERE entry.expense_id = expense.id AND entry.kind = 'expense_void')
    UNION ALL
    SELECT 'petty_cash_entry_for_till_expense', entry.branch_id, entry.expense_id, NULL,
           entry.amount_delta
      FROM petty_cash_entries AS entry
      JOIN expenses AS expense ON expense.id = entry.expense_id
     WHERE expense.source = 'till'
  `);
}

/**
 * **Invariant A.** The attendance and note rules the schema cannot state as a constraint
 * (FR-52, FR-53).
 *
 * `UNIQUE (staff_user_id, business_date, kind)` already forbids two clock-ins for one shift,
 * and the `read_by_id`/`read_at` CHECK already ties the two columns together. What neither
 * can reach across rows:
 *
 * 1. **A clock-out with no clock-in** for the same account and business date. FR-53 refuses
 *    it at the endpoint; a seed or a raw insert could still write one, and then the monitor
 *    would show a shift that never started.
 * 2. **A note read by an account that is not the owner.** FR-52 gives marking read to the
 *    owner alone, and the column is a plain foreign key to `users`.
 * 3. **A record whose instant falls outside its own business date** in WIB. The business date
 *    is derived from the instant by `businessDateOf`, so a row where they disagree would make
 *    every date-filtered read of attendance wrong, and nothing else would notice.
 *
 * `location` carries the branch and `itemId` the offending row's id, as the ledger problems
 * do, so one reporting shape serves all four invariants.
 */
export function findPeopleMismatches(executor: Executor): LedgerProblem[] {
  return executor.all<LedgerProblem>(sql`
    SELECT 'clock_out_without_clock_in' AS problem,
           record.branch_id AS location, record.id AS itemId,
           NULL AS balance, 0 AS ledger
      FROM attendance_records AS record
     WHERE record.kind = 'clock_out'
       AND NOT EXISTS (SELECT 1 FROM attendance_records AS opening
                        WHERE opening.staff_user_id = record.staff_user_id
                          AND opening.business_date = record.business_date
                          AND opening.kind = 'clock_in')
    UNION ALL
    SELECT 'note_read_by_non_owner', note.branch_id, note.id, NULL, 0
      FROM staff_notes AS note
      JOIN users ON users.id = note.read_by_id
     WHERE users.role <> 'owner'
    UNION ALL
    SELECT 'attendance_instant_outside_business_date', record.branch_id, record.id, NULL, 0
      FROM attendance_records AS record
     WHERE strftime('%Y-%m-%d', record.recorded_at / 1000 + 25200, 'unixepoch')
           <> record.business_date
  `);
}

/**
 * **Invariant M.** The promo rules the schema cannot state as a constraint (FR-7, FR-55,
 * FR-56).
 *
 * `sales_promo_check` already forbids a sale carrying both a discount and a promo, and
 * `promo_claims_sale_id_unique` already forbids two claims on one sale. What no CHECK can
 * reach, because each clause spans two tables or many rows:
 *
 * 1. **A claim and its sale must agree.** The claim's promo, branch and discount are the
 *    sale's `promo_id`, `branch_id` and `promo_discount_amount`. They are written in one
 *    transaction and never updated, so a disagreement means something wrote one of them
 *    behind the service's back.
 * 2. **A sale with a promo must have its claim**, and nothing else may. FR-56 says a claim
 *    exists only as part of a stored sale; the other direction — a promo discount with no
 *    claim — would make the promo's claim count disagree with what it gave away.
 * 3. **A claim's branch must be one the promo applies to**, and a promo must apply to at
 *    least one branch. `promo_branches` is a plain link table with no such constraint.
 * 4. **A promo must never hold more claims than its maximum.** This is the one the guarded
 *    insert of `features/promos/repository.ts` protects under concurrency; the invariant is
 *    what proves the guard held, over the whole table, after any sequence of sales.
 * 5. **A claim's business date must fall inside the promo's period**, read from the sale the
 *    claim belongs to, because that is the date FR-56 judges the claim by.
 *
 * `location` carries the branch and `itemId` the promo or the offending sale, as the ledger
 * problems do, so one reporting shape serves all five invariants.
 */
export function findPromoMismatches(executor: Executor): LedgerProblem[] {
  return executor.all<LedgerProblem>(sql`
    SELECT 'promo_claim_disagrees_with_sale' AS problem,
           claim.branch_id AS location, claim.sale_id AS itemId,
           claim.discount_amount AS balance, sale.promo_discount_amount AS ledger
      FROM promo_claims AS claim
      JOIN sales AS sale ON sale.id = claim.sale_id
     WHERE sale.promo_id IS NOT claim.promo_id
        OR sale.branch_id <> claim.branch_id
        OR sale.promo_discount_amount <> claim.discount_amount
    UNION ALL
    SELECT 'promo_sale_without_claim', sale.branch_id, sale.id,
           sale.promo_discount_amount, 0
      FROM sales AS sale
     WHERE sale.promo_id IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM promo_claims AS claim WHERE claim.sale_id = sale.id)
    UNION ALL
    SELECT 'promo_discount_without_promo', sale.branch_id, sale.id,
           sale.promo_discount_amount, 0
      FROM sales AS sale
     WHERE sale.promo_id IS NULL AND sale.promo_discount_amount <> 0
    UNION ALL
    SELECT 'promo_claim_branch_not_in_promo', claim.branch_id, claim.promo_id, NULL, 0
      FROM promo_claims AS claim
     WHERE NOT EXISTS (SELECT 1 FROM promo_branches AS link
                        WHERE link.promo_id = claim.promo_id
                          AND link.branch_id = claim.branch_id)
    UNION ALL
    SELECT 'promo_without_branch', '-', promo.id, NULL, 0
      FROM promos AS promo
     WHERE NOT EXISTS (SELECT 1 FROM promo_branches AS link WHERE link.promo_id = promo.id)
    UNION ALL
    SELECT 'promo_claims_above_limit', '-', promo.id, promo.max_claims,
           (SELECT COUNT(*) FROM promo_claims AS claim WHERE claim.promo_id = promo.id)
      FROM promos AS promo
     WHERE (SELECT COUNT(*) FROM promo_claims AS claim WHERE claim.promo_id = promo.id)
           > promo.max_claims
    UNION ALL
    SELECT 'promo_claim_outside_period', claim.branch_id, claim.promo_id, NULL, 0
      FROM promo_claims AS claim
      JOIN sales AS sale ON sale.id = claim.sale_id
      JOIN promos AS promo ON promo.id = claim.promo_id
     WHERE sale.business_date < promo.starts_on OR sale.business_date > promo.ends_on
  `);
}

/**
 * Every invariant. Empty means the three balances agree with their ledgers and the people
 * and promo rules of invariants A and M hold. The reset runs this inside its transaction and
 * rolls back on any row (NFR-4).
 */
export function findLedgerMismatches(executor: Executor): LedgerProblem[] {
  return [
    ...findProductStockMismatches(executor),
    ...findSupplyStockMismatches(executor),
    ...findPettyCashMismatches(executor),
    ...findPeopleMismatches(executor),
    ...findPromoMismatches(executor),
  ];
}

/**
 * The order in which the reset empties the resettable tables: children before parents, so
 * every `ON DELETE RESTRICT` foreign key holds at each step.
 *
 * Not in this list, deliberately:
 * - `sale_sequences`, which the reset RAISES instead of restoring (ADR 0011). It deletes only
 *   the rows whose business date has fallen out of the seeded window.
 * - `shop_settings`, `demo_state` and `visitor_counters`, which the reset updates in place.
 *   `visitor_counters` and `demo_state` cannot be deleted at all (trigger).
 * - `reset_runs`, which is job history and is trimmed to the newest 200 rows.
 */
export const RESET_DELETE_ORDER = [
  // Line tables first: `stock_count_lines` references `product_stock_movements`.
  'stock_count_lines',
  'product_stock_movements',
  'supply_stock_movements',
  'sale_items',
  'promo_claims',
  'petty_cash_entries',
  'distribution_lines',
  // Branch-owned records.
  'attendance_records',
  'staff_notes',
  'deposits',
  'expenses',
  'sales',
  'stock_counts',
  'distributions',
  // Balance rows and link tables.
  'product_stock',
  'supply_stock',
  'petty_cash_accounts',
  'recipe_components',
  'promo_branches',
  // Catalogue and promotions.
  'promos',
  'products',
  'categories',
  'supply_items',
  // Governance before the accounts and branches they point at.
  'activity_log',
  'message_outbox',
  'users',
  'branches',
] as const;
