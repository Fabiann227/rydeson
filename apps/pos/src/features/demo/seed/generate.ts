import { ACTIVITY_ACTIONS, type ActivityAction, type ActivityRecordKind } from '@/domain/activity';
import { formatTransactionNumber } from '@/domain/branch';
import { calculateSale, quickCashAmounts, VOID_REASONS } from '@/domain/sale';
import type { Discount, PaymentMethod, VoidReason } from '@/domain/sale';
import type { AdjustmentReason, StockMovementType } from '@/domain/stock';
import {
  addDays,
  businessDateBounds,
  businessDateOf,
  DAY_MS,
  HISTORY_DAYS,
  HOUR_MS,
  type BusinessDate,
} from '@/domain/time';
import { DEMO_ACCOUNT_LIST, DEMO_OWNER } from '@/features/auth/demo-accounts';
import { seededPasswordHashes } from '@/features/auth/service';
import { SEED_BRANCHES, type SeedBranch } from './branches';
import {
  SEED_ADJUSTMENTS,
  SEED_CATEGORIES,
  SEED_COST_CHANGES,
  SEED_PRODUCTS,
  SEED_SHOP,
  SEED_TRACKED_PRODUCTS,
  seededHppOn,
  type SeedCategory,
  type SeedProduct,
} from './catalog';
import {
  planCash,
  takingsKey,
  type CashTakingsIndex,
  type SeedDeposit,
  type SeedExpense,
  type SeedOutboxMessage,
  type SeedPettyCashEntry,
} from './plan-cash';
import { planPeople, type SeedAttendanceRecord, type SeedStaffNote } from './plan-people';
import {
  planPromos,
  type SeedPromo,
  type SeedPromoBranch,
  type SeedPromoClaim,
} from './plan-promos';
import { fillCountQuantities, planStockCounts, type SeedStockCount } from './plan-counts';
import { planStockIns } from './plan-stock';
import {
  planSupply,
  type SeedDistribution,
  type SeedSupplyMovement,
  type SupplyPlan,
} from './plan-supply';
import {
  SEED_RECIPES,
  SEED_SUPPLY_ITEMS,
  type SeedRecipeComponent,
  type SeedSupplyItem,
} from './supplies';
import { createRandom, type Random } from './random';
import { deterministicUuid } from './random';

/**
 * DEMO DATA generator. Pure and deterministic for a given boundary apart from the bcrypt
 * hashes, which are computed once per process: no I/O, no clock, no `Math.random`. A past
 * business date always regenerates the same sales at the same branch, because each
 * (branch, date) pair draws from a generator seeded with its own string.
 */
export type SeedUser = {
  id: string;
  signInName: string;
  displayName: string;
  role: 'owner' | 'staff';
  branchId: string | null;
  isActive: boolean;
  passwordHash: string;
};

export type SeedSaleItem = {
  lineNumber: number;
  product: SeedProduct;
  /** The HPP in force on the sale's business date (FR-42). */
  hppAmount: number;
  quantity: number;
  lineTotalAmount: number;
};

export type SeedSale = {
  id: string;
  saleNumber: string;
  branchId: string;
  businessDate: BusinessDate;
  completedAt: number;
  completedById: string;
  status: 'completed' | 'void';
  subtotalAmount: number;
  discount: Discount | null;
  discountAmount: number;
  /** FR-7: set only on a sale that claimed a promo, and then `discount` is null. */
  promoId: string | null;
  promoDiscountAmount: number;
  taxRatePercent: number | null;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  amountReceived: number;
  changeAmount: number;
  voidedAt: number | null;
  voidedById: string | null;
  voidReason: VoidReason | null;
  items: SeedSaleItem[];
};

export type SeedMovement = {
  branchId: string;
  productId: string;
  type: StockMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  saleId: string | null;
  /** Set only on the adjustment a confirmed count variance produced (FR-47). */
  stockCountId: string | null;
  userId: string;
  createdAt: number;
};

export type SeedActivity = {
  actorUserId: string;
  actorRole: 'owner' | 'staff';
  branchId: string | null;
  action: ActivityAction;
  recordKind: ActivityRecordKind;
  recordId: string | null;
  createdAt: number;
};

