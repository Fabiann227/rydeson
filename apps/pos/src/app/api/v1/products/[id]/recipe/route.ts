import { rolesWith } from '@/domain/permissions';
import { recipeRequestSchema } from '@/features/catalog/schema';
import { setRecipe } from '@/features/catalog/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-43: replace one product's recipe and choose whether its HPP is entered by hand or
 * derived from the recipe. `PUT`, not `PATCH`: the components are replaced as a whole, so a
 * removed row is removed by sending the set without it.
 *
 * FR-44: nothing here moves supply stock, and nothing ever will — ingredient stock changes
 * only through a distribution or a confirmed count.
 */
export const PUT = defineRoute({
  route: 'PUT /api/v1/products/{id}/recipe',
  access: rolesWith('catalog.manage'),
  limit: 'changes',
  body: recipeRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: setRecipe(params.id, body, actor, getClock()),
  }),
});
