import { rolesWith } from '@/domain/permissions';
import { businessDateOf } from '@/domain/time';
import { createPromoRequestSchema } from '@/features/promos/schema';
import { createPromo } from '@/features/promos/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-55, FR-57: the owner creates a promo. Owner only — `promos.manage` is not a staff
 * permission (architecture 8.5), so a staff session answers 403 before anything is read.
 *
 * The answer carries the caption `promoCaption` derives, so the owner can copy it at once.
 * Nothing is published: the application has no outbound call and no code that could make one.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/promos',
  access: rolesWith('promos.manage'),
  limit: 'changes',
  body: createPromoRequestSchema,
  handler: ({ body, actor, locale }) => {
    const clock = getClock();
    const { result, replayed } = createPromo(
      body,
      actor,
      locale,
      clock,
      businessDateOf(clock.now()),
    );
    return { status: replayed ? 200 : 201, body: result };
  },
});
