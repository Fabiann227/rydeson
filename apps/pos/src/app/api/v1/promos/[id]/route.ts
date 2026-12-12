import { rolesWith } from '@/domain/permissions';
import { businessDateOf } from '@/domain/time';
import { updatePromoRequestSchema } from '@/features/promos/schema';
import { updatePromo } from '@/features/promos/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-55: the owner deactivates a promo, or edits one that has not been claimed yet.
 *
 * `{ "isActive": false }` is always allowed. Any other field, and switching a claimed promo
 * back on, answers `409 promo_has_claims` and changes nothing — enforced in the service from
 * the stored claim count, not by hiding the form.
 */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/promos/{id}',
  access: rolesWith('promos.manage'),
  limit: 'changes',
  body: updatePromoRequestSchema,
  handler: ({ params, body, actor, locale }) => {
    const clock = getClock();
    return {
      status: 200,
      body: updatePromo(params.id, body, actor, locale, clock, businessDateOf(clock.now())),
    };
  },
});
