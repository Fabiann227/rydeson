import { rolesWith } from '@/domain/permissions';
import { createStaffRequestSchema } from '@/features/staff/schema';
import { createStaffAccount } from '@/features/staff/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';

/**
 * FR-40. Owner only. `role` is not in the request schema: this endpoint always writes
 * `role = 'staff'` and the partial unique index allows exactly one owner row.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/staff',
  access: rolesWith('staff.manage'),
  limit: 'changes',
  body: createStaffRequestSchema,
  handler: async ({ body, actor }) => {
    const { account, replayed } = await createStaffAccount(body, actor, getClock());
    return { status: replayed ? 200 : 201, body: { account } };
  },
});
