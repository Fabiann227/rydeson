import 'server-only';
import { writeTransaction, type Executor } from '@/db/client';
import { formatTransactionNumber } from '@/domain/branch';
import {
  DomainError,
  validationError,
  type CartOutdatedReason,
  type StockShortage,
} from '@/domain/errors';
import {
  calculateSale,
  validateDiscount,
  validatePayment,
  type SaleReduction,
  type SaleTotals,
  type TaxSetting,
} from '@/domain/sale';
import type { Locale } from '@/domain/format';
import { businessDateOf } from '@/domain/time';
import { appendActivity } from '@/features/activity/repository';
import { preparePromoClaim, recordPromoClaim } from '@/features/promos/service';
import { applyProductMovement } from '@/features/stock/repository';
import type { Actor } from '@/lib/actor';
import { consumeCap } from '@/lib/caps';
import type { Clock } from '@/lib/clock';
import {
  findProductsForSale,
  findSale,
  insertSale,
  nextSaleSequence,
  readSaleBranch,
  type NewSaleItem,
  type SaleProductRecord,
} from './repository';
import type { CompleteSaleRequest, Sale } from './schema';

type PricedLine = { request: CompleteSaleRequest['items'][number]; product: SaleProductRecord };

/** FR-15: the order must match current products, prices, the branch's tax and the total. */
function matchOrderToCurrentData(
  input: CompleteSaleRequest,
  productsById: Map<string, SaleProductRecord>,
  taxRatePercent: number | null,
): PricedLine[] {
  const reasons: CartOutdatedReason[] = [];
  const lines: PricedLine[] = [];
  for (const request of input.items) {
    const product = productsById.get(request.productId);
    if (!product) {
      reasons.push({ kind: 'product_missing' });
    } else if (!product.isActive) {
      reasons.push({ kind: 'product_inactive', name: product.name });
    } else if (product.priceAmount !== request.unitPriceAmount) {
      reasons.push({
        kind: 'price_changed',
        name: product.name,
        currentPriceAmount: product.priceAmount,
      });
    } else {
      lines.push({ request, product });
    }
  }
  if (input.expected.taxRatePercent !== taxRatePercent) {
    reasons.push({ kind: 'tax_changed' });
  }
  if (reasons.length > 0) {
    throw new DomainError('cart_outdated', { details: { kind: 'cart_outdated', reasons } });
  }
  return lines;
}

function calculateAndValidate(
  input: CompleteSaleRequest,
  lines: PricedLine[],
  tax: TaxSetting,
  reduction: SaleReduction,
): { totals: SaleTotals; amountReceived: number; changeAmount: number } {
  const priced = lines.map((line) => ({
    unitPriceAmount: line.product.priceAmount,
    quantity: line.request.quantity,
  }));
  const totals = calculateSale({ lines: priced, reduction, tax });
  if (totals.totalAmount !== input.expected.totalAmount) {
    throw new DomainError('cart_outdated', {
      details: { kind: 'cart_outdated', reasons: [{ kind: 'total_changed' }] },
    });
  }

  const payment = validatePayment(totals.totalAmount, input.payment);
  if (!payment.ok) {
    const field = payment.code === 'zero_total_requires_cash' ? 'method' : 'amountReceived';
    throw validationError({ [`payment.${field}`]: payment.code });
  }
  return { totals, ...payment.value };
}

/** FR-16: every tracked line is decremented at this branch, or the whole sale is refused. */
function decrementBranchStock(
  tx: Executor,
  lines: PricedLine[],
  context: { branchId: string; saleId: string; userId: string; now: Date },
): void {
  const shortages: StockShortage[] = [];
  for (const { request, product } of lines) {
    if (!product.trackStock) {
      continue;
    }
    const outcome = applyProductMovement(tx, {
      branchId: context.branchId,
      productId: product.id,
      type: 'sale',
      quantityDelta: -request.quantity,
      reason: null,
      saleId: context.saleId,
      stockCountId: null,
      userId: context.userId,
      idempotencyKey: null,
      now: context.now,
    });
    if (!outcome.applied) {
      shortages.push({
        productId: product.id,
        name: product.name,
        available: outcome.available ?? 0,
      });
    }
  }
  if (shortages.length > 0) {
    // Throwing rolls back the decrements that did succeed.
    throw new DomainError('insufficient_stock', {
      details: { kind: 'stock_shortage', shortages },
    });
  }
}

