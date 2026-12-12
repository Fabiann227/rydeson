import { rolesWith } from '@/domain/permissions';
import { attendanceRequestSchema } from '@/features/people/schema';
import { recordAttendance } from '@/features/people/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveWriteBranch } from '@/lib/scope';

/**
 * FR-53, FR-54: the staff member clocks in or out. **Staff only** — the owner monitors
 * attendance and never clocks in (architecture 8.5) — so the staff account, the branch, the
 * business date and the instant all come from the session and the server clock (flow 7 3b).
 *
 * **The request schema has no image property and `strictObject` refuses an unknown one**, so
 * a body carrying `image`, `photo` or a data URL answers `422 validation_failed` instead of
 * being ignored. Nothing in this handler, the service, the repository or the schema can
 * accept, store or forward a byte of image data (NFR-15, ADR 0009).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/attendance',
  access: rolesWith('people.recordAttendance'),
  limit: 'changes',
  body: attendanceRequestSchema,
  handler: ({ body, actor }) => {
    const branchId = resolveWriteBranch(actor, body.branchId ?? null);
    const { result, replayed } = recordAttendance(body, branchId, actor, getClock());
    return { status: replayed ? 200 : 201, body: result };
  },
});