export type SeedData = {
  /** The instant the data represents: the reset boundary. */
  generatedFor: Date;
  shop: typeof SEED_SHOP;
  branches: SeedBranch[];
  users: SeedUser[];
  categories: SeedCategory[];
  products: SeedProduct[];
  /** One row per (branch, tracked product) pair, at the balance the ledger lands on. */
  productStock: { branchId: string; productId: string; quantityOnHand: number }[];
  /** In completion order within each business date. */
  sales: SeedSale[];
  sequences: { branchId: string; businessDate: BusinessDate; lastValue: number }[];
  /** In ledger order. */
  movements: SeedMovement[];
  /** Ingredients and packaging (FR-45) and the recipes that derive a cost (FR-43). */
  supplyItems: SeedSupplyItem[];
  recipeComponents: SeedRecipeComponent[];
  /** One row per (location, item) pair, at the balance its own ledger lands on. */
  supplyStock: SupplyPlan['balances'];
  supplyMovements: SeedSupplyMovement[];
  distributions: SeedDistribution[];
  /** Daily counts, oldest first; the newest of each pending branch awaits the owner. */
  stockCounts: SeedStockCount[];
  /** Expenses, the petty-cash ledger and its balances, and the deposits (FR-48 to FR-51). */
  expenses: SeedExpense[];
  pettyCashEntries: SeedPettyCashEntry[];
  pettyCashAccounts: { branchId: string; balanceAmount: number }[];
  deposits: SeedDeposit[];
  /** Clock-ins and clock-outs, oldest first. No row carries an image (FR-54, NFR-15). */
  /**
   * Promos, the branches each applies to, and the claims recorded against them (FR-55,
   * FR-56). A claim always belongs to one of the sales above, which carries its promo id and
   * the discount it gave instead of a transaction discount (FR-7).
   */
  promos: SeedPromo[];
  promoBranches: SeedPromoBranch[];
  promoClaims: SeedPromoClaim[];
  attendance: SeedAttendanceRecord[];
  /** The branches' notes to the owner, oldest first; the newest of each stays unread. */
  notes: SeedStaffNote[];
  /**
   * The simulated WhatsApp outbox: `daily_closing`, the two deposit events and the one
   * `no_clock_in` (ADR 0009). The last two kinds are seed-only.
   */
  messages: SeedOutboxMessage[];
  activity: SeedActivity[];
};

export type SeedOptions = {
  /** Complete business dates before today. Tests use a small number for speed. */
  historyDays?: number;
};

const OPENING_HOUR = 7;
const CLOSING_HOUR = 22;
const SELLABLE_PRODUCTS = SEED_PRODUCTS.filter((product) => product.salesWeight > 0);

/** Peaks around 07.00–09.00 and 16.00–19.00 WIB over a 07.00–22.00 day. */
function pickMillisecondOfDay(random: Random): number {
  const draw = random.next();
  const [fromHour, toHour] =
    draw < 0.3 ? [7, 9] : draw < 0.65 ? [16, 19] : [OPENING_HOUR, CLOSING_HOUR];
  return fromHour * HOUR_MS + Math.floor(random.next() * (toHour - fromHour) * HOUR_MS);
}

function pickLines(random: Random): { product: SeedProduct; quantity: number }[] {
  const lineCount = random.weighted([1, 2, 3, 4], [45, 30, 17, 8]);
  const remaining = [...SELLABLE_PRODUCTS];
  const lines: { product: SeedProduct; quantity: number }[] = [];
  for (let index = 0; index < lineCount; index += 1) {
    const product = random.weighted(
      remaining,
      remaining.map((candidate) => candidate.salesWeight),
    );
    remaining.splice(remaining.indexOf(product), 1);
    lines.push({ product, quantity: random.weighted([1, 2, 3], [70, 22, 8]) });
  }
  return lines;
}

/** About 1 sale in 10 carries a discount. */
function pickDiscount(random: Random, subtotalAmount: number): Discount | null {
  if (random.next() >= 0.1) {
    return null;
  }
  const amount = random.pick([2_000, 5_000]);
  if (random.next() < 0.5 && amount <= subtotalAmount) {
    return { type: 'amount', value: amount };
  }
  return { type: 'percent', value: random.pick([5, 10, 15, 20]) };
}

type CostChangeIndex = Map<string, { changedOn: BusinessDate; previousHpp: number }>;