/**
 * Completes a sale at one branch in one `BEGIN IMMEDIATE` transaction (architecture 6.6):
 * replay check → sales cap → branch (active, tax) → products with their HPP → promo validation
 * → recompute and compare → payment → guarded decrement of that branch's stock → branch and
 * date sequence → inserts with the HPP snapshot → the promo claim, guarded → counter → one
 * activity entry. Anything thrown rolls the whole sale back (FR-10), the claim included.
 *
 * `branchId` has already been resolved from the actor and the body (architecture 8.3), so a
 * staff member can only ever sell at their own branch whatever the request contains (F-4).
 *
 * FR-7 is enforced in three places and not one: the request schema refuses a body carrying
 * both reductions, this function builds **one** `SaleReduction` from whichever arrived, and
 * `sales_promo_check` in the database refuses the row either way.
 */
export function completeSale(
  input: CompleteSaleRequest,
  branchId: string,
  actor: Actor,
  locale: Locale,
  clock: Clock,
): { sale: Sale; replayed: boolean } {
  return writeTransaction((tx) => {
    const now = clock.now();
    const businessDate = businessDateOf(now);

    const existing = findSale(tx, input.id);
    if (existing) {
      // A sale can only be replayed by the branch it belongs to: the resolved branch is the
      // actor's own for staff, so another branch's id answers not_found.
      if (existing.branch.id !== branchId) {
        throw new DomainError('not_found');
      }
      return { sale: existing, replayed: true };
    }

    consumeCap(tx, 'sales', now);

    const branch = readSaleBranch(tx, branchId);
    if (!branch) {
      throw new DomainError('not_found');
    }
    if (!branch.isActive) {
      throw new DomainError('branch_inactive');
    }

    const productRecords = findProductsForSale(
      tx,
      input.items.map((item) => item.productId),
    );
    const lines = matchOrderToCurrentData(
      input,
      new Map(productRecords.map((product) => [product.id, product])),
      branch.tax.enabled ? branch.tax.ratePercent : null,
    );
    // FR-7: one reduction. The promo is validated before anything is written, because the
    // sale row stores the discount it gives and the totals are computed from it.
    const subtotalAmount = lines.reduce(
      (sum, line) => sum + line.product.priceAmount * line.request.quantity,
      0,
    );
    if (input.discount !== null) {
      const discountCheck = validateDiscount(subtotalAmount, input.discount);
      if (!discountCheck.ok) {
        throw validationError({ 'discount.value': discountCheck.code });
      }
    }
    const claimPlan =
      input.promo === null
        ? null
        : preparePromoClaim(tx, {
            promoId: input.promo.promoId,
            branchId,
            businessDate,
            subtotalAmount,
          });
    const reduction: SaleReduction =
      input.discount !== null
        ? { kind: 'discount', discount: input.discount }
        : claimPlan !== null
          ? { kind: 'promo', promoId: claimPlan.promo.id, rule: claimPlan.promo.rule }
          : null;
    const { totals, amountReceived, changeAmount } = calculateAndValidate(
      input,
      lines,
      branch.tax,
      reduction,
    );

    const items: NewSaleItem[] = lines.map(({ request, product }, index) => ({
      lineNumber: index + 1,
      productId: product.id,
      productName: product.name,
      productSku: product.sku,
      categoryName: product.categoryName,
      unitPriceAmount: product.priceAmount,
      hppAmount: product.hppAmount,
      quantity: request.quantity,
      lineTotalAmount: totals.lineTotals[index],
    }));

    const sequence = nextSaleSequence(tx, branchId, businessDate);
    insertSale(
      tx,
      {
        id: input.id,
        saleNumber: formatTransactionNumber(branch.code, businessDate, sequence),
        branchId,
        businessDate,
        completedAt: now,
        completedById: actor.userId,
        subtotalAmount: totals.subtotalAmount,
        discount: input.discount,
        discountAmount: totals.discountAmount,
        promoId: claimPlan?.promo.id ?? null,
        promoDiscountAmount: totals.promoDiscountAmount,
        taxRatePercent: totals.taxRatePercent,
        taxAmount: totals.taxAmount,
        totalAmount: totals.totalAmount,
        paymentMethod: input.payment.method,
        amountReceived,
        changeAmount,
      },
      items,
    );
    // After the sale row: the claim's `sale_id` is a foreign key to it, and the guarded
    // insert is what makes the maximum hold when two tills take the last claim at once.
    if (claimPlan !== null) {
      recordPromoClaim(tx, {
        plan: claimPlan,
        branchId,
        branchName: branch.name,
        saleId: input.id,
        businessDate,
        actor,
        locale,
        now,
      });
    }
    // After the sale row: the movements reference it.
    decrementBranchStock(tx, lines, {
      branchId,
      saleId: input.id,
      userId: actor.userId,
      now,
    });
    appendActivity(tx, {
      actorUserId: actor.userId,
      actorRole: actor.role,
      branchId,
      action: 'sale_completed',
      recordKind: 'sale',
      recordId: input.id,
      now,
    });

    const sale = findSale(tx, input.id);
    if (!sale) {
      throw new Error('The sale that was just inserted could not be read back');
    }
    return { sale, replayed: false };
  });
}
