import type { Metadata } from 'next';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { StaffScreen } from '@/features/staff/ui/staff-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.staffAdmin.title };
}

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('staff.manage');
  const query = await searchParams;
  return (
    <StaffScreen
      actor={actor}
      selection={{ kind: 'none' }}
      scopeParam={singleParam(query.cabang)}
    />
  );
}
