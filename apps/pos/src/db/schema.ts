/**
 * The SQLite schema — revision 2 (multi-branch).
 *
 * Specification: `docs/products/pos/03-architecture.md` section 6 (6.1 conventions, 6.2 the
 * thirty-two tables, 6.3 indexes, 6.4 rules and triggers). Reader's guide and the decisions
 * this file had to make where section 6 was brief: `apps/pos/docs/database.md`.
 *
 * Three things to know before editing:
 *
 * 1. SQLite stores any value in any column, so every money and quantity column carries
 *    `typeof(col) = 'integer'` folded into its range CHECK.
 * 2. Triggers are not expressible in the Drizzle schema. They live in the hand-written
 *    migration `drizzle/0001_r2_triggers.sql` and are listed in `docs/database.md`.
 * 3. The central supply store is NOT a row in `branches`. It is the literal `'central'` in
 *    `stock_location` on the two supply tables, with a nullable `branch_id` beside it that
 *    carries the real foreign key (ADR 0008).
 */
import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';

/* -------------------------------------------------------------------------- */
/* Column and CHECK helpers                                                   */
/* -------------------------------------------------------------------------- */

/** An instant: epoch milliseconds, UTC. */
const instant = (name: string) => integer(name, { mode: 'timestamp_ms' });
/** A boolean: 0 or 1, with a CHECK on every use. */
const flag = (name: string) => integer(name, { mode: 'boolean' });

/** Numbers must be inlined in DDL: an interpolated value would become a bound parameter. */
const literal = (value: number) => sql.raw(String(value));

const isInteger = (column: AnySQLiteColumn) => sql`typeof(${column}) = 'integer'`;

/** An integer column inside an inclusive range. The range check also rejects 1.5 and '3'. */
const intRange = (column: AnySQLiteColumn, min: number, max: number) =>
  sql`${isInteger(column)} AND ${column} BETWEEN ${literal(min)} AND ${literal(max)}`;

/**
 * The same for a column that may be NULL. Both nullable helpers parenthesise themselves:
 * SQLite binds AND tighter than OR, so an unbracketed `x IS NULL OR …` inside a longer AND
 * chain would make every other clause unreachable whenever the column is NULL.
 */
const nullableIntRange = (column: AnySQLiteColumn, min: number, max: number) =>
  sql`(${column} IS NULL OR (${intRange(column, min, max)}))`;

const isBoolean = (column: AnySQLiteColumn) => sql`${column} IN (0, 1)`;

const oneOf = (column: AnySQLiteColumn, values: readonly string[]) =>
  sql`${column} IN (${sql.raw(values.map((value) => `'${value}'`).join(', '))})`;

const nullableOneOf = (column: AnySQLiteColumn, values: readonly string[]) =>
  sql`(${column} IS NULL OR ${oneOf(column, values)})`;

const textLength = (column: AnySQLiteColumn, min: number, max: number) =>
  sql`length(${column}) BETWEEN ${literal(min)} AND ${literal(max)}`;

/** `YYYY-MM-DD` in WIB, computed by `domain/time.businessDateOf` and stored. */
const isBusinessDate = (column: AnySQLiteColumn) =>
  sql`${column} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'`;

/** `snake_case` identifier of an action, record kind or event, enumerated in `domain/`. */
const isIdentifier = (column: AnySQLiteColumn, max: number) =>
  sql`${textLength(column, 3, max)} AND ${column} NOT GLOB '*[^a-z_]*'`;

/* -------------------------------------------------------------------------- */
/* Shared limits (architecture 6.2)                                           */
/* -------------------------------------------------------------------------- */

/** Price, HPP, unit cost, one line, one promo rule in rupiah. */
const MAX_UNIT_MONEY = 10_000_000;
/** A balance: the stock-entry ceiling (99.999) is in the service, this is the backstop. */
const MAX_BALANCE = 99_999_999;
/** One movement or one counted quantity. */
const MAX_MOVEMENT = 9_999;
/** A payment, a deposit, a petty-cash balance. */
const MAX_PAYMENT = 100_000_000;
/** One expense, one petty-cash movement. */
const MAX_EXPENSE = 50_000_000;
/** Low-stock thresholds and sort orders. */
const MAX_SMALL_COUNT = 9_999;

/* -------------------------------------------------------------------------- */
/* Enumerations                                                               */
/* -------------------------------------------------------------------------- */

const roles = ['owner', 'staff'] as const;
const locales = ['id', 'en'] as const;
const supplyUnits = ['gram', 'millilitre', 'piece', 'pack'] as const;
const hppSources = ['manual', 'recipe'] as const;
const productMovementTypes = ['stock_in', 'adjustment', 'sale', 'void'] as const;
const supplyMovementTypes = [
  'stock_in',
  'adjustment',
  'distribution_out',
  'distribution_in',
] as const;
const adjustmentReasons = ['stock_count', 'damaged', 'lost', 'other'] as const;
const distributionDirections = ['to_branch', 'to_central'] as const;
const stockCountStatuses = ['pending', 'settled'] as const;
const stockCountDecisions = ['pending', 'confirmed', 'rejected'] as const;
const saleStatuses = ['completed', 'void'] as const;
const discountTypes = ['percent', 'amount'] as const;
const paymentMethods = ['cash', 'qris_sim'] as const;
const voidReasons = [
  'wrong_item',
  'wrong_quantity',
  'customer_cancelled',
  'test_transaction',
] as const;
const expenseCategories = [
  'ingredients',
  'packaging',
  'transport',
  'utilities',
  'repairs',
  'staff_meal',
  'other',
] as const;
const expenseSources = ['till', 'petty_cash'] as const;
const expenseStatuses = ['recorded', 'void'] as const;
const pettyCashKinds = ['top_up', 'expense', 'expense_void'] as const;
const depositStatuses = ['submitted', 'confirmed', 'rejected'] as const;
const depositRejectReasons = ['short', 'surplus', 'wrong_date', 'duplicate', 'other'] as const;
const attendanceKinds = ['clock_in', 'clock_out'] as const;
const photoMarkers = ['foto_simulasi', 'tanpa_foto'] as const;
const promoRuleTypes = ['percent', 'amount'] as const;
/** The seven simulated WhatsApp events (architecture 10.4). */
const outboxEvents = [
  'deposit_submitted',
  'deposit_decided',
  'daily_closing',
  'stock_variance_submitted',
  'transaction_voided',
  'promo_limit_reached',
  'no_clock_in',
] as const;
/** The fourteen capped areas (architecture 10.3). One `visitor_counters` row each. */
const counterAreas = [
  'sales',
  'stock_entries',
  'products',
  'categories',
  'branches',
  'staff_accounts',
  'expenses',
  'deposits',
  'attendance',
  'notes',
  'promos',
  'promo_claims',
  'supply_items',
  'stock_counts',
] as const;
const resetTriggers = ['boot', 'schedule'] as const;
const resetOutcomes = ['running', 'succeeded', 'failed'] as const;

