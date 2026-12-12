import { rolesWith } from '@/domain/permissions';
import { voidSaleRequestSchema } from '@/features/sales/schema';
import { voidSale } from '@/features/sales/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/** FR-28: owner only. A sale outside the actor's scope answers 404, never 403 (FR-41). */
export const POST = defineRoute({
  route: 'POST /api/v1/sales/{id}/void',
  access: rolesWith('sales.void'),
  limit: 'changes',
  body: voidSaleRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: {
      sale: voidSale(params.id, body.reason, resolveReadScope(actor, null), actor, getClock()),
    },
  }),
});
