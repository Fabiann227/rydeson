import 'server-only';
import { readTransaction } from '@/db/client';
import type { ExpenseCategory } from '@/domain/cash';
import { grossProfit, marginTenths, netResult } from '@/domain/cost';
import { csvFileName, numberCell, textCell, toCsv } from '@/domain/csv';
import { formatClockTime } from '@/domain/format';
import { validationError } from '@/domain/errors';
import { averageSale, PAYMENT_METHODS } from '@/domain/sale';
import {
  addDays,
  businessDateBounds,
  businessDateOf,
  earliestHistoryDate,
  validateReportRange,
} from '@/domain/time';
import type { Clock } from '@/lib/clock';
import type { Messages } from '@/messages';
import { scopeBranchIds, type BranchScope } from '@/lib/scope';
import {
  countLowSupplyStock,
  countPendingStockCounts,
  countUnreadNotes,
  countWaitingDeposits,
  selectExpensesByBranch,
  selectExpensesByCategory,
  selectPettyCashMovement,
  selectPromoClaimsByBranch,
  selectPromoClaimsByPromo,
  selectRangeExpenses,
  selectCostOfGoods,
  selectLowStock,
  selectRangeTotals,
  selectTotalsByBranch,
  selectTotalsByCategory,
  selectTotalsByDate,
  selectTotalsByPaymentMethod,
  selectTotalsByProduct,
  selectTransactionsForExport,
  type BranchTotalsRow,
} from './repository';
import type {
  BranchTotals,
  CashFigures,
  Dashboard,
  PromoFigures,
  Report,
  ReportParams,
  TransactionExport,
  TransactionExportParams,
} from './schema';

const TOP_PRODUCT_COUNT = 5;
const DASHBOARD_DAY_COUNT = 7;

function toBranchTotals(row: BranchTotalsRow): BranchTotals {
  const profit = grossProfit(row.netSalesAmount, row.costOfGoodsAmount);
  return {
    branchId: row.branchId,
    branchCode: row.branchCode,
    branchName: row.branchName,
    isActive: row.isActive === 1,
    netSalesAmount: row.netSalesAmount,
    saleCount: row.saleCount,
    averageSaleAmount: averageSale(row.netSalesAmount, row.saleCount),
    voidedCount: row.voidedCount,
    voidedAmount: row.voidedAmount,
    costOfGoodsAmount: row.costOfGoodsAmount,
    grossProfitAmount: profit,
    marginTenths: marginTenths(profit, row.netSalesAmount),
  };
}

/**
 * FR-59: expenses by category and by branch, the petty-cash movement of the range, and the
 * net result — gross profit minus expenses — for the whole scope and per branch. A branch
 * with no activity in range appears with zeros rather than being left out.
 */
function readCashFigures(
  tx: Parameters<typeof selectRangeExpenses>[0],
  scope: BranchScope,
  range: { from: string; to: string },
  grossProfitAmount: number,
  byBranch: BranchTotals[],
): CashFigures {
  const totals = selectRangeExpenses(tx, scope, range);
  const perBranch = new Map(
    selectExpensesByBranch(tx, scope, range).map((row) => [row.branchId, row.expensesAmount]),
  );
  return {
    expensesAmount: totals.expensesAmount,
    tillAmount: totals.tillAmount,
    pettyCashAmount: totals.pettyCashAmount,
    netResultAmount: netResult(grossProfitAmount, totals.expensesAmount),
    byCategory: selectExpensesByCategory(tx, scope, range).map((row) => ({
      category: row.category as ExpenseCategory,
      amount: row.amount,
      expenseCount: row.expenseCount,
    })),
    byBranch: byBranch.map((branch) => {
      const expensesAmount = perBranch.get(branch.branchId) ?? 0;
      return {
        branchId: branch.branchId,
        branchCode: branch.branchCode,
        branchName: branch.branchName,
        isActive: branch.isActive,
        expensesAmount,
        grossProfitAmount: branch.grossProfitAmount,
        netResultAmount: netResult(branch.grossProfitAmount, expensesAmount),
      };
    }),
    pettyCash: selectPettyCashMovement(tx, scope, {
      fromMs: businessDateBounds(range.from).start.getTime(),
      toMs: businessDateBounds(range.to).endExclusive.getTime(),
    }),
  };
}

/**
 * FR-57, FR-59: claims and the rupiah given away, per promo and per branch. Read from
 * `promo_claims` joined to its sale, so the range is the sale business date the rest of the
 * report uses. `features/promos` writes these rows; this module only reads them.
 */
