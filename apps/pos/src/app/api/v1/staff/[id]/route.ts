import { rolesWith } from '@/domain/permissions';
import { updateStaffRequestSchema } from '@/features/staff/schema';
import { updateStaffAccount } from '@/features/staff/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/** FR-40: rename, move to another branch, deactivate. No endpoint changes a password. */
export const PATCH = defineRoute({
  route: 'PATCH /api/v1/staff/{id}',
  access: rolesWith('staff.manage'),
  limit: 'changes',
  body: updateStaffRequestSchema,
  handler: ({ body, params, actor }) => ({
    status: 200,
    body: { account: updateStaffAccount(params.id, body, actor, getClock()) },
  }),
});
