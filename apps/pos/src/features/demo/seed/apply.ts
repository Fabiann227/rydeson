import 'server-only';
import type { SqliteConnection } from '@/db/client';
import type { SeedData } from './generate';

/**
 * The only writer of seed data. Runs inside the reset transaction with prepared statements and
 * returns the number of rows written.
 *
 * Two things it deliberately does not do: it never touches `visitor_counters` or `demo_state`
 * (the reset updates those; triggers refuse an insert or a delete), and it assigns no explicit
 * id to a ledger row — `AUTOINCREMENT` keeps ids rising across reset cycles so a reused rowid
 * can never interleave a ledger.
 */
export function applySeed(sqlite: SqliteConnection, data: SeedData): number {
  const at = data.generatedFor.getTime();
  let rowsWritten = 0;

  // Upserted rather than updated: the single row is never deleted (`shop_settings_no_delete`),
  // so after the first boot this is an UPDATE, and on the first boot it creates the row.
  sqlite
    .prepare(
      `INSERT INTO shop_settings (id, business_name, city, timezone, currency, low_stock_default,
         created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET business_name = excluded.business_name,
         city = excluded.city, timezone = excluded.timezone, currency = excluded.currency,
         low_stock_default = excluded.low_stock_default, updated_at = excluded.updated_at`,
    )
    .run(
      data.shop.businessName,
      data.shop.city,
      data.shop.timezone,
      data.shop.currency,
      data.shop.lowStockDefault,
      at,
      at,
    );
  rowsWritten += 1;

  const insertBranch = sqlite.prepare(
    `INSERT INTO branches (id, code, name, city, is_active, is_protected, tax_enabled,
       tax_rate_percent, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
  );
  for (const branch of data.branches) {
    insertBranch.run(
      branch.id,
      branch.code,
      branch.name,
      branch.city,
      branch.isActive ? 1 : 0,
      branch.taxEnabled ? 1 : 0,
      branch.taxRatePercent,
      at,
      at,
    );
  }
  rowsWritten += data.branches.length;

  const insertUser = sqlite.prepare(
    `INSERT INTO users (id, sign_in_name, display_name, role, branch_id, is_active, is_protected,
       password_hash, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
  );
  for (const user of data.users) {
    insertUser.run(
      user.id,
      user.signInName,
      user.displayName,
      user.role,
      user.branchId,
      user.isActive ? 1 : 0,
      user.passwordHash,
      at,
      at,
    );
  }
  rowsWritten += data.users.length;

  const insertCategory = sqlite.prepare(
    `INSERT INTO categories (id, name, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
  );
  for (const category of data.categories) {
    insertCategory.run(category.id, category.name, category.sortOrder, at, at);
  }
  rowsWritten += data.categories.length;

  const insertProduct = sqlite.prepare(
    `INSERT INTO products (id, sku, name, category_id, price_amount, hpp_amount, hpp_source,
       currency, track_stock, low_stock_threshold, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'IDR', ?, ?, ?, ?, ?)`,
  );
  for (const product of data.products) {
    insertProduct.run(
      product.id,
      product.sku,
      product.name,
      product.categoryId,
      product.priceAmount,
      product.hppAmount,
      product.hppSource,
      product.trackStock ? 1 : 0,
      product.lowStockThreshold,
      product.isActive ? 1 : 0,
      at,
      at,
    );
  }
  rowsWritten += data.products.length;

  const insertBalance = sqlite.prepare(
    `INSERT INTO product_stock (branch_id, product_id, quantity_on_hand, updated_at)
     VALUES (?, ?, ?, ?)`,
  );
  for (const balance of data.productStock) {
    insertBalance.run(balance.branchId, balance.productId, balance.quantityOnHand, at);
  }
  rowsWritten += data.productStock.length;

  // Promotions (FR-55 to FR-57), **before** the sales: a sale that claimed a promo carries
  // its `promo_id`, which is a foreign key. The claims themselves come after the sales, for
  // the same reason in the other direction.
  const insertPromo = sqlite.prepare(
    `INSERT INTO promos (id, name, terms, rule_type, rule_value, starts_on, ends_on,
       max_claims, is_active, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const promo of data.promos) {
    insertPromo.run(
      promo.id,
      promo.name,
      promo.terms,
      promo.rule.type,
      promo.rule.value,
      promo.startsOn,
      promo.endsOn,
      promo.maxClaims,
      promo.isActive ? 1 : 0,
      promo.createdAt,
      promo.createdAt,
    );
  }
  rowsWritten += data.promos.length;

  const insertPromoBranch = sqlite.prepare(
    `INSERT INTO promo_branches (promo_id, branch_id) VALUES (?, ?)`,
  );
  for (const link of data.promoBranches) {
    insertPromoBranch.run(link.promoId, link.branchId);
  }
  rowsWritten += data.promoBranches.length;

  const insertSale = sqlite.prepare(
    `INSERT INTO sales (id, sale_number, branch_id, business_date, completed_at, completed_by_id,
       status, subtotal_amount, discount_type, discount_value, discount_amount, promo_id,
       promo_discount_amount, tax_rate_percent, tax_amount, total_amount, currency,
       payment_method, amount_received, change_amount, voided_at, voided_by_id, void_reason,
       created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'IDR', ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  const insertItem = sqlite.prepare(
    `INSERT INTO sale_items (sale_id, line_number, product_id, product_name, product_sku,
       category_name, unit_price_amount, hpp_amount, quantity, line_total_amount, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const sale of data.sales) {
    insertSale.run(
      sale.id,
      sale.saleNumber,
      sale.branchId,
      sale.businessDate,
      sale.completedAt,
      sale.completedById,
      sale.status,
      sale.subtotalAmount,
      sale.discount?.type ?? null,
      sale.discount?.value ?? null,
      sale.discountAmount,
      // FR-7: a discount or a promo, never both. `sales_promo_check` refuses the pair.
      sale.promoId,
      sale.promoDiscountAmount,
      sale.taxRatePercent,
      sale.taxAmount,
      sale.totalAmount,
      sale.paymentMethod,
      sale.amountReceived,
      sale.changeAmount,
      sale.voidedAt,
      sale.voidedById,
      sale.voidReason,
      sale.completedAt,
      sale.voidedAt ?? sale.completedAt,
    );
    for (const item of sale.items) {
      insertItem.run(
        sale.id,
        item.lineNumber,
        item.product.id,
        item.product.name,
        item.product.sku,
        item.product.categoryName,
        item.product.priceAmount,
        item.hppAmount,
        item.quantity,
        item.lineTotalAmount,
        sale.completedAt,
      );
    }
    rowsWritten += 1 + sale.items.length;
  }

  const insertSupplyItem = sqlite.prepare(
    `INSERT INTO supply_items (id, name, unit, cost_per_unit_amount, low_stock_threshold,
       is_active, currency, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 'IDR', ?, ?)`,
  );
  for (const item of data.supplyItems) {
    insertSupplyItem.run(
      item.id,
      item.name,
      item.unit,
      item.costPerUnitAmount,
      item.lowStockThreshold,
      item.isActive ? 1 : 0,
      at,
      at,
    );
  }
  rowsWritten += data.supplyItems.length;

  const insertRecipeComponent = sqlite.prepare(
    `INSERT INTO recipe_components (product_id, supply_item_id, quantity_per_unit, created_at,
       updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const component of data.recipeComponents) {
    insertRecipeComponent.run(
      component.productId,
      component.supplyItemId,
      component.quantityPerUnit,
      at,
      at,
    );
  }
  rowsWritten += data.recipeComponents.length;

  const insertSupplyBalance = sqlite.prepare(
    `INSERT INTO supply_stock (stock_location, supply_item_id, branch_id, quantity_on_hand,
       updated_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  for (const balance of data.supplyStock) {
    insertSupplyBalance.run(
      balance.stockLocation,
      balance.supplyItemId,
      balance.branchId,
      balance.quantityOnHand,
      at,
    );
  }
  rowsWritten += data.supplyStock.length;

  // Before the counts' adjustment movements, which reference a count, and before the supply
  // movements, which reference a distribution.
  const insertCount = sqlite.prepare(
    `INSERT INTO stock_counts (id, branch_id, business_date, status, submitted_by_id,
       submitted_at, settled_by_id, settled_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const count of data.stockCounts) {
    insertCount.run(
      count.id,
      count.branchId,
      count.businessDate,
      count.status,
      count.submittedById,
      count.submittedAt,
      count.settledById,
      count.settledAt,
      count.submittedAt,
      count.settledAt ?? count.submittedAt,
    );
  }
  rowsWritten += data.stockCounts.length;

  const insertDistribution = sqlite.prepare(
    `INSERT INTO distributions (id, direction, branch_id, created_by_id, created_at)
     VALUES (?, ?, ?, ?, ?)`,
  );
  const insertDistributionLine = sqlite.prepare(
    `INSERT INTO distribution_lines (distribution_id, supply_item_id, quantity, created_at)
     VALUES (?, ?, ?, ?)`,
  );
  for (const distribution of data.distributions) {
    insertDistribution.run(
      distribution.id,
      distribution.direction,
      distribution.branchId,
      distribution.createdById,
      distribution.createdAt,
    );
    for (const line of distribution.lines) {
      insertDistributionLine.run(
        distribution.id,
        line.supplyItemId,
        line.quantity,
        distribution.createdAt,
      );
    }
    rowsWritten += 1 + distribution.lines.length;
  }

  const insertMovement = sqlite.prepare(
    `INSERT INTO product_stock_movements (branch_id, product_id, type, quantity_delta, reason,
       sale_id, stock_count_id, user_id, idempotency_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  );
  /** `${countId}|${productId}` → the movement id a confirmed count line must point at. */
  const countMovementIds = new Map<string, number>();
  for (const movement of data.movements) {
    const result = insertMovement.run(
      movement.branchId,
      movement.productId,
      movement.type,
      movement.quantityDelta,
      movement.reason,
      movement.saleId,
      movement.stockCountId,
      movement.userId,
      movement.createdAt,
    );
    if (movement.stockCountId !== null) {
      countMovementIds.set(
        `${movement.stockCountId}|${movement.productId}`,
        Number(result.lastInsertRowid),
      );
    }
  }
  rowsWritten += data.movements.length;

  const insertSupplyMovement = sqlite.prepare(
    `INSERT INTO supply_stock_movements (stock_location, branch_id, supply_item_id, type,
       quantity_delta, reason, distribution_id, user_id, idempotency_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, ?)`,
  );
  for (const movement of data.supplyMovements) {
    insertSupplyMovement.run(
      movement.stockLocation,
      movement.branchId,
      movement.supplyItemId,
      movement.type,
      movement.quantityDelta,
      movement.reason,
      movement.distributionId,
      movement.userId,
      movement.createdAt,
    );
  }
  rowsWritten += data.supplyMovements.length;

  // Last of the stock tables: a line points at the adjustment its confirmation produced.
  const insertCountLine = sqlite.prepare(
    `INSERT INTO stock_count_lines (stock_count_id, product_id, counted_quantity,
       recorded_quantity, variance, decision, movement_id, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const count of data.stockCounts) {
    for (const line of count.lines) {
      insertCountLine.run(
        count.id,
        line.productId,
        line.countedQuantity,
        line.recordedQuantity,
        line.variance,
        line.decision,
        line.hasMovement ? (countMovementIds.get(`${count.id}|${line.productId}`) ?? null) : null,
        count.submittedAt,
        count.settledAt ?? count.submittedAt,
      );
    }
    rowsWritten += count.lines.length;
  }

  // Cash: the expenses first, because a petty-cash ledger row references the expense that
  // caused it, and the account rows beside them (invariant C).
  const insertPettyCashAccount = sqlite.prepare(
    `INSERT INTO petty_cash_accounts (branch_id, balance_amount, updated_at) VALUES (?, ?, ?)`,
  );
  for (const account of data.pettyCashAccounts) {
    insertPettyCashAccount.run(account.branchId, account.balanceAmount, at);
  }
  rowsWritten += data.pettyCashAccounts.length;

  const insertExpense = sqlite.prepare(
    `INSERT INTO expenses (id, branch_id, business_date, category, amount, source, note, status,
       recorded_by_id, recorded_at, voided_by_id, voided_at, void_reason, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const expense of data.expenses) {
    insertExpense.run(
      expense.id,
      expense.branchId,
      expense.businessDate,
      expense.category,
      expense.amount,
      expense.source,
      expense.note,
      expense.status,
      expense.recordedById,
      expense.recordedAt,
      expense.voidedById,
      expense.voidedAt,
      expense.voidReason,
      expense.recordedAt,
      expense.voidedAt ?? expense.recordedAt,
    );
  }
  rowsWritten += data.expenses.length;

  const insertPettyCashEntry = sqlite.prepare(
    `INSERT INTO petty_cash_entries (branch_id, kind, amount_delta, expense_id, note, user_id,
       idempotency_key, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const entry of data.pettyCashEntries) {
    insertPettyCashEntry.run(
      entry.branchId,
      entry.kind,
      entry.amountDelta,
      entry.expenseId,
      entry.note,
      entry.userId,
      entry.idempotencyKey,
      entry.createdAt,
    );
  }
  rowsWritten += data.pettyCashEntries.length;

  const insertDeposit = sqlite.prepare(
    `INSERT INTO deposits (id, branch_id, business_date, amount, note, status,
       expected_cash_amount, variance_amount, surplus_reason, reject_reason, submitted_by_id,
       submitted_at, decided_by_id, decided_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const deposit of data.deposits) {
    insertDeposit.run(
      deposit.id,
      deposit.branchId,
      deposit.businessDate,
      deposit.amount,
      deposit.note,
      deposit.status,
      deposit.expectedCashAmount,
      deposit.varianceAmount,
      deposit.surplusReason,
      deposit.rejectReason,
      deposit.submittedById,
      deposit.submittedAt,
      deposit.decidedById,
      deposit.decidedAt,
      deposit.submittedAt,
      deposit.decidedAt ?? deposit.submittedAt,
    );
  }
  rowsWritten += data.deposits.length;

  // The claims come after the sales they belong to: `promo_claims.sale_id` is a foreign
  // key to them, and a claim exists only as part of a stored sale (FR-56).
  const insertPromoClaim = sqlite.prepare(
    `INSERT INTO promo_claims (promo_id, branch_id, sale_id, user_id, discount_amount,
       created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
  );
  for (const claim of data.promoClaims) {
    insertPromoClaim.run(
      claim.promoId,
      claim.branchId,
      claim.saleId,
      claim.userId,
      claim.discountAmount,
      claim.createdAt,
    );
  }
  rowsWritten += data.promoClaims.length;

  // People. `attendance_records` has no image column and never will (FR-54, NFR-15), and
  // `staff_notes` carries its read state as the pair the CHECK ties together (FR-52).
  const insertAttendance = sqlite.prepare(
    `INSERT INTO attendance_records (id, branch_id, staff_user_id, business_date, kind,
       recorded_at, photo_marker, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const record of data.attendance) {
    insertAttendance.run(
      record.id,
      record.branchId,
      record.staffUserId,
      record.businessDate,
      record.kind,
      record.recordedAt,
      record.photoMarker,
      record.recordedAt,
    );
  }
  rowsWritten += data.attendance.length;

  const insertNote = sqlite.prepare(
    `INSERT INTO staff_notes (id, branch_id, author_user_id, body, read_by_id, read_at,
       created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const note of data.notes) {
    insertNote.run(
      note.id,
      note.branchId,
      note.authorUserId,
      note.body,
      note.readById,
      note.readAt,
      note.createdAt,
      note.readAt ?? note.createdAt,
    );
  }
  rowsWritten += data.notes.length;

  // The simulated WhatsApp outbox. `status` is the literal `not_sent`: its CHECK admits no
  // other value, so not even the seed can record a message as sent (ADR 0009).
  const insertOutboxMessage = sqlite.prepare(
    `INSERT INTO message_outbox (event, branch_id, recipient_role, recipient_label, locale,
       message_text, status, reference_kind, reference_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 'not_sent', ?, ?, ?)`,
  );
  for (const message of data.messages) {
    insertOutboxMessage.run(
      message.event,
      message.branchId,
      message.recipientRole,
      message.recipientLabel,
      message.locale,
      message.messageText,
      message.referenceKind,
      message.referenceId,
      message.createdAt,
    );
  }
  rowsWritten += data.messages.length;

  const insertActivity = sqlite.prepare(
    `INSERT INTO activity_log (actor_user_id, actor_role, branch_id, action, record_kind,
       record_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  );
  for (const entry of data.activity) {
    insertActivity.run(
      entry.actorUserId,
      entry.actorRole,
      entry.branchId,
      entry.action,
      entry.recordKind,
      entry.recordId,
      entry.createdAt,
    );
  }
  rowsWritten += data.activity.length;

  return rowsWritten;
}

export type SequenceHighWaterMark = {
  branchId: string;
  businessDate: string;
  lastValue: number;
};

const sequenceKey = (branchId: string, businessDate: string) => `${branchId}|${businessDate}`;

/**
 * The high-water marks as they stand, read **before** the reset empties anything (ADR 0011).
 *
 * `sale_sequences.branch_id` is `ON DELETE RESTRICT` and the reset rewrites `branches`, so the
 * rows cannot simply stay: they are carried in memory across the delete and written back
 * raised, which has exactly the effect ADR 0011 asks for.
 */
export function readSaleSequences(sqlite: SqliteConnection): SequenceHighWaterMark[] {
  return sqlite
    .prepare(
      `SELECT branch_id AS branchId, business_date AS businessDate, last_value AS lastValue
         FROM sale_sequences`,
    )
    .all() as SequenceHighWaterMark[];
}

/**
 * The transaction-number counter is **raised, never restored**: a number is then never issued
 * to two different sales, even across reset cycles. A mark is kept when its branch still
 * exists and its business date is still inside the seeded window; anything older is dropped.
 */
export function writeSaleSequences(
  sqlite: SqliteConnection,
  data: SeedData,
  previous: SequenceHighWaterMark[],
): number {
  const at = data.generatedFor.getTime();
  const branchIds = new Set(data.branches.map((branch) => branch.id));
  const dates = data.sequences.map((sequence) => sequence.businessDate);
  const oldest = dates.length > 0 ? dates.reduce((a, b) => (a < b ? a : b)) : null;

  const marks = new Map<string, SequenceHighWaterMark>();
  for (const mark of previous) {
    const inWindow = oldest === null || mark.businessDate >= oldest;
    if (branchIds.has(mark.branchId) && inWindow) {
      marks.set(sequenceKey(mark.branchId, mark.businessDate), mark);
    }
  }
  for (const sequence of data.sequences) {
    const key = sequenceKey(sequence.branchId, sequence.businessDate);
    const existing = marks.get(key);
    marks.set(key, {
      ...sequence,
      lastValue: Math.max(existing?.lastValue ?? 0, sequence.lastValue),
    });
  }

  const insert = sqlite.prepare(
    `INSERT INTO sale_sequences (branch_id, business_date, last_value, updated_at)
     VALUES (?, ?, ?, ?)`,
  );
  for (const mark of marks.values()) {
    insert.run(mark.branchId, mark.businessDate, mark.lastValue, at);
  }
  return marks.size;
}
