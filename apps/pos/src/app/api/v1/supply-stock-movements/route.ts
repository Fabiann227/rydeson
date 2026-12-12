import { rolesWith } from '@/domain/permissions';
import { supplyStockEntryRequestSchema } from '@/features/supply/schema';
import { recordSupplyStockEntry } from '@/features/supply/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-25, the supply half: a stock-in or an adjustment for one item at the central store or at
 * one branch. Owner only, so the location is named in the body — and it is a `location`
 * rather than a `branchId`, because the central store is not a branch (ADR 0008).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/supply-stock-movements',
  access: rolesWith('stock.manage'),
  limit: 'changes',
  body: supplyStockEntryRequestSchema,
  handler: ({ body, actor }) => {
    const { entry, replayed } = recordSupplyStockEntry(body, actor, getClock());
    return { status: replayed ? 200 : 201, body: entry };
  },
});
