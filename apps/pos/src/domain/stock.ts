export const MAX_STOCK_ENTRY_QUANTITY = 9_999;
export const MAX_LOW_STOCK_THRESHOLD = 9_999;
/** The most a product may have on hand; an entry that would pass it is refused. */
export const MAX_STOCK_ON_HAND = 99_999;

export const STOCK_MOVEMENT_TYPES = ['stock_in', 'adjustment', 'sale', 'void'] as const;
export type StockMovementType = (typeof STOCK_MOVEMENT_TYPES)[number];

export const ADJUSTMENT_REASONS = ['stock_count', 'damaged', 'lost', 'other'] as const;
export type AdjustmentReason = (typeof ADJUSTMENT_REASONS)[number];

export type StockEntry =
  | { type: 'stock_in'; quantity: number }
  | { type: 'adjustment'; direction: 'increase' | 'decrease'; quantity: number };

/** The signed ledger quantity of an owner's stock entry (FR-25). */
export function stockDelta(entry: StockEntry): number {
  if (entry.type === 'stock_in') {
    return entry.quantity;
  }
  return entry.direction === 'increase' ? entry.quantity : -entry.quantity;
}

/** FR-31: at or below the threshold. */
export function isLowStock(stockOnHand: number, threshold: number): boolean {
  return stockOnHand <= threshold;
}

/* -------------------------------------------------------------------------- */
/* The daily count (FR-47)                                                    */
/* -------------------------------------------------------------------------- */

export const STOCK_COUNT_STATUSES = ['pending', 'settled'] as const;
export type StockCountStatus = (typeof STOCK_COUNT_STATUSES)[number];

export const STOCK_COUNT_DECISIONS = ['pending', 'confirmed', 'rejected'] as const;
export type StockCountDecision = (typeof STOCK_COUNT_DECISIONS)[number];

/** What the owner may do with one variance. `pending` is a stored state, never a request. */
export const VARIANCE_DECISIONS = ['confirm', 'reject'] as const;
export type VarianceDecision = (typeof VARIANCE_DECISIONS)[number];

/** A counted quantity is a whole number 0–9.999 (FR-47). */
export const MAX_COUNTED_QUANTITY = 9_999;
/** At most this many lines in one submitted count: one per tracked product. */
export const MAX_COUNT_LINES = 200;

/** FR-47: what the shelf holds minus what the system recorded, signed. */
export function variance(countedQuantity: number, recordedQuantity: number): number {
  return countedQuantity - recordedQuantity;
}

/**
 * A variance the owner could never confirm, because one movement carries at most 9.999
 * (`product_stock_movements_quantity_delta_check`). Refused when the count is submitted, so
 * the branch learns at once rather than after the owner tries to act on it.
 */
export function isVarianceTooLarge(value: number): boolean {
  return Math.abs(value) > MAX_STOCK_ENTRY_QUANTITY;
}
