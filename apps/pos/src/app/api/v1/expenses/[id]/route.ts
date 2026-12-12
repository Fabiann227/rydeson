import { rolesWith } from '@/domain/permissions';
import { expenseUpdateRequestSchema } from '@/features/cash/schema';
import { updateExpense } from '@/features/cash/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/**
 * FR-48: the owner corrects an expense. The branch and the business date are not editable;
 * the amount and the source are locked once petty cash has paid for it, because the ledger
 * row that took the money out is append-only (`petty_cash_locked`).
 */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/expenses/{id}',
  access: rolesWith('cash.manageExpenses'),
  limit: 'changes',
  body: expenseUpdateRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: updateExpense(params.id, body, resolveReadScope(actor, null), actor, getClock()),
  }),
});
