import { rolesWith } from '@/domain/permissions';
import { expenseVoidRequestSchema } from '@/features/cash/schema';
import { voidExpenseById } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/**
 * FR-48: the owner voids an expense. `recorded → void` only and guarded, so a second void
 * answers `409 expense_already_void`. A voided petty-cash expense puts the money back on the
 * branch's balance through its `expense_void` ledger row, in the same transaction.
 *
 * A voided expense stops counting towards the expected cash of its branch and date (FR-50),
 * which is why the deposit decision recomputes that figure (flow 3 3c).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/expenses/{id}/void',
  access: rolesWith('cash.manageExpenses'),
  limit: 'changes',
  body: expenseVoidRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: voidExpenseById(params.id, body, resolveReadScope(actor, null), actor, getClock()),
  }),
});