/** `'central'` or a branch id. Declared here so the service and the seed share the literal. */
export const CENTRAL_STOCK_LOCATION = 'central';

/* ========================================================================== */
/* Identity and configuration                                                 */
/* ========================================================================== */

/** One row. Business-wide settings only; tax is per branch (ADR 0008). */
export const shopSettings = sqliteTable(
  'shop_settings',
  {
    id: integer('id').primaryKey(),
    businessName: text('business_name').notNull(),
    city: text('city').notNull(),
    timezone: text('timezone').notNull(),
    currency: text('currency').notNull(),
    lowStockDefault: integer('low_stock_default').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    check('shop_settings_single_row_check', sql`${table.id} = 1`),
    check('shop_settings_business_name_check', textLength(table.businessName, 2, 60)),
    check('shop_settings_city_check', textLength(table.city, 2, 60)),
    check('shop_settings_timezone_check', sql`${table.timezone} = 'Asia/Jakarta'`),
    check('shop_settings_currency_check', sql`${table.currency} = 'IDR'`),
    check(
      'shop_settings_low_stock_default_check',
      intRange(table.lowStockDefault, 0, MAX_SMALL_COUNT),
    ),
  ],
);

/** The branches of the one business. The central supply store is not a row here. */
export const branches = sqliteTable(
  'branches',
  {
    id: text('id').primaryKey(),
    code: text('code').notNull(),
    name: text('name').notNull(),
    city: text('city').notNull(),
    isActive: flag('is_active').notNull(),
    isProtected: flag('is_protected').notNull(),
    taxEnabled: flag('tax_enabled').notNull(),
    taxRatePercent: integer('tax_rate_percent').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('branches_code_unique').on(table.code),
    uniqueIndex('branches_name_unique').on(sql`${table.name} COLLATE NOCASE`),
    check(
      'branches_code_check',
      sql`${textLength(table.code, 2, 8)} AND ${table.code} = upper(${table.code}) AND ${table.code} NOT GLOB '*[^A-Z0-9]*' AND ${table.code} <> 'CENTRAL'`,
    ),
    check('branches_name_check', textLength(table.name, 2, 60)),
    check('branches_city_check', textLength(table.city, 2, 60)),
    check('branches_is_active_check', isBoolean(table.isActive)),
    check('branches_is_protected_check', isBoolean(table.isProtected)),
    check('branches_tax_enabled_check', isBoolean(table.taxEnabled)),
    check('branches_tax_rate_check', intRange(table.taxRatePercent, 1, 25)),
  ],
);

/** The owner and the branch staff. Exactly one owner (partial unique index). */
export const users = sqliteTable(
  'users',
  {
    id: text('id').primaryKey(),
    signInName: text('sign_in_name').notNull(),
    displayName: text('display_name').notNull(),
    role: text('role', { enum: roles }).notNull(),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'restrict' }),
    isActive: flag('is_active').notNull(),
    isProtected: flag('is_protected').notNull(),
    passwordHash: text('password_hash').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('users_sign_in_name_unique').on(sql`${table.signInName} COLLATE NOCASE`),
    // The WHERE clause of a partial index cannot qualify its column, so it is written raw.
    uniqueIndex('users_single_owner_unique')
      .on(table.role)
      .where(sql`role = 'owner'`),
    index('users_branch_id_index').on(table.branchId),
    check(
      'users_sign_in_name_check',
      sql`${textLength(table.signInName, 3, 120)} AND ${table.signInName} = lower(${table.signInName}) AND ${table.signInName} NOT GLOB '* *'`,
    ),
    check('users_display_name_check', textLength(table.displayName, 2, 60)),
    check('users_role_check', oneOf(table.role, roles)),
    check('users_branch_check', sql`(${table.role} = 'owner') = (${table.branchId} IS NULL)`),
    check('users_is_active_check', isBoolean(table.isActive)),
    check('users_is_protected_check', isBoolean(table.isProtected)),
    check('users_password_hash_check', textLength(table.passwordHash, 20, 200)),
  ],
);

export const categories = sqliteTable(
  'categories',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    sortOrder: integer('sort_order').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('categories_name_unique').on(sql`${table.name} COLLATE NOCASE`),
    check('categories_name_check', textLength(table.name, 2, 30)),
    check('categories_sort_order_check', intRange(table.sortOrder, 0, MAX_SMALL_COUNT)),
  ],
);

/**
 * The catalogue. One price and one HPP for the whole business (ADR 0008); only stock and the
 * tax setting are per branch. `stock_on_hand` is gone: branch stock is `product_stock`.
 *
 * `hpp_amount` is cost: only `features/reports` and `features/catalog` may select it (§4 rule 7).
 */
export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    sku: text('sku').notNull(),
    name: text('name').notNull(),
    categoryId: text('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    priceAmount: integer('price_amount').notNull(),
    hppAmount: integer('hpp_amount').notNull(),
    hppSource: text('hpp_source', { enum: hppSources }).notNull(),
    currency: text('currency').notNull(),
    trackStock: flag('track_stock').notNull(),
    lowStockThreshold: integer('low_stock_threshold'),
    isActive: flag('is_active').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('products_sku_unique').on(table.sku),
    index('products_category_id_index').on(table.categoryId),
    check(
      'products_sku_check',
      sql`${textLength(table.sku, 3, 20)} AND ${table.sku} = upper(${table.sku}) AND ${table.sku} NOT GLOB '*[^A-Z0-9-]*'`,
    ),
    check('products_name_check', textLength(table.name, 2, 60)),
    check('products_price_check', intRange(table.priceAmount, 0, MAX_UNIT_MONEY)),
    check('products_hpp_check', intRange(table.hppAmount, 0, MAX_UNIT_MONEY)),
    check('products_hpp_source_check', oneOf(table.hppSource, hppSources)),
    check('products_currency_check', sql`${table.currency} = 'IDR'`),
    check('products_track_stock_check', isBoolean(table.trackStock)),
    check(
      'products_low_stock_threshold_check',
      sql`(${table.trackStock} = 1 AND ${intRange(table.lowStockThreshold, 0, MAX_SMALL_COUNT)}) OR (${table.trackStock} = 0 AND ${table.lowStockThreshold} IS NULL)`,
    ),
    check('products_is_active_check', isBoolean(table.isActive)),
  ],
);

