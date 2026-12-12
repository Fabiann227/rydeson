import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { ManageExpensesScreen } from '@/features/cash/ui/manage-expenses-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.expenses.manageTitle };
}

/**
 * Kelola Pengeluaran (FR-48; 04-ui-plan.md 13.20). Owner only: editing, voiding and seeing
 * every branch's expenses are the owner's (architecture 8.5). The branch scope lives in
 * `?cabang=`, the range and the two filters in the other URL parameters.
 */
export default async function ManageExpensesPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('cash.manageExpenses');
  return <ManageExpensesScreen actor={actor} query={await searchParams} />;
}
