import { z } from 'zod';
import type { ExpenseCategory } from '@/domain/cash';
import { isUuid } from '@/domain/ids';
import type { PromoRule } from '@/domain/promo';
import type { PaymentMethod } from '@/domain/sale';
import { isBusinessDate } from '@/domain/time';

const businessDateSchema = z.string().refine(isBusinessDate, 'range_invalid_date');

/**
 * The URL parameters of the report page. Both dates default to today. `branchIds` accepts a
 * comma-separated list or a repeated parameter; none means every branch the actor may see
 * (flow 6 2b).
 */
export const reportParamsSchema = z.object({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  branchIds: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) =>
      value === undefined
        ? []
        : (Array.isArray(value) ? value : [value])
            .flatMap((entry) => entry.split(','))
            .map((entry) => entry.trim())
            .filter((entry) => entry !== ''),
    )
    .refine((ids) => ids.every(isUuid), 'invalid_format'),
});
export type ReportParams = z.infer<typeof reportParamsSchema>;

/** Figures that only the owner may see. Every route carrying this shape is owner-only. */
export type ProfitFigures = {
  /** FR-58: the sum of the HPP snapshots of the lines in scope. */
  costOfGoodsAmount: number;
  /** Net sales minus cost of goods; may be negative. */
  grossProfitAmount: number;
  /** Tenths of a percent, or `null` when net sales is 0 (shown as an em dash). */
  marginTenths: number | null;
};

export type ReportTotals = ProfitFigures & {
  /** Sum of subtotals of non-void sales. */
  grossSalesAmount: number;
  discountAmount: number;
  promoDiscountAmount: number;
  taxAmount: number;
  /** Sum of totals of non-void sales. */
  netSalesAmount: number;
  saleCount: number;
  /** round(net ÷ count), 0 when there are no sales. */
  averageSaleAmount: number;
  voidedCount: number;
  voidedAmount: number;
};

export type BranchTotals = ProfitFigures & {
  branchId: string;
  branchCode: string;
  branchName: string;
  isActive: boolean;
  netSalesAmount: number;
  saleCount: number;
  averageSaleAmount: number;
  /** FR-29: excluded from every figure above, and counted here for this branch and range. */
  voidedCount: number;
  voidedAmount: number;
};

/**
 * FR-59: what the branch spent in the range, and what is left of the gross profit after it.
 * Owner-only, like every other figure on the report.
 */
export type CashFigures = {
  /** Non-void expenses of the range. Voided ones are excluded (FR-48). */
  expensesAmount: number;
  tillAmount: number;
  pettyCashAmount: number;
  /** Gross profit − expenses; may be negative. */
  netResultAmount: number;
  byCategory: { category: ExpenseCategory; amount: number; expenseCount: number }[];
  /** A branch with no activity in range appears with zeros, never omitted (FR-59). */
  byBranch: {
    branchId: string;
    branchCode: string;
    branchName: string;
    isActive: boolean;
    expensesAmount: number;
    grossProfitAmount: number;
    netResultAmount: number;
  }[];
  /** The movement of petty cash in the range, and the balance it stands at now. */
  pettyCash: { toppedUpAmount: number; spentAmount: number; balanceAmount: number };
};

/**
 * FR-57, FR-59: what the promos gave away in the range, per promo and per branch. Void sales
 * are included, because a claim stays in place when its sale is voided (architecture 6.4) —
 * the claim happened and it counted against the promo maximum.
 */
export type PromoFigures = {
  claimCount: number;
  discountGivenAmount: number;
  byPromo: {
    promoId: string;
    promoName: string;
    rule: PromoRule;
    claimCount: number;
    discountGivenAmount: number;
  }[];
  /** A branch with no claim in range appears with zeros, never omitted (FR-59). */
  byBranch: {
    branchId: string;
    branchCode: string;
    branchName: string;
    isActive: boolean;
    claimCount: number;
    discountGivenAmount: number;
  }[];
};

