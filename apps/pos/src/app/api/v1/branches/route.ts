import { rolesWith } from '@/domain/permissions';
import { createBranchRequestSchema } from '@/features/branches/schema';
import { createBranch } from '@/features/branches/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/** FR-38. Owner only; the new branch is active and unprotected. */
export const POST = defineRoute({
  route: 'POST /api/v1/branches',
  access: rolesWith('branches.manage'),
  limit: 'changes',
  body: createBranchRequestSchema,
  handler: ({ body, actor }) => {
    const { branch, replayed } = createBranch(body, actor, getClock());
    return { status: replayed ? 200 : 201, body: { branch } };
  },
});