function costChangeIndex(today: BusinessDate): CostChangeIndex {
  return new Map(
    SEED_COST_CHANGES.map((change) => [
      change.sku,
      { changedOn: addDays(today, -change.daysAgo), previousHpp: change.previousHpp },
    ]),
  );
}

/**
 * The full, deterministic list of one branch's sales on one business date, in completion
 * order. Weekends are busier; the figures stay inside the 40–90 band of architecture 11.1.
 */
export function generateDaySales(
  branch: SeedBranch,
  staffUserId: string,
  businessDate: BusinessDate,
  costChanges: CostChangeIndex,
): SeedSale[] {
  const random = createRandom(`sales:${branch.code}:${businessDate}`);
  const dayStart = businessDateBounds(businessDate).start.getTime();
  const weekday = new Date(`${businessDate}T00:00:00Z`).getUTCDay();
  const isWeekend = weekday === 0 || weekday === 6;
  const saleCount = isWeekend ? random.integer(60, 90) : random.integer(40, 65);
  const tax = { enabled: branch.taxEnabled, ratePercent: branch.taxRatePercent };

  const drafts = Array.from({ length: saleCount }, (_, index) => {
    const completedAt = dayStart + pickMillisecondOfDay(random);
    const lines = pickLines(random);
    const subtotalAmount = lines.reduce(
      (sum, line) => sum + line.product.priceAmount * line.quantity,
      0,
    );
    const discount = pickDiscount(random, subtotalAmount);
    const totals = calculateSale({
      lines: lines.map((line) => ({
        unitPriceAmount: line.product.priceAmount,
        quantity: line.quantity,
      })),
      reduction: discount ? { kind: 'discount', discount } : null,
      tax,
    });
    // Roughly 55% cash, 45% QRIS (simulasi).
    const paysCash = random.next() < 0.55;
    const amountReceived = paysCash
      ? random.pick(quickCashAmounts(totals.totalAmount))
      : totals.totalAmount;
    // About 1 sale in 100 is voided a few minutes after it was made.
    const isVoid = random.next() < 0.01;
    const voidDelayMs = random.integer(2, 15) * 60_000;
    const voidReason = random.pick(VOID_REASONS);
    return {
      index,
      completedAt,
      lines,
      discount,
      totals,
      paymentMethod: (paysCash ? 'cash' : 'qris_sim') as PaymentMethod,
      amountReceived,
      voidedAt: isVoid ? completedAt + voidDelayMs : null,
      voidReason,
    };
  });

  drafts.sort((a, b) => a.completedAt - b.completedAt || a.index - b.index);

  return drafts.map((draft, position) => {
    const sequence = position + 1;
    return {
      id: deterministicUuid(`sale:${branch.code}:${businessDate}:${sequence}`),
      saleNumber: formatTransactionNumber(branch.code, businessDate, sequence),
      branchId: branch.id,
      businessDate,
      completedAt: draft.completedAt,
      completedById: staffUserId,
      status: draft.voidedAt === null ? ('completed' as const) : ('void' as const),
      subtotalAmount: draft.totals.subtotalAmount,
      discount: draft.discount,
      discountAmount: draft.totals.discountAmount,
      // A promo claim is planned later, from the finished list of sales (`plan-promos.ts`).
      promoId: null,
      promoDiscountAmount: 0,
      taxRatePercent: draft.totals.taxRatePercent,
      taxAmount: draft.totals.taxAmount,
      totalAmount: draft.totals.totalAmount,
      paymentMethod: draft.paymentMethod,
      amountReceived: draft.amountReceived,
      changeAmount: draft.amountReceived - draft.totals.totalAmount,
      voidedAt: draft.voidedAt,
      voidedById: draft.voidedAt === null ? null : DEMO_OWNER.id,
      voidReason: draft.voidedAt === null ? null : draft.voidReason,
      items: draft.lines.map((line, lineIndex) => ({
        lineNumber: lineIndex + 1,
        product: line.product,
        hppAmount: seededHppOn(line.product, businessDate, costChanges),
        quantity: line.quantity,
        lineTotalAmount: draft.totals.lineTotals[lineIndex],
      })),
    };
  });
}

/** Today's sales are the prefix, by time, of the date's full list (PRD section 10). */
function upTo(sales: SeedSale[], now: number): SeedSale[] {
  return sales
    .filter((sale) => sale.completedAt <= now)
    .map((sale) =>
      // A void that has not happened yet at `now` leaves the sale completed for the moment.
      sale.voidedAt !== null && sale.voidedAt > now
        ? {
            ...sale,
            status: 'completed' as const,
            voidedAt: null,
            voidedById: null,
            voidReason: null,
          }
        : sale,
    );
}

