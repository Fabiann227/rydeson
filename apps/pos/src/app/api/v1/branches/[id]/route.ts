import { rolesWith } from '@/domain/permissions';
import { updateBranchRequestSchema } from '@/features/branches/schema';
import { deleteBranch, updateBranch } from '@/features/branches/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/** FR-38, FR-36: rename, move city, switch the branch's tax, activate or deactivate. */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/branches/{id}',
  access: rolesWith('branches.manage'),
  limit: 'changes',
  body: updateBranchRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: { branch: updateBranch(params.id, body, actor, getClock()) },
  }),
});

/** FR-38: only a branch with no record of its own can be deleted. */
export const DELETE = defineRoute({
  route: 'DELETE /api/v1/branches/{id}',
  access: rolesWith('branches.manage'),
  limit: 'changes',
  handler: ({ params, actor }) => {
    deleteBranch(params.id, actor, getClock());
    return { status: 204 };
  },
});
