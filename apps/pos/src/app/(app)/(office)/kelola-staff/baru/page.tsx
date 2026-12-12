import type { Metadata } from 'next';
import { StaffScreen } from '@/features/staff/ui/staff-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.staffAdmin.addHeading };
}

export default async function NewStaffPage() {
  const actor = await requirePageSession('staff.manage');
  return <StaffScreen actor={actor} selection={{ kind: 'new' }} />;
}
