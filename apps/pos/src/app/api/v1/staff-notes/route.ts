import { rolesWith } from '@/domain/permissions';
import { staffNoteRequestSchema } from '@/features/people/schema';
import { writeStaffNote } from '@/features/people/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-52: branch staff write an operational note for the owner. **Staff only** — the owner
 * reads notes and marks them read, and writes none (architecture 8.5) — so the author and
 * the branch come from the session.
 */
export const POST = defineRoute({
  route: 'POST /api/v1/staff-notes',
  access: rolesWith('people.writeNote'),
  limit: 'changes',
  body: staffNoteRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { result, replayed } = writeStaffNote(body, branchId, actor, getClock());
    return { status: replayed ? 200 : 201, body: result };
  },
});
