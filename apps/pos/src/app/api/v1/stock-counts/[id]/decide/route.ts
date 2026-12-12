import { rolesWith } from '@/domain/permissions';
import { countDecisionRequestSchema } from '@/features/stock/schema';
import { decideStockCount } from '@/features/stock/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/**
 * FR-47: the owner confirms or rejects each variance of one submitted count. A confirmed
 * variance creates one adjustment movement with reason `stock_count`; a rejected one changes
 * nothing and stays visible to the branch.
 *
 * The transition is guarded, so a second decision answers `409 count_already_settled` rather
 * than adjusting the same stock twice.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/stock-counts/{id}/decide',
  access: rolesWith('stock.manage'),
  limit: 'changes',
  body: countDecisionRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: decideStockCount(params.id, body, resolveReadScope(actor, null), actor, getClock()),
  }),
});
