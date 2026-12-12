import { rolesWith } from '@/domain/permissions';
import { depositRequestSchema } from '@/features/cash/schema';
import { submitDeposit } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-50, FR-51: the branch hands over the day's cash. **Staff only** — the owner confirms a
 * deposit and never submits one (architecture 8.5) — so the branch and the business date come
 * from the session and the server clock (flow 2 4c).
 *
 * `expectedCashAmount` is the figure the screen showed. The server recomputes it and answers
 * `409 expected_cash_changed` when it has moved, so a stored snapshot is always a figure that
 * was true when the money was handed over.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/deposits',
  access: rolesWith('cash.submitDeposit'),
  limit: 'changes',
  body: depositRequestSchema,
  handler: ({ body, actor, locale }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { deposit, replayed } = submitDeposit(body, branchId, actor, locale, getClock());
    return { status: replayed ? 200 : 201, body: deposit };
  },
});