/** Ingredients and packaging. Held centrally and at branches, never sold directly. */
export const supplyItems = sqliteTable(
  'supply_items',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    unit: text('unit', { enum: supplyUnits }).notNull(),
    costPerUnitAmount: integer('cost_per_unit_amount').notNull(),
    lowStockThreshold: integer('low_stock_threshold').notNull(),
    isActive: flag('is_active').notNull(),
    currency: text('currency').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('supply_items_name_unique').on(sql`${table.name} COLLATE NOCASE`),
    check('supply_items_name_check', textLength(table.name, 2, 60)),
    check('supply_items_unit_check', oneOf(table.unit, supplyUnits)),
    check('supply_items_cost_check', intRange(table.costPerUnitAmount, 0, MAX_UNIT_MONEY)),
    check(
      'supply_items_low_stock_threshold_check',
      intRange(table.lowStockThreshold, 0, MAX_SMALL_COUNT),
    ),
    check('supply_items_is_active_check', isBoolean(table.isActive)),
    check('supply_items_currency_check', sql`${table.currency} = 'IDR'`),
  ],
);

/**
 * How much of a supply item one unit of a product consumes. When a product's
 * `hpp_source = 'recipe'`, the service recomputes `products.hpp_amount` from these rows and
 * writes it, so the sale path reads one column and never joins a recipe (architecture 6.4).
 */
export const recipeComponents = sqliteTable(
  'recipe_components',
  {
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    supplyItemId: text('supply_item_id')
      .notNull()
      .references(() => supplyItems.id, { onDelete: 'restrict' }),
    quantityPerUnit: integer('quantity_per_unit').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.productId, table.supplyItemId] }),
    index('recipe_components_supply_item_id_index').on(table.supplyItemId),
    check('recipe_components_quantity_check', intRange(table.quantityPerUnit, 1, MAX_SMALL_COUNT)),
  ],
);

/* ========================================================================== */
/* Stock: products per branch                                                 */
/* ========================================================================== */

/**
 * One branch's balance of one tracked product: a maintained balance beside
 * `product_stock_movements`. A row exists for every (branch, tracked product) pair and is
 * created eagerly when either side is created, so the guarded decrement is a plain UPDATE
 * (architecture 6.4 "Balance rows", 6.5).
 */
export const productStock = sqliteTable(
  'product_stock',
  {
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    quantityOnHand: integer('quantity_on_hand').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.branchId, table.productId] }),
    index('product_stock_product_id_index').on(table.productId),
    check('product_stock_quantity_check', intRange(table.quantityOnHand, 0, MAX_BALANCE)),
  ],
);

/** The branch product ledger. Append-only; `id` order is ledger order. */
export const productStockMovements = sqliteTable(
  'product_stock_movements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    type: text('type', { enum: productMovementTypes }).notNull(),
    quantityDelta: integer('quantity_delta').notNull(),
    reason: text('reason', { enum: adjustmentReasons }),
    saleId: text('sale_id').references(() => sales.id, { onDelete: 'restrict' }),
    stockCountId: text('stock_count_id').references(() => stockCounts.id, {
      onDelete: 'restrict',
    }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    idempotencyKey: text('idempotency_key'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('product_stock_movements_branch_product_id_index').on(
      table.branchId,
      table.productId,
      table.id,
    ),
    index('product_stock_movements_product_id_index').on(table.productId),
    index('product_stock_movements_stock_count_id_index').on(table.stockCountId),
    uniqueIndex('product_stock_movements_sale_product_type_unique').on(
      table.saleId,
      table.productId,
      table.type,
    ),
    uniqueIndex('product_stock_movements_idempotency_key_unique').on(table.idempotencyKey),
    check('product_stock_movements_type_check', oneOf(table.type, productMovementTypes)),
    check(
      'product_stock_movements_quantity_delta_check',
      sql`${intRange(table.quantityDelta, -MAX_MOVEMENT, MAX_MOVEMENT)} AND ${table.quantityDelta} <> 0`,
    ),
    check(
      'product_stock_movements_reason_check',
      sql`${nullableOneOf(table.reason, adjustmentReasons)} AND (${table.type} = 'adjustment') = (${table.reason} IS NOT NULL)`,
    ),
    check(
      'product_stock_movements_sale_reference_check',
      sql`(${table.type} IN ('sale', 'void')) = (${table.saleId} IS NOT NULL)`,
    ),
    check(
      'product_stock_movements_stock_count_reference_check',
      sql`${table.stockCountId} IS NULL OR (${table.type} = 'adjustment' AND ${table.reason} = 'stock_count')`,
    ),
    check(
      'product_stock_movements_direction_check',
      sql`(${table.type} <> 'stock_in' OR ${table.quantityDelta} > 0) AND (${table.type} <> 'sale' OR ${table.quantityDelta} < 0) AND (${table.type} <> 'void' OR ${table.quantityDelta} > 0)`,
    ),
    check(
      'product_stock_movements_idempotency_key_check',
      sql`${table.idempotencyKey} IS NULL OR ${textLength(table.idempotencyKey, 8, 64)}`,
    ),
  ],
);

/* ========================================================================== */
/* Stock: supplies, centrally and per branch                                  */
/* ========================================================================== */

/**
 * One stock location's balance of one supply item. `stock_location` is the literal
 * `'central'` or a branch id; `branch_id` mirrors it and carries the foreign key, so the
 * central store needs no row in `branches` (ADR 0008).
 */
export const supplyStock = sqliteTable(
  'supply_stock',
  {
    stockLocation: text('stock_location').notNull(),
    supplyItemId: text('supply_item_id')
      .notNull()
      .references(() => supplyItems.id, { onDelete: 'restrict' }),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'restrict' }),
    quantityOnHand: integer('quantity_on_hand').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.stockLocation, table.supplyItemId] }),
    index('supply_stock_supply_item_id_index').on(table.supplyItemId),
    check(
      'supply_stock_location_check',
      sql`${textLength(table.stockLocation, 2, 64)} AND (${table.stockLocation} = 'central') = (${table.branchId} IS NULL) AND (${table.branchId} IS NULL OR ${table.stockLocation} = ${table.branchId})`,
    ),
    check('supply_stock_quantity_check', intRange(table.quantityOnHand, 0, MAX_BALANCE)),
  ],
);

