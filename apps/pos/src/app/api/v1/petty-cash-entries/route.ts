import { rolesWith } from '@/domain/permissions';
import { pettyCashTopUpRequestSchema } from '@/features/cash/schema';
import { topUpPettyCash } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-49: the owner tops up one branch's petty cash. Owner only, so the branch is named in the
 * body. The entry and the new balance move together under the guarded update that keeps
 * invariant C true; the client's `id` is the replay guard, so a resend tops up once.
 *
 * There is no endpoint that takes money out of petty cash directly: it leaves only as an
 * expense with `source: "petty_cash"`, which is what makes the ledger readable.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/petty-cash-entries',
  access: rolesWith('cash.managePettyCash'),
  limit: 'changes',
  body: pettyCashTopUpRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId);
    const { result, replayed } = topUpPettyCash({ ...body, branchId }, actor, getClock());
    return { status: replayed ? 200 : 201, body: result };
  },
});