/** FR-30, FR-58. Product and category figures are before transaction discount and tax. */
export type Report = {
  range: { from: string; to: string; dayCount: number };
  /** The business dates a report can cover right now. */
  availableRange: { from: string; to: string };
  /** The branches the figures cover; empty selection means all of them. */
  branchIds: string[];
  currency: 'IDR';
  totals: ReportTotals;
  byBranch: BranchTotals[];
  /** One entry for every business date of the range, including dates without sales. */
  byDate: { businessDate: string; netSalesAmount: number; saleCount: number }[];
  byProduct: {
    productId: string;
    productName: string;
    quantity: number;
    grossAmount: number;
    costOfGoodsAmount: number;
  }[];
  byCategory: { categoryName: string; quantity: number; grossAmount: number }[];
  /** Always both methods, in a fixed order. */
  byPaymentMethod: { method: PaymentMethod; saleCount: number; netSalesAmount: number }[];
  /** FR-59. Slice 3 added it; the figures are 0 where nothing was spent. */
  cash: CashFigures;
  /** FR-57, FR-59. Slice 5 added it; the figures are 0 where nothing was claimed. */
  promos: PromoFigures;
};

/** FR-31: today across every branch, and what is waiting for the owner. */
export type Dashboard = {
  businessDate: string;
  currency: 'IDR';
  today: ProfitFigures & {
    netSalesAmount: number;
    saleCount: number;
    averageSaleAmount: number;
    /** FR-29: excluded from every figure above, and stated under the band (plan 13.9 item 3). */
    voidedCount: number;
    voidedAmount: number;
  };
  byBranch: BranchTotals[];
  /** At most 5, by quantity, ties by name. */
  topProducts: { productId: string; productName: string; quantity: number }[];
  /** Tracked items at or below their threshold, lowest first, with the branch named. */
  lowStock: {
    branchId: string;
    branchName: string;
    productId: string;
    sku: string;
    name: string;
    quantityOnHand: number;
    lowStockThreshold: number;
    isActive: boolean;
  }[];
  /**
   * What needs the owner. Slice 2 added the two stock figures; slices 3 and 4 add theirs.
   * `lowStockCount` counts product balances and supply balances together, because the
   * worklist links both to the one screen that explains them.
   */
  waiting: {
    /** Product balances at or below their threshold: the length of `lowStock`. */
    lowStockCount: number;
    /** Supply balances at or below theirs; the worklist line adds the two together. */
    lowSupplyStockCount: number;
    pendingStockCountCount: number;
    /** FR-31: deposits waiting for the owner to confirm or reject (slice 3). */
    pendingDepositCount: number;
    /** FR-31, FR-52: staff notes the owner has not marked read (slice 4). */
    unreadNoteCount: number;
  };
  /** The last 7 business dates including today, oldest first. */
  lastSevenDays: { businessDate: string; netSalesAmount: number }[];
};

/**
 * The query parameters of the transaction export (FR-60). `strictObject`, so an undeclared
 * parameter is refused rather than ignored: a caller that believes it is narrowing the file
 * with `?status=void` must be told that it is not.
 *
 * `branchIds` takes the same two forms as the report's, because the export form on
 * `/kelola-data` is the report's branch checkbox group and submits a repeated parameter.
 */
export const transactionExportParamsSchema = z.strictObject({
  from: businessDateSchema.optional(),
  to: businessDateSchema.optional(),
  branchIds: z
    .union([z.string(), z.array(z.string())])
    .optional()
    .transform((value) =>
      value === undefined
        ? []
        : (Array.isArray(value) ? value : [value])
            .flatMap((entry) => entry.split(','))
            .map((entry) => entry.trim())
            .filter((entry) => entry !== ''),
    )
    .refine((ids) => ids.every(isUuid), 'invalid_format'),
});
export type TransactionExportParams = z.infer<typeof transactionExportParamsSchema>;

/** A finished file: what to send and what to call it. */
export type TransactionExport = {
  fileName: string;
  /** The whole document, byte-order mark included. */
  text: string;
  range: { from: string; to: string };
  rowCount: number;
};
