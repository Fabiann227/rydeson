import type { Metadata } from 'next';
import { getAttendanceToday } from '@/features/people/queries';
import { AttendanceScreen } from '@/features/people/ui/attendance-screen';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope, resolveWriteBranch } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.attendance.title };
}

/**
 * Absensi (FR-53, FR-54, NFR-15; 04-ui-plan.md 13.8): the staff member records that they
 * were at the branch when the shift started. Staff only — the owner monitors attendance from
 * `/absensi-karyawan` and clocks in nowhere (architecture 8.5).
 *
 * `Permissions-Policy: camera=(self)` is set for this path only, in `next.config.ts`; every
 * other path keeps `camera=()`.
 */
export default async function AttendancePage() {
  const actor = await requirePageSession('people.recordAttendance');
  const { messages, locale } = await getRequestMessages();
  const branchId = resolveWriteBranch(actor, null);
  const view = getAttendanceToday(
    branchId,
    actor.userId,
    actor.displayName,
    resolveReadScope(actor, null),
    getClock(),
  );

  return <AttendanceScreen view={view} messages={messages} locale={locale} />;
}
