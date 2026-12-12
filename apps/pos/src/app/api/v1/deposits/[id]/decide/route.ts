import { rolesWith } from '@/domain/permissions';
import { depositDecisionRequestSchema } from '@/features/cash/schema';
import { decideDeposit } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/**
 * FR-51, flow 3: the owner confirms or rejects one submitted deposit.
 *
 * The body carries `expectedCashAmount`, the FR-50 figure the decision screen showed. The
 * server recomputes it inside the transaction and answers `409 expected_cash_changed` with
 * the new figure and the new variance when a void or a late expense has moved it, so the
 * owner always confirms a figure that is still true (flow 3 3c). The transition itself is
 * guarded: a deposit decided in another session answers `409 deposit_already_decided`.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/deposits/{id}/decide',
  access: rolesWith('cash.decideDeposit'),
  limit: 'changes',
  body: depositDecisionRequestSchema,
  handler: ({ body, params, actor, locale }) => ({
    status: 200,
    body: decideDeposit(params.id, body, resolveReadScope(actor, null), actor, locale, getClock()),
  }),
});
