import { rolesWith } from '@/domain/permissions';
import { completeSaleRequestSchema } from '@/features/checkout/schema';
import { completeSale } from '@/features/checkout/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-5 to FR-20, FR-56. The branch is resolved from the session for staff and from the body
 * for the owner (architecture 8.3), so a sale is recorded against the branch of the session
 * and against no other, whatever the request contains (F-4).
 *
 * `promo` carries the one claim a sale may record. The claim is written inside this sale's
 * transaction: there is no endpoint that claims a promo on its own, because FR-56 says a
 * claim exists only as part of a stored sale. `locale` is passed through for the one outbox
 * message the claim that reaches a promo's maximum appends (architecture 10.4).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/sales',
  access: rolesWith('checkout.use'),
  limit: 'sales',
  body: completeSaleRequestSchema,
  handler: ({ body, actor, locale }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { sale, replayed } = completeSale(body, branchId, actor, locale, getClock());
    return { status: replayed ? 200 : 201, body: { sale } };
  },
});
