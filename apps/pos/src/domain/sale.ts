import { divideRoundHalfUp, MAX_CASH_RECEIVED_AMOUNT, percentOf, type Rupiah } from './money';
import { promoDiscount, type PromoRule } from './promo';
import { fail, ok, type Result } from './result';

export const MAX_CART_LINES = 50;
export const MAX_LINE_QUANTITY = 99;

export const PAYMENT_METHODS = ['cash', 'qris_sim'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const VOID_REASONS = [
  'wrong_item',
  'wrong_quantity',
  'customer_cancelled',
  'test_transaction',
] as const;
export type VoidReason = (typeof VOID_REASONS)[number];

export const SALE_STATUSES = ['completed', 'void'] as const;
export type SaleStatus = (typeof SALE_STATUSES)[number];

export type Discount = { type: 'percent'; value: number } | { type: 'amount'; value: Rupiah };
export type TaxSetting = { enabled: boolean; ratePercent: number };

/** FR-7: a manual discount or a promo claim, never both. */
export type SaleReduction =
  | { kind: 'discount'; discount: Discount }
  | { kind: 'promo'; promoId: string; rule: PromoRule }
  | null;

export type SaleTotals = {
  lineTotals: Rupiah[];
  subtotalAmount: Rupiah;
  discountAmount: Rupiah;
  promoDiscountAmount: Rupiah;
  taxRatePercent: number | null;
  taxAmount: Rupiah;
  totalAmount: Rupiah;
};
export type Payment = { method: 'cash'; amountReceived: Rupiah } | { method: 'qris_sim' };

/** FR-11 */
export function lineTotal(unitPriceAmount: Rupiah, quantity: number): Rupiah {
  return unitPriceAmount * quantity;
}

/** FR-11 */
export function subtotal(lineTotals: Rupiah[]): Rupiah {
  return lineTotals.reduce((sum, amount) => sum + amount, 0);
}

/** FR-7: an integer percentage 1–100, or a rupiah amount from 1 to the subtotal. */
export function validateDiscount(subtotalAmount: Rupiah, discount: Discount | null): Result<void> {
  if (discount === null) {
    return ok(undefined);
  }
  if (!Number.isSafeInteger(discount.value)) {
    return fail('discount_not_integer');
  }
  if (discount.type === 'percent') {
    return discount.value >= 1 && discount.value <= 100
      ? ok(undefined)
      : fail('discount_percent_out_of_range');
  }
  return discount.value >= 1 && discount.value <= subtotalAmount
    ? ok(undefined)
    : fail('discount_amount_out_of_range');
}

/** FR-12 */
export function discountAmount(subtotalAmount: Rupiah, discount: Discount | null): Rupiah {
  if (discount === null) {
    return 0;
  }
  return discount.type === 'percent' ? percentOf(subtotalAmount, discount.value) : discount.value;
}

/** FR-13: tax is added on top of prices, on the amount after any reduction. */
export function taxAmount(taxableAmount: Rupiah, tax: TaxSetting): Rupiah {
  return tax.enabled ? percentOf(taxableAmount, tax.ratePercent) : 0;
}

/** FR-14. `tax` is the branch's setting, read inside the sale transaction (FR-36). */
export function calculateSale(input: {
  lines: { unitPriceAmount: Rupiah; quantity: number }[];
  reduction: SaleReduction;
  tax: TaxSetting;
}): SaleTotals {
  const lineTotals = input.lines.map((line) => lineTotal(line.unitPriceAmount, line.quantity));
  const subtotalAmount = subtotal(lineTotals);
  const discounted =
    input.reduction?.kind === 'discount'
      ? discountAmount(subtotalAmount, input.reduction.discount)
      : 0;
  const promoDiscounted =
    input.reduction?.kind === 'promo' ? promoDiscount(input.reduction.rule, subtotalAmount) : 0;
  const tax = taxAmount(subtotalAmount - discounted - promoDiscounted, input.tax);
  return {
    lineTotals,
    subtotalAmount,
    discountAmount: discounted,
    promoDiscountAmount: promoDiscounted,
    taxRatePercent: input.tax.enabled ? input.tax.ratePercent : null,
    taxAmount: tax,
    totalAmount: subtotalAmount - discounted - promoDiscounted + tax,
  };
}

/** FR-9 */
export function validatePayment(
  totalAmount: Rupiah,
  payment: Payment,
): Result<{ amountReceived: Rupiah; changeAmount: Rupiah }> {
  if (payment.method === 'qris_sim') {
    return totalAmount === 0
      ? fail('zero_total_requires_cash')
      : ok({ amountReceived: totalAmount, changeAmount: 0 });
  }
  if (!Number.isSafeInteger(payment.amountReceived) || payment.amountReceived < 0) {
    return fail('cash_not_integer');
  }
  if (totalAmount === 0 && payment.amountReceived !== 0) {
    return fail('zero_total_requires_zero_cash');
  }
  if (payment.amountReceived < totalAmount) {
    return fail('cash_below_total');
  }
  if (payment.amountReceived > MAX_CASH_RECEIVED_AMOUNT) {
    return fail('cash_above_maximum');
  }
  return ok({
    amountReceived: payment.amountReceived,
    changeAmount: payment.amountReceived - totalAmount,
  });
}

/** Flow 6a: how much cash is still missing; 0 when enough was received. */
export function cashShortfall(totalAmount: Rupiah, amountReceived: Rupiah): Rupiah {
  return Math.max(0, totalAmount - amountReceived);
}

const BANKNOTE_STEPS: Rupiah[] = [5_000, 10_000, 20_000, 50_000, 100_000];

/** Flow 6: the exact amount, then the next round banknote values above it (at most 4 entries). */
export function quickCashAmounts(totalAmount: Rupiah): Rupiah[] {
  const roundedUp = BANKNOTE_STEPS.map((step) => Math.ceil(totalAmount / step) * step).filter(
    (amount) => amount > totalAmount && amount <= MAX_CASH_RECEIVED_AMOUNT,
  );
  const distinctAscending = [...new Set(roundedUp)].sort((a, b) => a - b);
  return [totalAmount, ...distinctAscending.slice(0, 3)];
}

/** FR-30: round(net ÷ count), 0 when there are no sales. */
export function averageSale(netAmount: Rupiah, saleCount: number): Rupiah {
  return saleCount === 0 ? 0 : divideRoundHalfUp(netAmount, saleCount);
}
