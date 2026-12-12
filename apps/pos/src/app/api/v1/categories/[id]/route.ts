import { rolesWith } from '@/domain/permissions';
import { categoryRequestSchema } from '@/features/catalog/schema';
import { deleteCategory, renameCategory } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

export const PATCH = defineRoute({
  route: 'PATCH /api/v1/categories/{id}',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: categoryRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: { category: renameCategory(params.id, body, actor, getClock()) },
  }),
});

export const DELETE = defineRoute({
  route: 'DELETE /api/v1/categories/{id}',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  handler: ({ params, actor }) => {
    deleteCategory(params.id, actor, getClock());
    return { status: 204 };
  },
});
