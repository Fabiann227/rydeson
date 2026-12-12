import type { Metadata } from 'next';
import { BranchesScreen } from '@/features/branches/ui/branches-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.branchAdmin.editHeading };
}

export default async function EditBranchPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageSession('branches.manage');
  const { id } = await params;
  return <BranchesScreen selection={{ kind: 'edit', id }} />;
}
