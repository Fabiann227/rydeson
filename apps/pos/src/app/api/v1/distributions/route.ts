import { rolesWith } from '@/domain/permissions';
import { distributionRequestSchema } from '@/features/supply/schema';
import { createDistribution } from '@/features/supply/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-46: one distribution between the central store and one branch, in either direction, in
 * one action. Owner only, so the branch is named in the body; a line above the source balance
 * refuses the whole request and moves nothing.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/distributions',
  access: rolesWith('stock.manage'),
  limit: 'changes',
  body: distributionRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId);
    const { distribution, replayed } = createDistribution({ ...body, branchId }, actor, getClock());
    return { status: replayed ? 200 : 201, body: { distribution } };
  },
});
