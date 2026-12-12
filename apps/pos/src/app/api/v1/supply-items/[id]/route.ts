import { rolesWith } from '@/domain/permissions';
import { updateSupplyItemRequestSchema } from '@/features/catalog/schema';
import { updateSupplyItem } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-45, and the rewrite-on-cost-change rule of FR-43: a new cost per unit also rewrites the
 * HPP of every product whose cost is derived from a recipe holding this item, in the same
 * transaction. `rewrittenProductCount` is what the screen states afterwards.
 */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/supply-items/{id}',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: updateSupplyItemRequestSchema,
  handler: ({ body, params, actor }) => {
    const { item, rewrittenProductCount } = updateSupplyItem(params.id, body, actor, getClock());
    return { status: 200, body: { item, rewrittenProductCount } };
  },
});
