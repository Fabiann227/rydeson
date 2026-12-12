import { rolesWith } from '@/domain/permissions';
import { updateProductRequestSchema } from '@/features/catalog/schema';
import { updateProduct } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

export const PATCH = defineRoute({
  route: 'PATCH /api/v1/products/{id}',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: updateProductRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: { product: updateProduct(params.id, body, actor, getClock()) },
  }),
});
