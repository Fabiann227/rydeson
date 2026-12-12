import { rolesWith } from '@/domain/permissions';
import { productStockEntryRequestSchema } from '@/features/stock/schema';
import { recordProductStockEntry } from '@/features/stock/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-25: a stock-in or an adjustment for one tracked product at one branch. Owner only, so
 * the branch is named in the body (architecture 8.3). Renamed from
 * `POST /api/v1/stock-movements` in revision 2, now that there is a second ledger.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/product-stock-movements',
  access: rolesWith('stock.manage'),
  limit: 'changes',
  body: productStockEntryRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId);
    const { entry, replayed } = recordProductStockEntry(body, branchId, actor, getClock());
    return { status: replayed ? 200 : 201, body: entry };
  },
});
