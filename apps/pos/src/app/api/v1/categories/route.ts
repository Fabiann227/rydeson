import { rolesWith } from '@/domain/permissions';
import { categoryRequestSchema } from '@/features/catalog/schema';
import { createCategory } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

export const POST = defineRoute({
  route: 'POST /api/v1/categories',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: categoryRequestSchema,
  handler: ({ body, actor }) => ({
    status: 201,
    body: { category: createCategory(body, actor, getClock()) },
  }),
});
