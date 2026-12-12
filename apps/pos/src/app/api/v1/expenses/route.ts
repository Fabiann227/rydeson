import { rolesWith } from '@/domain/permissions';
import { expenseRequestSchema } from '@/features/cash/schema';
import { recordExpense } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-48, FR-49: one expense for one branch. Staff record their own branch's spending and may
 * omit `branchId`; the owner records for any branch and must name it. The business date is
 * the server's, never the client's (flow 2 4c applies to the expense screen too).
 *
 * `source: "petty_cash"` moves that branch's petty-cash balance in the same transaction and
 * is refused with the balance stated when it would go below zero (flow 2 3a).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/expenses',
  access: rolesWith('cash.recordExpense'),
  limit: 'changes',
  body: expenseRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { expense, replayed } = recordExpense(body, branchId, actor, getClock());
    return { status: replayed ? 200 : 201, body: expense };
  },
});
