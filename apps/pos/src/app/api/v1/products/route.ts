import { rolesWith } from '@/domain/permissions';
import { createProductRequestSchema } from '@/features/catalog/schema';
import { createProduct } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

export const POST = defineRoute({
  route: 'POST /api/v1/products',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: createProductRequestSchema,
  handler: ({ body, actor }) => ({
    status: 201,
    body: { product: createProduct(body, actor, getClock()) },
  }),
});
