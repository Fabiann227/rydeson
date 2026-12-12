import type { Metadata } from 'next';
import { BranchesScreen } from '@/features/branches/ui/branches-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.branchAdmin.addHeading };
}

export default async function NewBranchPage() {
  await requirePageSession('branches.manage');
  return <BranchesScreen selection={{ kind: 'new' }} />;
}