function saleMovements(sales: SeedSale[]): SeedMovement[] {
  const movements: SeedMovement[] = [];
  for (const sale of sales) {
    for (const item of sale.items) {
      if (!item.product.trackStock) {
        continue;
      }
      movements.push({
        branchId: sale.branchId,
        productId: item.product.id,
        type: 'sale',
        quantityDelta: -item.quantity,
        reason: null,
        saleId: sale.id,
        stockCountId: null,
        userId: sale.completedById,
        createdAt: sale.completedAt,
      });
      if (sale.voidedAt !== null && sale.voidedById !== null) {
        movements.push({
          branchId: sale.branchId,
          productId: item.product.id,
          type: 'void',
          quantityDelta: item.quantity,
          reason: null,
          saleId: sale.id,
          stockCountId: null,
          userId: sale.voidedById,
          createdAt: sale.voidedAt,
        });
      }
    }
  }
  return movements;
}

function adjustmentMovements(today: BusinessDate, windowStart: number): SeedMovement[] {
  const productsBySku = new Map(SEED_PRODUCTS.map((product) => [product.sku, product]));
  const branchesByCode = new Map(SEED_BRANCHES.map((branch) => [branch.code, branch]));
  return SEED_ADJUSTMENTS.flatMap((adjustment) => {
    const product = productsBySku.get(adjustment.sku);
    const branch = branchesByCode.get(adjustment.branchCode);
    if (!product || !branch) {
      return [];
    }
    // After closing, 21.30 WIB.
    const dayStart = businessDateBounds(addDays(today, -adjustment.daysAgo)).start.getTime();
    const createdAt = dayStart + 21.5 * HOUR_MS;
    if (createdAt < windowStart) {
      return [];
    }
    return [
      {
        branchId: branch.id,
        productId: product.id,
        type: 'adjustment' as const,
        quantityDelta: adjustment.quantityDelta,
        reason: adjustment.reason as AdjustmentReason,
        saleId: null,
        stockCountId: null,
        userId: DEMO_OWNER.id,
        createdAt,
      },
    ];
  });
}

/** Deliveries: one at the start of the window, then every Monday at 06.00 WIB. */
function stockInTimes(windowStart: number, until: number): number[] {
  const times = [windowStart];
  for (let dayStart = windowStart + DAY_MS; dayStart <= until; dayStart += DAY_MS) {
    const isMonday = new Date(dayStart + 12 * HOUR_MS).getUTCDay() === 1;
    const deliveryAt = dayStart + 6 * HOUR_MS;
    if (isMonday && deliveryAt <= until) {
      times.push(deliveryAt);
    }
  }
  return times;
}

/**
 * The balance a (branch, product) pair lands on at the boundary. Deterministic per pair, with
 * about one in twenty at zero and one in five at or below the threshold, so every state of
 * the owner's monitor is visible without a constant table per pair (architecture 11.1).
 */
function targetBalance(branch: SeedBranch, product: SeedProduct): number {
  const random = createRandom(`stock:${branch.code}:${product.sku}`);
  const threshold = product.lowStockThreshold ?? 0;
  const draw = random.next();
  if (draw < 0.05) {
    return 0;
  }
  if (draw < 0.25) {
    return random.integer(Math.max(0, threshold - 3), threshold);
  }
  return threshold + random.integer(3, 25);
}

/**
 * Stock is built backwards from each (branch, product) pair's balance at the boundary, so the
 * ledger is consistent by construction: the seeded sales, voids and adjustments are fixed, and
 * the stock-in quantities are solved to land exactly on the target without ever going below
 * zero (architecture 11.1, invariant P).
 */