/** The supply ledger, one per location. Append-only; `id` order is ledger order. */
export const supplyStockMovements = sqliteTable(
  'supply_stock_movements',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    stockLocation: text('stock_location').notNull(),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'restrict' }),
    supplyItemId: text('supply_item_id')
      .notNull()
      .references(() => supplyItems.id, { onDelete: 'restrict' }),
    type: text('type', { enum: supplyMovementTypes }).notNull(),
    quantityDelta: integer('quantity_delta').notNull(),
    reason: text('reason', { enum: adjustmentReasons }),
    distributionId: text('distribution_id').references(() => distributions.id, {
      onDelete: 'restrict',
    }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    idempotencyKey: text('idempotency_key'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('supply_stock_movements_location_item_id_index').on(
      table.stockLocation,
      table.supplyItemId,
      table.id,
    ),
    index('supply_stock_movements_supply_item_id_index').on(table.supplyItemId),
    index('supply_stock_movements_distribution_id_index').on(table.distributionId),
    uniqueIndex('supply_stock_movements_idempotency_key_unique').on(table.idempotencyKey),
    check(
      'supply_stock_movements_location_check',
      sql`${textLength(table.stockLocation, 2, 64)} AND (${table.stockLocation} = 'central') = (${table.branchId} IS NULL) AND (${table.branchId} IS NULL OR ${table.stockLocation} = ${table.branchId})`,
    ),
    check('supply_stock_movements_type_check', oneOf(table.type, supplyMovementTypes)),
    check(
      'supply_stock_movements_quantity_delta_check',
      sql`${intRange(table.quantityDelta, -MAX_MOVEMENT, MAX_MOVEMENT)} AND ${table.quantityDelta} <> 0`,
    ),
    check(
      'supply_stock_movements_reason_check',
      sql`${nullableOneOf(table.reason, adjustmentReasons)} AND (${table.type} = 'adjustment') = (${table.reason} IS NOT NULL)`,
    ),
    check(
      'supply_stock_movements_distribution_reference_check',
      sql`(${table.type} IN ('distribution_out', 'distribution_in')) = (${table.distributionId} IS NOT NULL)`,
    ),
    check(
      'supply_stock_movements_direction_check',
      sql`(${table.type} <> 'stock_in' OR ${table.quantityDelta} > 0) AND (${table.type} <> 'distribution_out' OR ${table.quantityDelta} < 0) AND (${table.type} <> 'distribution_in' OR ${table.quantityDelta} > 0)`,
    ),
    check(
      'supply_stock_movements_idempotency_key_check',
      sql`${table.idempotencyKey} IS NULL OR ${textLength(table.idempotencyKey, 8, 64)}`,
    ),
  ],
);

