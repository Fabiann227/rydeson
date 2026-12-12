/**
 * Supplies: the ingredient and packaging items of FR-45, the two stock locations of ADR 0008
 * and the signed quantity of one supply movement (FR-24).
 *
 * Pure. Nothing here reads a cost: the per-unit cost column of `supply_items` may only be
 * named by `features/catalog` and `features/reports` (architecture §4 rule 7), and no shape
 * in this module has a cost property.
 */

export const SUPPLY_UNITS = ['gram', 'millilitre', 'piece', 'pack'] as const;
export type SupplyUnit = (typeof SUPPLY_UNITS)[number];

export const SUPPLY_MOVEMENT_TYPES = [
  'stock_in',
  'adjustment',
  'distribution_out',
  'distribution_in',
] as const;
export type SupplyMovementType = (typeof SUPPLY_MOVEMENT_TYPES)[number];

export const DISTRIBUTION_DIRECTIONS = ['to_branch', 'to_central'] as const;
export type DistributionDirection = (typeof DISTRIBUTION_DIRECTIONS)[number];

/** The most a distribution or an owner's entry may move in one line (FR-25, FR-46). */
export const MAX_SUPPLY_ENTRY_QUANTITY = 9_999;
/** The most one location may hold of one item; an entry that would pass it is refused. */
export const MAX_SUPPLY_ON_HAND = 99_999;
/** One distribution carries at most this many lines, so one request stays bounded. */
export const MAX_DISTRIBUTION_LINES = 50;

/**
 * Where supplies sit. The central store is **not** a branch: it is the literal `'central'`
 * in `supply_stock.stock_location`, with `branch_id` null beside it (ADR 0008).
 */
export const CENTRAL_LOCATION = 'central';
/** The URL segment and query value that names the central store on the owner's screens. */
export const CENTRAL_LOCATION_PARAM = 'pusat';

export type StockLocation = { kind: 'central' } | { kind: 'branch'; branchId: string };

export const CENTRAL: StockLocation = { kind: 'central' };

/** The `stock_location` value of a location: `'central'` or the branch id. */
export function locationKey(location: StockLocation): string {
  return location.kind === 'central' ? CENTRAL_LOCATION : location.branchId;
}

/** The `branch_id` beside it: null for the central store (the CHECK ties the two together). */
export function locationBranchId(location: StockLocation): string | null {
  return location.kind === 'central' ? null : location.branchId;
}

/** The other end of a distribution: central ↔ the branch it names. */
export function distributionEnds(
  direction: DistributionDirection,
  branchId: string,
): { from: StockLocation; to: StockLocation } {
  const branch: StockLocation = { kind: 'branch', branchId };
  return direction === 'to_branch' ? { from: CENTRAL, to: branch } : { from: branch, to: CENTRAL };
}
