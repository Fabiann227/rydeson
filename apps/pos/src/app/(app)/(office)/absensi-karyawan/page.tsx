import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { StaffAttendanceScreen } from '@/features/people/ui/staff-attendance-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.attendance.monitorTitle };
}

/**
 * Absensi Karyawan (FR-53, FR-54; 04-ui-plan.md 13.22). Owner only. The scope comes from the
 * database per request (ADR 0010); the "Foto" column holds a marker in words and the page
 * states that no image was ever stored.
 */
export default async function StaffAttendancePage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('people.monitorAttendance');
  return <StaffAttendanceScreen actor={actor} query={await searchParams} />;
}