function buildLedger(
  events: SeedMovement[],
  branch: SeedBranch,
  windowStart: number,
  until: number,
): { movements: SeedMovement[]; balances: Map<string, number> } {
  const deliveries = stockInTimes(windowStart, until);
  const movements: SeedMovement[] = [];
  const balances = new Map<string, number>();
  const eventsByProduct = new Map<string, SeedMovement[]>();
  for (const event of events) {
    if (event.branchId !== branch.id || event.createdAt < windowStart) {
      continue;
    }
    const list = eventsByProduct.get(event.productId);
    if (list) {
      list.push(event);
    } else {
      eventsByProduct.set(event.productId, [event]);
    }
  }

  for (const product of SEED_TRACKED_PRODUCTS) {
    const target = targetBalance(branch, product);
    const productEvents = (eventsByProduct.get(product.id) ?? []).sort(
      (a, b) => a.createdAt - b.createdAt,
    );
    const buffer = createRandom(`buffer:${branch.code}:${product.sku}`);
    const plan = planStockIns({
      events: productEvents.map((event) => ({ at: event.createdAt, delta: event.quantityDelta })),
      stockInTimes: deliveries,
      finalStock: target,
      bufferBeforeStockIn: () => buffer.integer(2, 6),
    });

    movements.push(...productEvents);
    for (const stockIn of plan.stockIns) {
      movements.push({
        branchId: branch.id,
        productId: product.id,
        type: 'stock_in',
        quantityDelta: stockIn.quantity,
        reason: null,
        saleId: null,
        stockCountId: null,
        userId: DEMO_OWNER.id,
        createdAt: stockIn.at,
      });
    }
    if (plan.correction > 0) {
      movements.push({
        branchId: branch.id,
        productId: product.id,
        type: 'adjustment',
        quantityDelta: -plan.correction,
        reason: 'stock_count',
        saleId: null,
        stockCountId: null,
        userId: DEMO_OWNER.id,
        createdAt: until,
      });
    }
    balances.set(product.id, target);
  }
  return { movements, balances };
}

/** Ledger order is id order: oldest first, deliveries before the sales of the same instant. */
function inLedgerOrder(movements: SeedMovement[]): SeedMovement[] {
  const rank = (movement: SeedMovement) => (movement.type === 'stock_in' ? 0 : 1);
  return movements
    .map((movement, index) => ({ movement, index }))
    .sort(
      (a, b) =>
        a.movement.createdAt - b.movement.createdAt ||
        rank(a.movement) - rank(b.movement) ||
        a.index - b.index,
    )
    .map(({ movement }) => movement);
}

/**
 * The record kind each sampled action names. It is a table and not a rule, because the
 * prefix rule it replaces got nine of them wrong: `supply_item_created`,
 * `distribution_created`, `recipe_updated`, `expense_recorded`, `petty_cash_topped_up`,
 * `deposit_submitted`, `attendance_recorded` and the two `staff_note_*` actions all fell
 * through to `shop_settings`, and the two `stock_count_*` actions were labelled
 * `product_stock_movement`. Nobody noticed until slice 6 built the reader that renders the
 * "Catatan terkait" column, which is the point of building a reader.
 *
 * The mapping matches what each service really appends (`grep -rn "recordKind:" src/features`).
 */
const SEED_RECORD_KINDS: Record<ActivityAction, ActivityRecordKind> = {
  sale_completed: 'sale',
  sale_voided: 'sale',
  branch_created: 'branch',
  branch_updated: 'branch',
  branch_deleted: 'branch',
  staff_account_created: 'staff_account',
  staff_account_updated: 'staff_account',
  product_created: 'product',
  product_updated: 'product',
  category_created: 'category',
  category_renamed: 'category',
  category_deleted: 'category',
  stock_in_recorded: 'product_stock_movement',
  stock_adjusted: 'product_stock_movement',
  settings_updated: 'shop_settings',
  supply_item_created: 'supply_item',
  supply_item_updated: 'supply_item',
  supply_stock_in_recorded: 'supply_stock_movement',
  supply_stock_adjusted: 'supply_stock_movement',
  distribution_created: 'distribution',
  recipe_updated: 'recipe',
  stock_count_submitted: 'stock_count',
  stock_count_settled: 'stock_count',
  expense_recorded: 'expense',
  expense_updated: 'expense',
  expense_voided: 'expense',
  petty_cash_topped_up: 'petty_cash_entry',
  deposit_submitted: 'deposit',
  deposit_decided: 'deposit',
  attendance_recorded: 'attendance_record',
  staff_note_written: 'staff_note',
  staff_note_read: 'staff_note',
  promo_created: 'promo',
  promo_updated: 'promo',
  promo_deactivated: 'promo',
};

