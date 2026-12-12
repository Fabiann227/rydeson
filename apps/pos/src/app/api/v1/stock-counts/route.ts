import { rolesWith } from '@/domain/permissions';
import { dailyCountRequestSchema } from '@/features/stock/schema';
import { submitDailyCount } from '@/features/stock/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-47: the branch reports what is on its shelves. **Staff only** — the owner settles a
 * count and never submits one (architecture 8.5) — so the branch comes from the session.
 * `branchId` may be sent and must then equal the session's branch; another branch is `404`.
 *
 * The submission changes no balance. Each differing line becomes a variance for the owner.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/stock-counts',
  access: rolesWith('stock.count'),
  limit: 'changes',
  body: dailyCountRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { count, replayed } = submitDailyCount(body, branchId, actor, getClock());
    return { status: replayed ? 200 : 201, body: count };
  },
});
