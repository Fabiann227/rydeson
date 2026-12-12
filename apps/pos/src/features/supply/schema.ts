import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import type { Role } from '@/domain/permissions';
import { ADJUSTMENT_REASONS, type AdjustmentReason } from '@/domain/stock';
import {
  CENTRAL_LOCATION_PARAM,
  DISTRIBUTION_DIRECTIONS,
  MAX_DISTRIBUTION_LINES,
  MAX_SUPPLY_ENTRY_QUANTITY,
  type DistributionDirection,
  type StockLocation,
  type SupplyMovementType,
  type SupplyUnit,
} from '@/domain/supply';
import { resolveReadScope, type BranchScope } from '@/lib/scope';
import type { Actor } from '@/lib/actor';
import { DomainError } from '@/domain/errors';

const uuidSchema = z.string().refine(isUuid, 'invalid_format');
const quantitySchema = z.int().min(1).max(MAX_SUPPLY_ENTRY_QUANTITY);

/**
 * FR-25, the supply half: a stock-in or an adjustment at one location. `location` is the
 * central store or one branch, because the central store is not a branch (ADR 0008) and a
 * plain `branchId` could not name it. Owner only, so the location is always in the body.
 */
export const supplyLocationSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('central') }),
  z.strictObject({ kind: z.literal('branch'), branchId: uuidSchema }),
]);

export const supplyStockEntryRequestSchema = z.discriminatedUnion('type', [
  z.strictObject({
    id: uuidSchema,
    location: supplyLocationSchema,
    supplyItemId: uuidSchema,
    type: z.literal('stock_in'),
    quantity: quantitySchema,
  }),
  z.strictObject({
    id: uuidSchema,
    location: supplyLocationSchema,
    supplyItemId: uuidSchema,
    type: z.literal('adjustment'),
    direction: z.enum(['increase', 'decrease']),
    quantity: quantitySchema,
    reason: z.enum(ADJUSTMENT_REASONS),
  }),
]);
export type SupplyStockEntryRequest = z.infer<typeof supplyStockEntryRequestSchema>;

/**
 * FR-46: one distribution between the central store and one branch, in either direction.
 * `id` is the distribution's own primary key and its idempotency key: the same id again
 * returns the stored distribution and moves nothing a second time.
 */
export const distributionRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema,
  direction: z.enum(DISTRIBUTION_DIRECTIONS),
  lines: z
    .array(z.strictObject({ supplyItemId: uuidSchema, quantity: quantitySchema }))
    .min(1)
    .max(MAX_DISTRIBUTION_LINES),
});
export type DistributionRequest = z.infer<typeof distributionRequestSchema>;

/* -------------------------------------------------------------------------- */
/* Read scope                                                                 */
/* -------------------------------------------------------------------------- */

/**
 * Which locations a request may read. The central store is a location and not a branch, so
 * the branch scope of `lib/scope.ts` cannot express it on its own: this pair does.
 *
 * `branches: 'none'` is the central store alone. Staff never see the central store.
 */
export type SupplyStockScope = { includeCentral: boolean; branches: BranchScope | 'none' };

/**
 * FR-26, FR-41. Staff read their own branch and nothing else: `?lokasi=pusat` or another
 * branch answers `404`, so a staff session cannot learn what the central store holds. The
 * owner reads everything, the central store alone, or one branch.
 */
export function resolveSupplyScope(actor: Actor, requested: string | undefined): SupplyStockScope {
  if (actor.role === 'staff') {
    if (requested !== undefined && requested !== actor.branchId) {
      throw new DomainError('not_found');
    }
    return { includeCentral: false, branches: resolveReadScope(actor, requested ?? null) };
  }
  if (requested === CENTRAL_LOCATION_PARAM) {
    return { includeCentral: true, branches: 'none' };
  }
  if (requested === undefined) {
    return { includeCentral: true, branches: resolveReadScope(actor, null) };
  }
  return { includeCentral: false, branches: resolveReadScope(actor, requested) };
}

/** Whether a scope admits one location: used by the card after its location is parsed. */
export function supplyScopeAdmits(scope: SupplyStockScope, location: StockLocation): boolean {
  if (location.kind === 'central') {
    return scope.includeCentral;
  }
  if (scope.branches === 'none') {
    return false;
  }
  switch (scope.branches.kind) {
    case 'all':
      return true;
    case 'one':
      return scope.branches.branchId === location.branchId;
    case 'some':
      return scope.branches.branchIds.includes(location.branchId);
  }
}

/* -------------------------------------------------------------------------- */
/* Response shapes                                                            */
/* -------------------------------------------------------------------------- */

/**
 * One location's balance of one supply item. **No cost property**, which is why a staff
 * session may read it (architecture 8.4 mechanism 1): the per-unit cost belongs to
 * `features/catalog` and never leaves an owner screen.
 */
export type SupplyBalanceView = {
  /** `'central'` or the branch id. */
  stockLocation: string;
  /** `null` for the central store. */
  branchId: string | null;
  /** The branch name, or the catalogue's word for the central store. */
  locationName: string;
  branchCode: string | null;
  supplyItemId: string;
  name: string;
  unit: SupplyUnit;
  quantityOnHand: number;
  lowStockThreshold: number;
  isActive: boolean;
  isLowStock: boolean;
};

export type SupplyMonitor = {
  rows: SupplyBalanceView[];
  lowStockCount: number;
  zeroCount: number;
};

export type SupplyMovement = {
  id: number;
  stockLocation: string;
  supplyItemId: string;
  type: SupplyMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  distributionId: string | null;
  user: { role: Role; displayName: string };
  /** ISO 8601 UTC. */
  createdAt: string;
  /** The balance at that location right after this movement. */
  balanceAfter: number;
};

export type SupplyEntryResponse = { movement: SupplyMovement; quantityOnHand: number };

export const SUPPLY_CARD_PAGE_SIZE = 50;

export type SupplyCard = {
  item: { id: string; name: string; unit: SupplyUnit; isActive: boolean };
  location: { key: string; name: string; isCentral: boolean };
  quantityOnHand: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  /** The same item at the other locations in scope, for context. */
  otherLocations: SupplyBalanceView[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Newest first. */
  movements: SupplyMovement[];
};

export type DistributionLineView = {
  supplyItemId: string;
  name: string;
  unit: SupplyUnit;
  quantity: number;
};

export type DistributionView = {
  id: string;
  /** The shared reference both ledgers show: the first eight characters of the id. */
  reference: string;
  direction: DistributionDirection;
  branchId: string;
  branchName: string;
  branchCode: string;
  createdBy: { role: Role; displayName: string };
  createdAt: string;
  lines: DistributionLineView[];
  itemCount: number;
};

/** What `/distribusi/baru` renders: the branches that may receive, and the balances. */
export type DistributionSheet = {
  branches: { id: string; code: string; name: string }[];
  items: {
    id: string;
    name: string;
    unit: SupplyUnit;
    /** The central balance and, per branch, the branch balance. */
    centralQuantity: number;
    branchQuantities: Record<string, number>;
  }[];
};

/** The reference both halves of one distribution carry on the stock card (FR-46). */
export function distributionReference(distributionId: string): string {
  return distributionId.slice(0, 8).toUpperCase();
}