/**
 * The sampled actions only a staff account may perform (architecture 8.5, the five staff-only
 * permissions). The branch reports its shelves, hands its cash over, clocks itself in and
 * writes to the owner; the owner does none of them, so none of these may be attributed to
 * the owner in the seed.
 *
 * `expense_recorded` is **not** here: `cash.recordExpense` is held by both roles, and the
 * owner really does record expenses for any branch from Kelola Pengeluaran (FR-48).
 */
const STAFF_ONLY_SEED_ACTIONS: readonly ActivityAction[] = [
  'stock_count_submitted',
  'deposit_submitted',
  'attendance_recorded',
  'staff_note_written',
];

/**
 * Which of those kinds belong to one branch. The rest are either business-wide — in which
 * case `appendActivity` forces `branch_id` to null anyway — or the central store, where a
 * supply movement with no branch is a movement at `stock_location = 'central'`.
 */
const BRANCH_SCOPED_SEED_KINDS: readonly ActivityRecordKind[] = [
  'product_stock_movement',
  'stock_count',
  'expense',
  'petty_cash_entry',
  'deposit',
  'attendance_record',
  'staff_note',
  'distribution',
];

/**
 * The activity log is seeded as a **sample**, not one row per seeded write (architecture 11.1,
 * open issue 6): every action type across the window, dense for the last seven days. FR-61's
 * "one entry per state-changing request" is kept for live requests and verified by NFR-14.
 */
function generateActivity(
  branches: SeedBranch[],
  sales: SeedSale[],
  windowStart: number,
  now: number,
): SeedActivity[] {
  const random = createRandom('activity');
  const entries: SeedActivity[] = [];
  const salesByDay = new Map<string, SeedSale[]>();
  for (const sale of sales) {
    const list = salesByDay.get(sale.businessDate);
    if (list) {
      list.push(sale);
    } else {
      salesByDay.set(sale.businessDate, [sale]);
    }
  }

  const dates = [...salesByDay.keys()].sort();
  const denseFrom = dates.length > 7 ? dates[dates.length - 7] : dates[0];
  for (const businessDate of dates) {
    const daySales = salesByDay.get(businessDate) ?? [];
    // Dense for the last seven dates, a thin sample before them (architecture 11.1).
    const sampleSize = businessDate >= denseFrom ? 14 : 5;
    const picked = new Set<string>();
    for (let index = 0; index < sampleSize && index < daySales.length; index += 1) {
      const sale = daySales[random.integer(0, daySales.length - 1)];
      if (picked.has(sale.id)) {
        continue;
      }
      picked.add(sale.id);
      entries.push({
        actorUserId: sale.completedById,
        actorRole: 'staff',
        branchId: sale.branchId,
        action: sale.status === 'void' ? 'sale_voided' : 'sale_completed',
        recordKind: 'sale',
        recordId: sale.id,
        createdAt: sale.completedAt,
      });
    }
  }

  // One entry per remaining action type, so the owner's log shows every kind of change.
  const ownerActions: { action: ActivityAction; recordKind: ActivityRecordKind }[] =
    ACTIVITY_ACTIONS.filter(
      (action) => action !== 'sale_completed' && action !== 'sale_voided',
    ).map((action) => ({ action, recordKind: SEED_RECORD_KINDS[action] }));
  ownerActions.forEach((entry, index) => {
    const branch = branches[index % branches.length];
    const isBranchScoped = BRANCH_SCOPED_SEED_KINDS.includes(entry.recordKind);
    // The actor has to be a role that may actually perform the action. Five of these are
    // the branch's and not the owner's (architecture 8.5), so attributing them to the owner
    // would seed a row the product refuses to produce — visible from slice 6 on, since the
    // log now names the actor and their role in the same cell.
    const staff = STAFF_ONLY_SEED_ACTIONS.includes(entry.action)
      ? DEMO_ACCOUNT_LIST.find((account) => account.branchCode === branch.code)
      : undefined;
    entries.push({
      actorUserId: staff?.id ?? DEMO_OWNER.id,
      actorRole: staff ? 'staff' : 'owner',
      // A staff-only action always happened at that staff member's branch.
      branchId: staff || isBranchScoped ? branch.id : null,
      action: entry.action,
      recordKind: entry.recordKind,
      recordId: null,
      createdAt: Math.min(now, windowStart + (index + 1) * 6 * HOUR_MS),
    });
  });
  return entries.sort((a, b) => a.createdAt - b.createdAt);
}

