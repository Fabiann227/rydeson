import { rolesWith } from '@/domain/permissions';
import { createSupplyItemRequestSchema } from '@/features/catalog/schema';
import { createSupplyItem } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-45: an ingredient or packaging item, held centrally and at every branch from the moment
 * it exists. Owner only; items are business-wide, so there is no branch to resolve.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/supply-items',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: createSupplyItemRequestSchema,
  handler: ({ body, actor }) => {
    const { item, replayed } = createSupplyItem(body, actor, getClock());
    return { status: replayed ? 200 : 201, body: { item } };
  },
});
