import { rolesWith } from '@/domain/permissions';
import { getCatalog } from '@/features/checkout/queries';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * One branch's catalogue (FR-4, FR-6). Staff get their own branch whatever they ask for; the
 * owner must name a branch with `?branchId=`, because Kasir sells somewhere definite.
 */
export const GET = defineRoute({
  route: 'GET /api/v1/catalog',
  access: rolesWith('checkout.use'),
  limit: 'reads',
  handler: ({ actor, searchParams }) => ({
    status: 200,
    body: getCatalog(resolveWriteBranch(actor, searchParams.get('branchId')), getClock()),
  }),
});
