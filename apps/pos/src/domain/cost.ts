import { divideRoundHalfUp, type Rupiah, type SignedRupiah } from './money';

/**
 * Cost of goods, gross profit and margin (FR-58, FR-59). Pure integer arithmetic over the
 * HPP snapshot stored on each sale line, so a later cost change never moves a stored figure.
 *
 * Only `features/reports` and `features/catalog` may read a cost column (architecture 4
 * rule 7), and every route they serve with one is owner-only.
 */

/** FR-58: one line's cost of goods. */
export function lineCost(hppAmount: Rupiah, quantity: number): Rupiah {
  return hppAmount * quantity;
}

export function costOfGoods(lines: { hppAmount: Rupiah; quantity: number }[]): Rupiah {
  return lines.reduce((sum, line) => sum + lineCost(line.hppAmount, line.quantity), 0);
}

/** FR-58. May be negative when a product was sold below its cost. */
export function grossProfit(netSalesAmount: Rupiah, costOfGoodsAmount: Rupiah): SignedRupiah {
  return netSalesAmount - costOfGoodsAmount;
}

/**
 * FR-58: margin in tenths of a percent, half up, from the whole-rupiah figures.
 * `null` when net sales is 0 — the page shows an em dash, never a 0% that reads as a result.
 */
export function marginTenths(
  grossProfitAmount: SignedRupiah,
  netSalesAmount: Rupiah,
): number | null {
  if (netSalesAmount === 0) {
    return null;
  }
  const sign = grossProfitAmount < 0 ? -1 : 1;
  return sign * divideRoundHalfUp(Math.abs(grossProfitAmount) * 1000, netSalesAmount);
}

/** FR-59: what is left after the period's expenses. */
export function netResult(grossProfitAmount: SignedRupiah, expensesAmount: Rupiah): SignedRupiah {
  return grossProfitAmount - expensesAmount;
}

/**
 * FR-43: HPP derived from a recipe. The sum of whole-rupiah products of integers, so its
 * rounding is a no-op; a component cost below Rp 1 per unit cannot be expressed, which is
 * why the seed chooses units whose cost is at least Rp 1.
 */
export function recipeHpp(
  components: { quantityPerUnit: number; costPerUnitAmount: Rupiah }[],
): Rupiah {
  return components.reduce(
    (sum, component) => sum + component.quantityPerUnit * component.costPerUnitAmount,
    0,
  );
}

/** `46,7%` / `46.7%` from tenths of a percent; an em dash when there is no margin to show. */
export function formatMarginTenths(tenths: number | null, decimalSeparator: ',' | '.'): string {
  if (tenths === null) {
    return '—';
  }
  const sign = tenths < 0 ? '-' : '';
  const absolute = Math.abs(tenths);
  return `${sign}${Math.trunc(absolute / 10)}${decimalSeparator}${absolute % 10}%`;
}
