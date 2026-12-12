import { rolesWith } from '@/domain/permissions';
import { markNoteRead } from '@/features/people/service';
import { getClock } from '@/lib/clock';
import { defineRoute } from '@/lib/http/api-handler';
import { resolveReadScope } from '@/lib/scope';

/**
 * FR-52: the owner marks one note read. A guarded transition, not an idempotent write — a
 * second attempt answers `409 note_already_read` and changes nothing, so the record of who
 * read it first and when cannot be overwritten. Nothing unmarks a note, and no staff session
 * holds the permission (403).
 */
export const POST = defineRoute({
  route: 'POST /api/v1/staff-notes/{id}/read',
  access: rolesWith('people.manageNotes'),
  limit: 'changes',
  handler: ({ params, actor }) => ({
    status: 200,
    body: markNoteRead(params.id, resolveReadScope(actor, null), actor, getClock()),
  }),
});
