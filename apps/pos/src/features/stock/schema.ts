import { z } from 'zod';
import { isUuid } from '@/domain/ids';
import type { Role } from '@/domain/permissions';
import {
  ADJUSTMENT_REASONS,
  MAX_COUNT_LINES,
  MAX_COUNTED_QUANTITY,
  MAX_STOCK_ENTRY_QUANTITY,
  VARIANCE_DECISIONS,
  type AdjustmentReason,
  type StockCountDecision,
  type StockCountStatus,
  type StockMovementType,
} from '@/domain/stock';

const uuidSchema = z.string().refine(isUuid, 'invalid_format');
const quantitySchema = z.int().min(1).max(MAX_STOCK_ENTRY_QUANTITY);

/**
 * FR-25. `id` is a client-generated UUID in `idempotency_key`: resending the same entry
 * records it once. `branchId` says which branch's balance moves — the owner must name it
 * (`POST /api/v1/product-stock-movements` is owner-only, scope `body`).
 */
export const productStockEntryRequestSchema = z.discriminatedUnion('type', [
  z.strictObject({
    id: uuidSchema,
    branchId: uuidSchema,
    productId: uuidSchema,
    type: z.literal('stock_in'),
    quantity: quantitySchema,
  }),
  z.strictObject({
    id: uuidSchema,
    branchId: uuidSchema,
    productId: uuidSchema,
    type: z.literal('adjustment'),
    direction: z.enum(['increase', 'decrease']),
    quantity: quantitySchema,
    reason: z.enum(ADJUSTMENT_REASONS),
  }),
]);
export type ProductStockEntryRequest = z.infer<typeof productStockEntryRequestSchema>;

export type StockMovement = {
  id: number;
  branchId: string;
  productId: string;
  type: StockMovementType;
  quantityDelta: number;
  reason: AdjustmentReason | null;
  saleId: string | null;
  saleNumber: string | null;
  user: { role: Role; displayName: string };
  /** ISO 8601 UTC. */
  createdAt: string;
  /** Stock on hand at that branch right after this movement. */
  balanceAfter: number;
};

export type StockEntryResponse = { movement: StockMovement; quantityOnHand: number };

/** One row of the owner's monitor, and of a staff member's view of their branch. No cost. */
export type BranchStockView = {
  branchId: string;
  branchCode: string;
  branchName: string;
  productId: string;
  sku: string;
  name: string;
  categoryName: string;
  quantityOnHand: number;
  lowStockThreshold: number;
  isActive: boolean;
  isLowStock: boolean;
};

export type StockMonitor = {
  rows: BranchStockView[];
  lowStockCount: number;
};

export const STOCK_CARD_PAGE_SIZE = 50;

export type StockCard = {
  product: {
    id: string;
    sku: string;
    name: string;
    isActive: boolean;
  };
  branch: { id: string; code: string; name: string };
  quantityOnHand: number;
  lowStockThreshold: number;
  isLowStock: boolean;
  /** The same product at the other branches in scope, for context. */
  otherBranches: BranchStockView[];
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  /** Newest first. */
  movements: StockMovement[];
};

/* -------------------------------------------------------------------------- */
/* The daily count (FR-47)                                                    */
/* -------------------------------------------------------------------------- */

/**
 * FR-47: one count per branch per business date, submitted by the branch. `branchId` is
 * optional because the branch comes from the session; a staff member naming another branch
 * answers `404` (architecture 8.3, `resolveWriteBranch`). The business date is the server's,
 * never the client's.
 *
 * A subset of the branch's tracked products is accepted — the screen asks for all of them,
 * but a product added between render and submission must not make the count unsendable.
 */
export const dailyCountRequestSchema = z.strictObject({
  id: uuidSchema,
  branchId: uuidSchema.optional(),
  lines: z
    .array(
      z.strictObject({
        productId: uuidSchema,
        countedQuantity: z.int().min(0).max(MAX_COUNTED_QUANTITY),
      }),
    )
    .min(1)
    .max(MAX_COUNT_LINES),
});
export type DailyCountRequest = z.infer<typeof dailyCountRequestSchema>;

/** FR-47: the owner's decision, one per line with a non-zero variance. */
export const countDecisionRequestSchema = z.strictObject({
  decisions: z
    .array(z.strictObject({ productId: uuidSchema, decision: z.enum(VARIANCE_DECISIONS) }))
    .min(1)
    .max(MAX_COUNT_LINES),
});
export type CountDecisionRequest = z.infer<typeof countDecisionRequestSchema>;

/** One line of a stored count. No cost: the branch reads this screen (architecture 8.4). */
export type StockCountLineView = {
  productId: string;
  sku: string;
  name: string;
  countedQuantity: number;
  recordedQuantity: number;
  /** Counted minus recorded, as stored; the CHECK ties it to its two inputs. */
  variance: number;
  decision: StockCountDecision;
};

export type StockCountView = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  status: StockCountStatus;
  submittedBy: { role: Role; displayName: string };
  /** ISO 8601 UTC. */
  submittedAt: string;
  settledBy: { role: Role; displayName: string } | null;
  settledAt: string | null;
  lines: StockCountLineView[];
  varianceCount: number;
  confirmedCount: number;
  rejectedCount: number;
};

export type DailyCountResponse = { count: StockCountView; variances: StockCountLineView[] };
export type CountDecisionResponse = {
  count: StockCountView;
  movements: StockMovement[];
};

/** One row of the branch's count sheet: what the system thinks is on the shelf. */
export type DailyCountRow = {
  productId: string;
  sku: string;
  name: string;
  recordedQuantity: number;
  lowStockThreshold: number;
  isLowStock: boolean;
};

/** What `/stok-harian` renders (04-ui-plan.md 13.4). */
export type DailyCountSheet = {
  branch: { id: string; code: string; name: string };
  businessDate: string;
  /** Items at or below their threshold first: the ones most likely to be wrong (plan 13.4). */
  rows: DailyCountRow[];
  /** The count already sent for this business date, which makes the sheet read-only. */
  openCount: StockCountView | null;
  /** The newest settled count of this branch, so the branch sees the decision (FR-47). */
  lastSettled: StockCountView | null;
};

/** One line of the owner's "variances awaiting confirmation" list (04-ui-plan.md 13.15). */
export type PendingCountSummary = {
  id: string;
  branchId: string;
  branchName: string;
  branchCode: string;
  businessDate: string;
  varianceCount: number;
  submittedAt: string;
};
