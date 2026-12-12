import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { StaffNotesScreen } from '@/features/people/ui/staff-notes-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.staffNotes.title };
}

/**
 * Catatan Karyawan (FR-52; 04-ui-plan.md 13.21). Owner only: reading every branch's notes
 * and marking one read are the owner's (architecture 8.5). The branch scope lives in
 * `?cabang=`, the range and the status filter in the other URL parameters (ADR 0010).
 */
export default async function StaffNotesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('people.manageNotes');
  return <StaffNotesScreen actor={actor} query={await searchParams} />;
}
