/**
 * The activity log's vocabulary (FR-61). The value lists live here rather than in a CHECK, so
 * a new action needs no migration; the column's CHECK only fixes the shape (lowercase letters
 * and underscores, 3–60 characters).
 *
 * Slice 1 holds the actions its features can perform. A later slice appends its own.
 */
export const ACTIVITY_ACTIONS = [
  'sale_completed',
  'sale_voided',
  'branch_created',
  'branch_updated',
  'branch_deleted',
  'staff_account_created',
  'staff_account_updated',
  'product_created',
  'product_updated',
  'category_created',
  'category_renamed',
  'category_deleted',
  'stock_in_recorded',
  'stock_adjusted',
  'settings_updated',
  // Slice 2: supplies, recipes and the daily count.
  'supply_item_created',
  'supply_item_updated',
  'supply_stock_in_recorded',
  'supply_stock_adjusted',
  'distribution_created',
  'recipe_updated',
  'stock_count_submitted',
  'stock_count_settled',
  // Slice 3: expenses, petty cash and deposits.
  'expense_recorded',
  'expense_updated',
  'expense_voided',
  'petty_cash_topped_up',
  'deposit_submitted',
  'deposit_decided',
  // Slice 4: attendance and staff notes.
  'attendance_recorded',
  'staff_note_written',
  'staff_note_read',
  // Slice 5: promos. A claim has no action of its own — it is part of the sale, and
  // `sale_completed` is that sale's one entry (architecture 6.6 step 7, NFR-14).
  'promo_created',
  'promo_updated',
  'promo_deactivated',
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

export const ACTIVITY_RECORD_KINDS = [
  'sale',
  'branch',
  'staff_account',
  'product',
  'category',
  'product_stock_movement',
  'shop_settings',
  'supply_item',
  'supply_stock_movement',
  'distribution',
  'recipe',
  'stock_count',
  'expense',
  'petty_cash_entry',
  'deposit',
  'attendance_record',
  'staff_note',
  'promo',
] as const;
export type ActivityRecordKind = (typeof ACTIVITY_RECORD_KINDS)[number];

/**
 * Which actions carry `branch_id = NULL`. An entry about branch administration must not name
 * the branch it created: every foreign key is `ON DELETE RESTRICT` and `activity_log` is
 * append-only, so naming it would make deleting that branch impossible forever
 * (`apps/pos/docs/database.md`, "Rules not in the DDL", rule 3).
 */
export const BUSINESS_WIDE_ACTIONS: readonly ActivityAction[] = [
  'branch_created',
  'branch_updated',
  'branch_deleted',
  'staff_account_created',
  'staff_account_updated',
  'product_created',
  'product_updated',
  'category_created',
  'category_renamed',
  'category_deleted',
  'settings_updated',
  // A supply item, a recipe and a cost are business-wide: price and cost are not per branch.
  'supply_item_created',
  'supply_item_updated',
  'recipe_updated',
  // A promo spans one or more branches, so no single branch owns the entry (FR-55).
  'promo_created',
  'promo_updated',
  'promo_deactivated',
];

export function isBusinessWideAction(action: ActivityAction): boolean {
  return BUSINESS_WIDE_ACTIONS.includes(action);
}