function readPromoFigures(
  tx: Parameters<typeof selectPromoClaimsByPromo>[0],
  scope: BranchScope,
  range: { from: string; to: string },
  byBranch: BranchTotals[],
): PromoFigures {
  const byPromo = selectPromoClaimsByPromo(tx, scope, range);
  const perBranch = new Map(
    selectPromoClaimsByBranch(tx, scope, range).map((row) => [row.branchId, row]),
  );
  return {
    claimCount: byPromo.reduce((sum, row) => sum + row.claimCount, 0),
    discountGivenAmount: byPromo.reduce((sum, row) => sum + row.discountGivenAmount, 0),
    byPromo: byPromo.map((row) => ({
      promoId: row.promoId,
      promoName: row.promoName,
      rule:
        row.ruleType === 'percent'
          ? { type: 'percent' as const, value: row.ruleValue }
          : { type: 'amount' as const, value: row.ruleValue },
      claimCount: row.claimCount,
      discountGivenAmount: row.discountGivenAmount,
    })),
    byBranch: byBranch.map((branch) => {
      const claims = perBranch.get(branch.branchId);
      return {
        branchId: branch.branchId,
        branchCode: branch.branchCode,
        branchName: branch.branchName,
        isActive: branch.isActive,
        claimCount: claims?.claimCount ?? 0,
        discountGivenAmount: claims?.discountGivenAmount ?? 0,
      };
    }),
  };
}

/**
 * FR-30, FR-58: a day or a range of 1 to 60 business dates within the available history, over
 * one, several or every branch. An invalid range raises `validation_failed` with the reason on
 * `from` or `to`.
 */
export function getReport(params: ReportParams, scope: BranchScope, clock: Clock): Report {
  const today = businessDateOf(clock.now());
  const from = params.from ?? params.to ?? today;
  const to = params.to ?? params.from ?? today;
  const dates = validateReportRange(from, to, today);
  if (!dates.ok) {
    throw validationError({
      [dates.code === 'range_end_before_start' ? 'to' : 'from']: dates.code,
    });
  }
  const range = { from, to };

  return readTransaction((tx) => {
    const totals = selectRangeTotals(tx, scope, range);
    const costOfGoodsAmount = selectCostOfGoods(tx, scope, range);
    const profit = grossProfit(totals.netSalesAmount, costOfGoodsAmount);
    const byDate = new Map(
      selectTotalsByDate(tx, scope, range).map((row) => [row.businessDate, row]),
    );
    const byMethod = new Map(
      selectTotalsByPaymentMethod(tx, scope, range).map((row) => [row.method, row]),
    );
    const byBranch = selectTotalsByBranch(tx, scope, range).map(toBranchTotals);
    return {
      range: { ...range, dayCount: dates.value.length },
      availableRange: { from: earliestHistoryDate(today), to: today },
      branchIds: scopeBranchIds(scope) ?? [],
      currency: 'IDR',
      totals: {
        ...totals,
        averageSaleAmount: averageSale(totals.netSalesAmount, totals.saleCount),
        costOfGoodsAmount,
        grossProfitAmount: profit,
        marginTenths: marginTenths(profit, totals.netSalesAmount),
      },
      byBranch,
      byDate: dates.value.map(
        (businessDate) =>
          byDate.get(businessDate) ?? { businessDate, netSalesAmount: 0, saleCount: 0 },
      ),
      byProduct: selectTotalsByProduct(tx, scope, range, null),
      byCategory: selectTotalsByCategory(tx, scope, range),
      byPaymentMethod: PAYMENT_METHODS.map(
        (method) => byMethod.get(method) ?? { method, saleCount: 0, netSalesAmount: 0 },
      ),
      cash: readCashFigures(tx, scope, range, profit, byBranch),
      promos: readPromoFigures(tx, scope, range, byBranch),
    };
  });
}