/** One movement of supplies between the central store and one branch, in either direction. */
export const distributions = sqliteTable(
  'distributions',
  {
    id: text('id').primaryKey(),
    direction: text('direction', { enum: distributionDirections }).notNull(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    createdById: text('created_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    check('distributions_direction_check', oneOf(table.direction, distributionDirections)),
  ],
);

export const distributionLines = sqliteTable(
  'distribution_lines',
  {
    id: integer('id').primaryKey(),
    distributionId: text('distribution_id')
      .notNull()
      .references(() => distributions.id, { onDelete: 'restrict' }),
    supplyItemId: text('supply_item_id')
      .notNull()
      .references(() => supplyItems.id, { onDelete: 'restrict' }),
    quantity: integer('quantity').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('distribution_lines_distribution_item_unique').on(
      table.distributionId,
      table.supplyItemId,
    ),
    index('distribution_lines_supply_item_id_index').on(table.supplyItemId),
    check('distribution_lines_quantity_check', intRange(table.quantity, 1, MAX_MOVEMENT)),
  ],
);

/* ========================================================================== */
/* Stock: the daily count                                                     */
/* ========================================================================== */

/**
 * One branch's physical count for one business date. Submitting changes no balance; the
 * owner's decision per line is what produces an adjustment movement (FR-47).
 */
export const stockCounts = sqliteTable(
  'stock_counts',
  {
    id: text('id').primaryKey(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    status: text('status', { enum: stockCountStatuses }).notNull(),
    submittedById: text('submitted_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    submittedAt: instant('submitted_at').notNull(),
    settledById: text('settled_by_id').references(() => users.id, { onDelete: 'restrict' }),
    settledAt: instant('settled_at'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('stock_counts_branch_date_pending_unique')
      .on(table.branchId, table.businessDate)
      .where(sql`status = 'pending'`),
    index('stock_counts_status_business_date_index').on(table.status, table.businessDate),
    check('stock_counts_business_date_check', isBusinessDate(table.businessDate)),
    check('stock_counts_status_check', oneOf(table.status, stockCountStatuses)),
    check(
      'stock_counts_settled_check',
      sql`(${table.status} = 'settled') = (${table.settledById} IS NOT NULL) AND (${table.status} = 'settled') = (${table.settledAt} IS NOT NULL)`,
    ),
  ],
);

/**
 * One counted product in one count. `variance` is stored and tied to its two inputs by a
 * CHECK. A confirmed line with a non-zero variance carries exactly one adjustment movement;
 * a line counted as expected carries none (see `docs/database.md`, "Decisions").
 */
export const stockCountLines = sqliteTable(
  'stock_count_lines',
  {
    id: integer('id').primaryKey(),
    stockCountId: text('stock_count_id')
      .notNull()
      .references(() => stockCounts.id, { onDelete: 'restrict' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    countedQuantity: integer('counted_quantity').notNull(),
    recordedQuantity: integer('recorded_quantity').notNull(),
    variance: integer('variance').notNull(),
    decision: text('decision', { enum: stockCountDecisions }).notNull(),
    movementId: integer('movement_id').references(() => productStockMovements.id, {
      onDelete: 'restrict',
    }),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('stock_count_lines_count_product_unique').on(table.stockCountId, table.productId),
    index('stock_count_lines_product_id_index').on(table.productId),
    index('stock_count_lines_movement_id_index').on(table.movementId),
    check(
      'stock_count_lines_counted_quantity_check',
      intRange(table.countedQuantity, 0, MAX_MOVEMENT),
    ),
    check(
      'stock_count_lines_recorded_quantity_check',
      intRange(table.recordedQuantity, 0, MAX_BALANCE),
    ),
    check(
      'stock_count_lines_variance_check',
      sql`${isInteger(table.variance)} AND ${table.variance} = ${table.countedQuantity} - ${table.recordedQuantity}`,
    ),
    check('stock_count_lines_decision_check', oneOf(table.decision, stockCountDecisions)),
    check(
      'stock_count_lines_movement_check',
      sql`(${table.decision} = 'confirmed' AND ${table.variance} <> 0) = (${table.movementId} IS NOT NULL)`,
    ),
  ],
);

/* ========================================================================== */
/* Sales                                                                      */
/* ========================================================================== */

/**
 * One completed sale at one branch. Every stored figure is final: the only permitted change
 * is `completed → void`, enforced by `sales_only_void_transition`.
 */
export const sales = sqliteTable(
  'sales',
  {
    id: text('id').primaryKey(),
    saleNumber: text('sale_number').notNull(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    completedAt: instant('completed_at').notNull(),
    completedById: text('completed_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    status: text('status', { enum: saleStatuses }).notNull(),
    subtotalAmount: integer('subtotal_amount').notNull(),
    discountType: text('discount_type', { enum: discountTypes }),
    discountValue: integer('discount_value'),
    discountAmount: integer('discount_amount').notNull(),
    promoId: text('promo_id').references(() => promos.id, { onDelete: 'restrict' }),
    promoDiscountAmount: integer('promo_discount_amount').notNull(),
    taxRatePercent: integer('tax_rate_percent'),
    taxAmount: integer('tax_amount').notNull(),
    totalAmount: integer('total_amount').notNull(),
    currency: text('currency').notNull(),
    paymentMethod: text('payment_method', { enum: paymentMethods }).notNull(),
    amountReceived: integer('amount_received').notNull(),
    changeAmount: integer('change_amount').notNull(),
    voidedAt: instant('voided_at'),
    voidedById: text('voided_by_id').references(() => users.id, { onDelete: 'restrict' }),
    voidReason: text('void_reason', { enum: voidReasons }),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('sales_sale_number_unique').on(table.saleNumber),
    index('sales_branch_date_completed_at_index').on(
      table.branchId,
      table.businessDate,
      table.completedAt,
    ),
    index('sales_business_date_branch_index').on(table.businessDate, table.branchId),
    index('sales_promo_id_index').on(table.promoId),
    // CODE-YYMMDD-NNNN: 2–8 code characters, the WIB business date, four or more digits.
    check(
      'sales_sale_number_check',
      sql`${textLength(table.saleNumber, 14, 21)} AND ${table.saleNumber} NOT GLOB '*[^A-Z0-9-]*' AND ${table.saleNumber} GLOB '*-[0-9][0-9][0-9][0-9][0-9][0-9]-[0-9][0-9][0-9][0-9]*'`,
    ),
    check('sales_business_date_check', isBusinessDate(table.businessDate)),
    check('sales_status_check', oneOf(table.status, saleStatuses)),
    check('sales_subtotal_check', intRange(table.subtotalAmount, 0, MAX_PAYMENT)),
    check(
      'sales_discount_check',
      sql`(${table.discountType} IS NULL AND ${table.discountValue} IS NULL) OR (${table.discountType} = 'percent' AND ${intRange(table.discountValue, 1, 100)}) OR (${table.discountType} = 'amount' AND ${intRange(table.discountValue, 1, MAX_UNIT_MONEY)})`,
    ),
    check(
      'sales_discount_amount_check',
      sql`${intRange(table.discountAmount, 0, MAX_PAYMENT)} AND ${table.discountAmount} <= ${table.subtotalAmount} AND (${table.discountType} IS NOT NULL OR ${table.discountAmount} = 0)`,
    ),
    // FR-7: a manual discount or a promo, never both.
    check(
      'sales_promo_check',
      sql`${intRange(table.promoDiscountAmount, 0, MAX_PAYMENT)} AND ${table.promoDiscountAmount} <= ${table.subtotalAmount} AND (${table.promoId} IS NOT NULL OR ${table.promoDiscountAmount} = 0) AND (${table.discountAmount} = 0 OR ${table.promoDiscountAmount} = 0) AND (${table.promoId} IS NULL OR ${table.discountType} IS NULL)`,
    ),
    check(
      'sales_tax_check',
      sql`(${nullableIntRange(table.taxRatePercent, 1, 25)}) AND ${intRange(table.taxAmount, 0, MAX_PAYMENT)} AND (${table.taxRatePercent} IS NOT NULL OR ${table.taxAmount} = 0)`,
    ),
    check(
      'sales_total_check',
      sql`${isInteger(table.totalAmount)} AND ${table.totalAmount} = ${table.subtotalAmount} - ${table.discountAmount} - ${table.promoDiscountAmount} + ${table.taxAmount}`,
    ),
    check('sales_currency_check', sql`${table.currency} = 'IDR'`),
    check(
      'sales_payment_check',
      sql`${oneOf(table.paymentMethod, paymentMethods)} AND ${intRange(table.amountReceived, 0, MAX_PAYMENT)} AND ${table.amountReceived} >= ${table.totalAmount} AND ${intRange(table.changeAmount, 0, MAX_PAYMENT)} AND ${table.changeAmount} = ${table.amountReceived} - ${table.totalAmount} AND (${table.paymentMethod} = 'cash' OR ${table.amountReceived} = ${table.totalAmount}) AND (${table.totalAmount} > 0 OR (${table.paymentMethod} = 'cash' AND ${table.amountReceived} = 0))`,
    ),
    check(
      'sales_void_check',
      sql`${nullableOneOf(table.voidReason, voidReasons)} AND (${table.status} = 'void') = (${table.voidedAt} IS NOT NULL) AND (${table.status} = 'void') = (${table.voidedById} IS NOT NULL) AND (${table.status} = 'void') = (${table.voidReason} IS NOT NULL)`,
    ),
  ],
);

/**
 * One line of a sale: a snapshot of what was sold, including `hpp_amount`, the cost in force
 * at completion. A later price or cost change can therefore never move a stored figure
 * (FR-42). Cost of goods for any report is `SUM(hpp_amount * quantity)` over these rows.
 */
export const saleItems = sqliteTable(
  'sale_items',
  {
    id: integer('id').primaryKey(),
    saleId: text('sale_id')
      .notNull()
      .references(() => sales.id, { onDelete: 'restrict' }),
    lineNumber: integer('line_number').notNull(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productName: text('product_name').notNull(),
    productSku: text('product_sku').notNull(),
    categoryName: text('category_name').notNull(),
    unitPriceAmount: integer('unit_price_amount').notNull(),
    hppAmount: integer('hpp_amount').notNull(),
    quantity: integer('quantity').notNull(),
    lineTotalAmount: integer('line_total_amount').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('sale_items_sale_product_unique').on(table.saleId, table.productId),
    uniqueIndex('sale_items_sale_line_number_unique').on(table.saleId, table.lineNumber),
    index('sale_items_product_id_index').on(table.productId),
    check('sale_items_line_number_check', intRange(table.lineNumber, 1, 50)),
    check('sale_items_product_name_check', textLength(table.productName, 2, 60)),
    check('sale_items_unit_price_check', intRange(table.unitPriceAmount, 0, MAX_UNIT_MONEY)),
    check('sale_items_hpp_check', intRange(table.hppAmount, 0, MAX_UNIT_MONEY)),
    check('sale_items_quantity_check', intRange(table.quantity, 1, 99)),
    check(
      'sale_items_line_total_check',
      sql`${isInteger(table.lineTotalAmount)} AND ${table.lineTotalAmount} = ${table.unitPriceAmount} * ${table.quantity}`,
    ),
  ],
);

/**
 * The transaction-number counter, one row per branch and business date (ADR 0011).
 *
 * The hourly reset RAISES `last_value` to `MAX(last_value, seeded_count)`; it never restores
 * it. That is what stops a number being issued twice across reset cycles.
 */
export const saleSequences = sqliteTable(
  'sale_sequences',
  {
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    lastValue: integer('last_value').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.branchId, table.businessDate] }),
    check('sale_sequences_business_date_check', isBusinessDate(table.businessDate)),
    check('sale_sequences_last_value_check', intRange(table.lastValue, 1, 99_999)),
  ],
);

/* ========================================================================== */
/* Cash                                                                       */
/* ========================================================================== */

/** One expense at one branch, paid from the till or from petty cash. */
export const expenses = sqliteTable(
  'expenses',
  {
    id: text('id').primaryKey(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    category: text('category', { enum: expenseCategories }).notNull(),
    amount: integer('amount').notNull(),
    source: text('source', { enum: expenseSources }).notNull(),
    note: text('note').notNull(),
    status: text('status', { enum: expenseStatuses }).notNull(),
    recordedById: text('recorded_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    recordedAt: instant('recorded_at').notNull(),
    voidedById: text('voided_by_id').references(() => users.id, { onDelete: 'restrict' }),
    voidedAt: instant('voided_at'),
    voidReason: text('void_reason'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    index('expenses_branch_business_date_index').on(table.branchId, table.businessDate),
    index('expenses_business_date_index').on(table.businessDate),
    check('expenses_business_date_check', isBusinessDate(table.businessDate)),
    check('expenses_category_check', oneOf(table.category, expenseCategories)),
    check('expenses_amount_check', intRange(table.amount, 1, MAX_EXPENSE)),
    check('expenses_source_check', oneOf(table.source, expenseSources)),
    check('expenses_note_check', textLength(table.note, 0, 200)),
    check('expenses_status_check', oneOf(table.status, expenseStatuses)),
    check(
      'expenses_void_check',
      sql`(${table.status} = 'void') = (${table.voidedById} IS NOT NULL) AND (${table.status} = 'void') = (${table.voidedAt} IS NOT NULL) AND (${table.status} = 'void') = (${table.voidReason} IS NOT NULL) AND (${table.voidReason} IS NULL OR ${textLength(table.voidReason, 3, 200)})`,
    ),
  ],
);

/** One petty-cash balance per branch: a maintained balance beside `petty_cash_entries`. */
export const pettyCashAccounts = sqliteTable(
  'petty_cash_accounts',
  {
    branchId: text('branch_id')
      .primaryKey()
      .references(() => branches.id, { onDelete: 'restrict' }),
    balanceAmount: integer('balance_amount').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    check('petty_cash_accounts_balance_check', intRange(table.balanceAmount, 0, MAX_PAYMENT)),
  ],
);

/**
 * The petty-cash ledger. `amount_delta` is signed. A top-up carries the client's request id
 * in `idempotency_key`; an entry caused by an expense is made idempotent by
 * UNIQUE (`expense_id`, `kind`) instead.
 */
export const pettyCashEntries = sqliteTable(
  'petty_cash_entries',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    kind: text('kind', { enum: pettyCashKinds }).notNull(),
    amountDelta: integer('amount_delta').notNull(),
    expenseId: text('expense_id').references(() => expenses.id, { onDelete: 'restrict' }),
    note: text('note').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    idempotencyKey: text('idempotency_key'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('petty_cash_entries_branch_id_index').on(table.branchId, table.id),
    uniqueIndex('petty_cash_entries_expense_kind_unique').on(table.expenseId, table.kind),
    uniqueIndex('petty_cash_entries_idempotency_key_unique').on(table.idempotencyKey),
    check('petty_cash_entries_kind_check', oneOf(table.kind, pettyCashKinds)),
    check(
      'petty_cash_entries_amount_delta_check',
      sql`${intRange(table.amountDelta, -MAX_EXPENSE, MAX_EXPENSE)} AND ${table.amountDelta} <> 0 AND (${table.kind} <> 'top_up' OR ${table.amountDelta} > 0) AND (${table.kind} <> 'expense' OR ${table.amountDelta} < 0) AND (${table.kind} <> 'expense_void' OR ${table.amountDelta} > 0)`,
    ),
    check(
      'petty_cash_entries_expense_check',
      sql`(${table.kind} = 'top_up') = (${table.expenseId} IS NULL)`,
    ),
    check(
      'petty_cash_entries_idempotency_key_check',
      sql`(${table.kind} = 'top_up') = (${table.idempotencyKey} IS NOT NULL) AND (${table.idempotencyKey} IS NULL OR ${textLength(table.idempotencyKey, 8, 64)})`,
    ),
    check('petty_cash_entries_note_check', textLength(table.note, 0, 200)),
  ],
);

/**
 * One cash deposit for one branch and business date. `expected_cash_amount` is the snapshot
 * of what the FR-50 arithmetic said when the deposit was submitted; `variance_amount` is
 * tied to it by a CHECK. Both may be negative.
 */
export const deposits = sqliteTable(
  'deposits',
  {
    id: text('id').primaryKey(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    amount: integer('amount').notNull(),
    note: text('note').notNull(),
    status: text('status', { enum: depositStatuses }).notNull(),
    expectedCashAmount: integer('expected_cash_amount').notNull(),
    varianceAmount: integer('variance_amount').notNull(),
    surplusReason: text('surplus_reason'),
    rejectReason: text('reject_reason', { enum: depositRejectReasons }),
    submittedById: text('submitted_by_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    submittedAt: instant('submitted_at').notNull(),
    decidedById: text('decided_by_id').references(() => users.id, { onDelete: 'restrict' }),
    decidedAt: instant('decided_at'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('deposits_branch_date_live_unique')
      .on(table.branchId, table.businessDate)
      .where(sql`status <> 'rejected'`),
    index('deposits_status_business_date_index').on(table.status, table.businessDate),
    check('deposits_business_date_check', isBusinessDate(table.businessDate)),
    check('deposits_amount_check', intRange(table.amount, 0, MAX_PAYMENT)),
    check('deposits_note_check', textLength(table.note, 0, 200)),
    check('deposits_status_check', oneOf(table.status, depositStatuses)),
    check(
      'deposits_expected_cash_check',
      intRange(table.expectedCashAmount, -MAX_PAYMENT, MAX_PAYMENT),
    ),
    check(
      'deposits_variance_check',
      sql`${isInteger(table.varianceAmount)} AND ${table.varianceAmount} = ${table.amount} - ${table.expectedCashAmount}`,
    ),
    check(
      'deposits_surplus_reason_check',
      sql`${table.surplusReason} IS NULL OR ${textLength(table.surplusReason, 3, 200)}`,
    ),
    check(
      'deposits_decision_check',
      sql`${nullableOneOf(table.rejectReason, depositRejectReasons)} AND (${table.status} = 'rejected') = (${table.rejectReason} IS NOT NULL) AND (${table.status} <> 'submitted') = (${table.decidedById} IS NOT NULL) AND (${table.status} <> 'submitted') = (${table.decidedAt} IS NOT NULL)`,
    ),
  ],
);

/* ========================================================================== */
/* People                                                                     */
/* ========================================================================== */

/**
 * One clock-in or clock-out. There is no image column, by design: the camera preview never
 * leaves the device and `photo_marker` records only whether the simulation ran (FR-54,
 * NFR-15, ADR 0009). No column in this schema can hold an image or a telephone number.
 */
export const attendanceRecords = sqliteTable(
  'attendance_records',
  {
    id: text('id').primaryKey(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    staffUserId: text('staff_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    businessDate: text('business_date').notNull(),
    kind: text('kind', { enum: attendanceKinds }).notNull(),
    recordedAt: instant('recorded_at').notNull(),
    photoMarker: text('photo_marker', { enum: photoMarkers }).notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('attendance_records_staff_date_kind_unique').on(
      table.staffUserId,
      table.businessDate,
      table.kind,
    ),
    index('attendance_records_branch_business_date_index').on(table.branchId, table.businessDate),
    check('attendance_records_business_date_check', isBusinessDate(table.businessDate)),
    check('attendance_records_kind_check', oneOf(table.kind, attendanceKinds)),
    check('attendance_records_photo_marker_check', oneOf(table.photoMarker, photoMarkers)),
  ],
);

/** A note from branch staff to the owner. Marked read once, by the owner. */
export const staffNotes = sqliteTable(
  'staff_notes',
  {
    id: text('id').primaryKey(),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    authorUserId: text('author_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    body: text('body').notNull(),
    readById: text('read_by_id').references(() => users.id, { onDelete: 'restrict' }),
    readAt: instant('read_at'),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    index('staff_notes_branch_created_at_index').on(table.branchId, table.createdAt),
    index('staff_notes_unread_created_at_index')
      .on(table.createdAt)
      .where(sql`read_at IS NULL`),
    check('staff_notes_body_check', textLength(table.body, 10, 500)),
    check('staff_notes_read_check', sql`(${table.readById} IS NULL) = (${table.readAt} IS NULL)`),
  ],
);

/* ========================================================================== */
/* Promotions                                                                 */
/* ========================================================================== */

export const promos = sqliteTable(
  'promos',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    terms: text('terms').notNull(),
    ruleType: text('rule_type', { enum: promoRuleTypes }).notNull(),
    ruleValue: integer('rule_value').notNull(),
    startsOn: text('starts_on').notNull(),
    endsOn: text('ends_on').notNull(),
    maxClaims: integer('max_claims').notNull(),
    isActive: flag('is_active').notNull(),
    createdAt: instant('created_at').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    uniqueIndex('promos_name_unique').on(sql`${table.name} COLLATE NOCASE`),
    check('promos_name_check', textLength(table.name, 2, 60)),
    check('promos_terms_check', textLength(table.terms, 10, 500)),
    check('promos_rule_type_check', oneOf(table.ruleType, promoRuleTypes)),
    check(
      'promos_rule_value_check',
      sql`(${table.ruleType} = 'percent' AND ${intRange(table.ruleValue, 1, 100)}) OR (${table.ruleType} = 'amount' AND ${intRange(table.ruleValue, 1, MAX_UNIT_MONEY)})`,
    ),
    check(
      'promos_period_check',
      sql`${isBusinessDate(table.startsOn)} AND ${isBusinessDate(table.endsOn)} AND ${table.endsOn} >= ${table.startsOn}`,
    ),
    check('promos_max_claims_check', intRange(table.maxClaims, 1, MAX_SMALL_COUNT)),
    check('promos_is_active_check', isBoolean(table.isActive)),
  ],
);

/** Which branches a promo applies to. Rewritten as a set when a claim-free promo is edited. */
export const promoBranches = sqliteTable(
  'promo_branches',
  {
    promoId: text('promo_id')
      .notNull()
      .references(() => promos.id, { onDelete: 'restrict' }),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
  },
  (table) => [primaryKey({ columns: [table.promoId, table.branchId] })],
);

/**
 * One claim of one promo, which exists only as part of a stored sale (FR-56). A void leaves
 * the claim in place with its discount: the claim happened.
 */
export const promoClaims = sqliteTable(
  'promo_claims',
  {
    id: integer('id').primaryKey(),
    promoId: text('promo_id')
      .notNull()
      .references(() => promos.id, { onDelete: 'restrict' }),
    branchId: text('branch_id')
      .notNull()
      .references(() => branches.id, { onDelete: 'restrict' }),
    saleId: text('sale_id')
      .notNull()
      .references(() => sales.id, { onDelete: 'restrict' }),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    discountAmount: integer('discount_amount').notNull(),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    uniqueIndex('promo_claims_sale_id_unique').on(table.saleId),
    index('promo_claims_promo_branch_index').on(table.promoId, table.branchId),
    check('promo_claims_discount_check', intRange(table.discountAmount, 0, MAX_UNIT_MONEY)),
  ],
);

/* ========================================================================== */
/* Governance: activity log and the simulated outbox                          */
/* ========================================================================== */

/**
 * One entry per state-changing request (FR-61). `branch_id` is NULL for an action on the
 * business as a whole or on the central store. `action` and `record_kind` are enumerated in
 * `domain/activity.ts` rather than in a CHECK, so a new action needs no migration; the CHECK
 * only fixes their shape.
 */
export const activityLog = sqliteTable(
  'activity_log',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    actorUserId: text('actor_user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    actorRole: text('actor_role', { enum: roles }).notNull(),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'restrict' }),
    action: text('action').notNull(),
    recordKind: text('record_kind').notNull(),
    recordId: text('record_id'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('activity_log_branch_id_index').on(table.branchId, table.id),
    index('activity_log_created_at_index').on(table.createdAt),
    check('activity_log_actor_role_check', oneOf(table.actorRole, roles)),
    check('activity_log_action_check', isIdentifier(table.action, 60)),
    check('activity_log_record_kind_check', isIdentifier(table.recordKind, 40)),
    check(
      'activity_log_record_id_check',
      sql`${table.recordId} IS NULL OR ${textLength(table.recordId, 1, 64)}`,
    ),
  ],
);

/**
 * The simulated WhatsApp outbox (ADR 0009). `status` admits exactly one value, `not_sent`:
 * the schema is incapable of recording a send, and no endpoint can create or read a row.
 *
 * `recipient_label` holds a role and a branch name. The CHECK forbids six consecutive
 * digits, so no telephone number can be stored here however the application is configured
 * (NFR-7), while a branch name such as "Cabang 2" is still accepted.
 */
export const messageOutbox = sqliteTable(
  'message_outbox',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    event: text('event', { enum: outboxEvents }).notNull(),
    branchId: text('branch_id').references(() => branches.id, { onDelete: 'restrict' }),
    recipientRole: text('recipient_role', { enum: roles }).notNull(),
    recipientLabel: text('recipient_label').notNull(),
    locale: text('locale', { enum: locales }).notNull(),
    messageText: text('message_text').notNull(),
    status: text('status').notNull(),
    referenceKind: text('reference_kind').notNull(),
    referenceId: text('reference_id'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    index('message_outbox_branch_id_index').on(table.branchId, table.id),
    check('message_outbox_event_check', oneOf(table.event, outboxEvents)),
    check('message_outbox_recipient_role_check', oneOf(table.recipientRole, roles)),
    check(
      'message_outbox_recipient_label_check',
      sql`${textLength(table.recipientLabel, 2, 80)} AND ${table.recipientLabel} NOT GLOB '*[0-9][0-9][0-9][0-9][0-9][0-9]*'`,
    ),
    check('message_outbox_locale_check', oneOf(table.locale, locales)),
    check('message_outbox_message_text_check', textLength(table.messageText, 10, 1000)),
    check('message_outbox_status_check', sql`${table.status} = 'not_sent'`),
    check('message_outbox_reference_kind_check', isIdentifier(table.referenceKind, 40)),
    check(
      'message_outbox_reference_id_check',
      sql`${table.referenceId} IS NULL OR ${textLength(table.referenceId, 1, 64)}`,
    ),
  ],
);

/* ========================================================================== */
/* Demo state                                                                 */
/* ========================================================================== */

/**
 * One row per capped area (architecture 10.3). The rows and their caps are created by the
 * baseline migrations; the reset sets `used_count` back to 0 and must never delete a row
 * (a trigger refuses it). `CHECK (used_count <= cap_count)` is the backstop behind the
 * service's own check.
 */
export const visitorCounters = sqliteTable(
  'visitor_counters',
  {
    area: text('area', { enum: counterAreas }).primaryKey(),
    usedCount: integer('used_count').notNull(),
    capCount: integer('cap_count').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    check('visitor_counters_area_check', oneOf(table.area, counterAreas)),
    check('visitor_counters_cap_count_check', intRange(table.capCount, 1, 10_000)),
    check(
      'visitor_counters_used_count_check',
      sql`${isInteger(table.usedCount)} AND ${table.usedCount} BETWEEN 0 AND ${table.capCount}`,
    ),
  ],
);

/** One row: where the demo cycle stands. The source of the reset's delete bypass. */
export const demoState = sqliteTable(
  'demo_state',
  {
    id: integer('id').primaryKey(),
    lastResetAt: instant('last_reset_at').notNull(),
    resetInProgress: flag('reset_in_progress').notNull(),
    updatedAt: instant('updated_at').notNull(),
  },
  (table) => [
    check('demo_state_single_row_check', sql`${table.id} = 1`),
    check('demo_state_reset_in_progress_check', isBoolean(table.resetInProgress)),
  ],
);

/** One row per reset run. Not resettable; trimmed to the newest 200 rows by the reset. */
export const resetRuns = sqliteTable(
  'reset_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    trigger: text('trigger', { enum: resetTriggers }).notNull(),
    boundaryAt: instant('boundary_at').notNull(),
    startedAt: instant('started_at').notNull(),
    finishedAt: instant('finished_at'),
    outcome: text('outcome', { enum: resetOutcomes }).notNull(),
    durationMs: integer('duration_ms'),
    rowsWritten: integer('rows_written'),
    errorMessage: text('error_message'),
    createdAt: instant('created_at').notNull(),
  },
  (table) => [
    check('reset_runs_trigger_check', oneOf(table.trigger, resetTriggers)),
    check('reset_runs_outcome_check', oneOf(table.outcome, resetOutcomes)),
  ],
);