const yieldToEventLoop = () => new Promise<void>((resolve) => setImmediate(resolve));

/**
 * Builds the whole dataset for a reset at `now`: the branches and accounts, the catalogue,
 * `historyDays` complete business dates of sales per branch plus today up to `now`, a
 * consistent stock ledger per branch, and the activity-log sample. It yields to the event loop
 * between business dates so requests keep being served while it runs (architecture 11.2).
 */
export async function generateSeed(now: Date, options: SeedOptions = {}): Promise<SeedData> {
  const historyDays = options.historyDays ?? HISTORY_DAYS;
  const today = businessDateOf(now);
  const firstDate = addDays(today, -historyDays);
  const windowStart = businessDateBounds(firstDate).start.getTime() + 6 * HOUR_MS;
  const costChanges = costChangeIndex(today);
  const hashes = await seededPasswordHashes();

  const users: SeedUser[] = DEMO_ACCOUNT_LIST.map((account) => {
    const branch =
      account.branchCode === null
        ? null
        : (SEED_BRANCHES.find((candidate) => candidate.code === account.branchCode) ?? null);
    return {
      id: account.id,
      signInName: account.signInName,
      displayName: account.displayName,
      role: account.role,
      branchId: branch?.id ?? null,
      // A staff account of a deactivated branch is deactivated too (architecture 8.1).
      isActive: branch === null ? true : branch.isActive,
      passwordHash: hashes[account.id],
    };
  });
  const staffByBranchId = new Map(
    users
      .filter((user) => user.role === 'staff' && user.branchId !== null)
      .map((user) => [user.branchId as string, user.id]),
  );

  const sales: SeedSale[] = [];
  const sequences: SeedData['sequences'] = [];
  for (let offset = 0; offset <= historyDays; offset += 1) {
    const businessDate = addDays(firstDate, offset);
    for (const branch of SEED_BRANCHES) {
      const closedOn = branch.closedDaysAgo === null ? null : addDays(today, -branch.closedDaysAgo);
      if (closedOn !== null && businessDate >= closedOn) {
        continue;
      }
      const staffUserId = staffByBranchId.get(branch.id);
      if (!staffUserId) {
        continue;
      }
      const dayList = generateDaySales(branch, staffUserId, businessDate, costChanges);
      const daySales = businessDate === today ? upTo(dayList, now.getTime()) : dayList;
      sales.push(...daySales);
      if (daySales.length > 0) {
        sequences.push({ branchId: branch.id, businessDate, lastValue: daySales.length });
      }
    }
    await yieldToEventLoop();
  }

  const openUntil = (branch: SeedBranch) => {
    const closedOn = branch.closedDaysAgo === null ? null : addDays(today, -branch.closedDaysAgo);
    return closedOn === null
      ? now.getTime()
      : businessDateBounds(closedOn).start.getTime() - HOUR_MS;
  };
  const branchWindows = SEED_BRANCHES.map((branch) => ({
    id: branch.id,
    code: branch.code,
    openUntil: openUntil(branch),
  }));

  /**
   * The counts are planned before the ledger, because a confirmed difference is an ordinary
   * adjustment the stock-in solver has to work around; their quantities are filled in
   * afterwards from the finished ledger (`plan-counts.ts`).
   */
  const countPlan = planStockCounts({
    dates: Array.from({ length: historyDays + 1 }, (_, offset) => addDays(firstDate, offset)),
    today,
    now: now.getTime(),
    ownerId: DEMO_OWNER.id,
    branches: branchWindows,
    staffByBranchId,
    // Not Cabang Dago: the first staff demo account belongs to it, and a visitor signing in
    // there must be able to send today's count rather than meet "already sent".
    pendingBranchCodes: ['BBT', 'ANT'],
  });

  const events = [
    ...saleMovements(sales),
    ...adjustmentMovements(today, windowStart),
    ...countPlan.events.map((event) => ({
      branchId: event.branchId,
      productId: event.productId,
      type: 'adjustment' as const,
      quantityDelta: event.quantityDelta,
      reason: event.reason,
      saleId: null,
      stockCountId: event.stockCountId,
      userId: event.userId,
      createdAt: event.createdAt,
    })),
  ];
  const movements: SeedMovement[] = [];
  const productStock: SeedData['productStock'] = [];
  for (const branch of SEED_BRANCHES) {
    const ledger = buildLedger(events, branch, windowStart, openUntil(branch));
    movements.push(...ledger.movements);
    for (const [productId, quantityOnHand] of ledger.balances) {
      productStock.push({ branchId: branch.id, productId, quantityOnHand });
    }
    await yieldToEventLoop();
  }

  /**
   * The promos and their claims (FR-55, FR-56), planned **before** the cash: a claim replaces
   * the sale transaction discount and changes its total, and FR-50 computes expected cash
   * from those totals. Planned **after** the ledger, which counts quantities and is untouched
   * by a discount, so no stock figure moves (FR-42: stored sale lines never move either —
   * the lines keep their product, price and HPP snapshot; only the reduction changes).
   */
  const promoPlan = planPromos({
    today,
    now: now.getTime(),
    sales,
    branchTax: new Map(
      SEED_BRANCHES.map((branch) => [
        branch.id,
        { enabled: branch.taxEnabled, ratePercent: branch.taxRatePercent },
      ]),
    ),
    locale: 'id',
  });
  const pricedSales = promoPlan.sales;
  await yieldToEventLoop();

  /** FR-50's first half, per (branch, date): the totals of non-void cash sales. */
  const takings: CashTakingsIndex = new Map();
  for (const sale of pricedSales) {
    if (sale.status !== 'completed' || sale.paymentMethod !== 'cash') {
      continue;
    }
    const key = takingsKey(sale.branchId, sale.businessDate);
    takings.set(key, (takings.get(key) ?? 0) + sale.totalAmount);
  }
  const cash = planCash({
    dates: Array.from({ length: historyDays + 1 }, (_, offset) => addDays(firstDate, offset)),
    today,
    now: now.getTime(),
    ownerId: DEMO_OWNER.id,
    branches: branchWindows.map((branch) => ({
      ...branch,
      name: SEED_BRANCHES.find((candidate) => candidate.id === branch.id)?.name ?? branch.code,
    })),
    staffByBranchId,
    takings,
    // Cabang Dago keeps today free: the first staff demo account belongs to it, and a visitor
    // signing in there must be able to send today's deposit rather than meet "already sent".
    openTodayBranchCode: 'DAG',
  });
  await yieldToEventLoop();

  const people = planPeople({
    dates: Array.from({ length: historyDays + 1 }, (_, offset) => addDays(firstDate, offset)),
    today,
    now: now.getTime(),
    ownerId: DEMO_OWNER.id,
    branches: branchWindows.map((branch) => ({
      ...branch,
      name: SEED_BRANCHES.find((candidate) => candidate.id === branch.id)?.name ?? branch.code,
    })),
    staffByBranchId,
    // Cabang Dago keeps today free, for the same reason the count and the deposit do: the
    // first staff demo account belongs to it and a visitor must be able to clock in.
    openTodayBranchCode: 'DAG',
    locale: 'id',
  });
  await yieldToEventLoop();

  const supply = planSupply({
    windowStart,
    now: now.getTime(),
    ownerId: DEMO_OWNER.id,
    branches: branchWindows,
    staffByBranchId,
  });
  await yieldToEventLoop();

  return {
    generatedFor: now,
    shop: SEED_SHOP,
    branches: SEED_BRANCHES,
    users,
    categories: SEED_CATEGORIES,
    products: SEED_PRODUCTS,
    productStock,
    sales: pricedSales,
    sequences,
    movements: inLedgerOrder(movements),
    supplyItems: SEED_SUPPLY_ITEMS,
    recipeComponents: SEED_RECIPES,
    supplyStock: supply.balances,
    supplyMovements: supply.movements,
    distributions: supply.distributions,
    stockCounts: fillCountQuantities(countPlan.counts, movements),
    expenses: cash.expenses,
    pettyCashEntries: cash.pettyCashEntries,
    pettyCashAccounts: cash.pettyCashAccounts,
    deposits: cash.deposits,
    promos: promoPlan.promos,
    promoBranches: promoPlan.promoBranches,
    promoClaims: promoPlan.claims,
    attendance: people.attendance,
    notes: people.notes,
    messages: [...cash.messages, ...people.messages, ...promoPlan.messages].sort(
      (a, b) => a.createdAt - b.createdAt,
    ),
    activity: generateActivity(SEED_BRANCHES, pricedSales, windowStart, now.getTime()),
  };
}