/** FR-31: today at a glance, across every branch and per branch. */
export function getDashboard(scope: BranchScope, clock: Clock): Dashboard {
  const today = businessDateOf(clock.now());
  const todayRange = { from: today, to: today };
  const weekRange = { from: addDays(today, -(DASHBOARD_DAY_COUNT - 1)), to: today };

  return readTransaction((tx) => {
    const totals = selectRangeTotals(tx, scope, todayRange);
    const costOfGoodsAmount = selectCostOfGoods(tx, scope, todayRange);
    const profit = grossProfit(totals.netSalesAmount, costOfGoodsAmount);
    const byDate = new Map(
      selectTotalsByDate(tx, scope, weekRange).map((row) => [row.businessDate, row.netSalesAmount]),
    );
    const lowStock = selectLowStock(tx, scope).map((row) => ({
      ...row,
      isActive: row.isActive === 1,
    }));
    const lowSupplyStockCount = countLowSupplyStock(tx, scope);
    return {
      businessDate: today,
      currency: 'IDR',
      today: {
        netSalesAmount: totals.netSalesAmount,
        saleCount: totals.saleCount,
        averageSaleAmount: averageSale(totals.netSalesAmount, totals.saleCount),
        voidedCount: totals.voidedCount,
        voidedAmount: totals.voidedAmount,
        costOfGoodsAmount,
        grossProfitAmount: profit,
        marginTenths: marginTenths(profit, totals.netSalesAmount),
      },
      byBranch: selectTotalsByBranch(tx, scope, todayRange).map(toBranchTotals),
      topProducts: selectTotalsByProduct(tx, scope, todayRange, TOP_PRODUCT_COUNT).map(
        ({ productId, productName, quantity }) => ({ productId, productName, quantity }),
      ),
      lowStock,
      waiting: {
        lowStockCount: lowStock.length,
        lowSupplyStockCount,
        pendingStockCountCount: countPendingStockCounts(tx, scope),
        pendingDepositCount: countWaitingDeposits(tx, scope),
        unreadNoteCount: countUnreadNotes(tx, scope),
      },
      lastSevenDays: Array.from({ length: DASHBOARD_DAY_COUNT }, (_, index) => {
        const businessDate = addDays(weekRange.from, index);
        return { businessDate, netSalesAmount: byDate.get(businessDate) ?? 0 };
      }),
    };
  });
}

/**
 * FR-60: the transaction report of a range and a branch selection, as a CSV file.
 *
 * The header labels come from the message catalogue in the caller's language, so an owner
 * reading the application in English gets an English header; the figures and the dates do
 * not change with the language, because a spreadsheet has to parse them. Amounts are whole
 * numbers with no thousands separator, and every text field goes through `textCell`, which
 * is what makes a branch named `=cmd|…` inert when the file is opened (see `domain/csv.ts`).
 *
 * The range is validated by the same `validateReportRange` the report uses, so the file and
 * the screen refuse exactly the same ranges.
 */
export function getTransactionExport(
  params: TransactionExportParams,
  scope: BranchScope,
  clock: Clock,
  messages: Messages,
): TransactionExport {
  const today = businessDateOf(clock.now());
  const from = params.from ?? params.to ?? today;
  const to = params.to ?? params.from ?? today;
  const dates = validateReportRange(from, to, today);
  if (!dates.ok) {
    throw validationError({
      [dates.code === 'range_end_before_start' ? 'to' : 'from']: dates.code,
    });
  }
  const text = messages.manageData;
  const header = [
    text.columnBranch,
    text.columnNumber,
    text.columnBusinessDate,
    text.columnTime,
    text.columnAccount,
    text.columnStatus,
    text.columnSubtotal,
    text.columnDiscount,
    text.columnPromoDiscount,
    text.columnTax,
    text.columnTotal,
    text.columnPaymentMethod,
    text.columnCostOfGoods,
    text.columnGrossProfit,
  ];

  const rows = readTransaction((tx) => selectTransactionsForExport(tx, scope, { from, to }));
  const cells = rows.map((row) => [
    textCell(`${row.branchName} (${row.branchCode})`),
    textCell(row.saleNumber),
    textCell(row.businessDate),
    textCell(formatClockTime(new Date(row.completedAt))),
    textCell(row.accountName),
    textCell(messages.saleStatuses[row.status]),
    numberCell(row.subtotalAmount),
    numberCell(row.discountAmount),
    numberCell(row.promoDiscountAmount),
    numberCell(row.taxAmount),
    numberCell(row.totalAmount),
    textCell(messages.paymentMethods[row.paymentMethod]),
    numberCell(row.costOfGoodsAmount),
    numberCell(grossProfit(row.totalAmount, row.costOfGoodsAmount)),
  ]);

  return {
    fileName: csvFileName(text.fileNamePrefix, from, to),
    text: toCsv(header, cells),
    range: { from, to },
    rowCount: rows.length,
  };
}
