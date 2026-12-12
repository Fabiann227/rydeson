import type { Metadata } from 'next';
import { StaffScreen } from '@/features/staff/ui/staff-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.staffAdmin.editHeading };
}

export default async function EditStaffPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageSession('staff.manage');
  const { id } = await params;
  return <StaffScreen actor={actor} selection={{ kind: 'edit', id }} />;
}
