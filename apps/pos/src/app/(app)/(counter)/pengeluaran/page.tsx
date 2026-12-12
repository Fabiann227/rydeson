import type { Metadata } from 'next';
import { getBranchExpenseSheet } from '@/features/cash/queries';
import { ExpenseScreen } from '@/features/cash/ui/expense-screen';
import { listBranchNotes } from '@/features/people/queries';
import { BranchNotesSection } from '@/features/people/ui/branch-notes-section';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope, resolveWriteBranch } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.expenses.title };
}

/**
 * Pengeluaran (FR-48, FR-49; 04-ui-plan.md 13.5): the branch of the session records what it
 * spent. Staff only — the owner records an expense for any branch from `/kelola-pengeluaran`
 * (architecture 8.5) — so the branch comes from the session and never from the URL.
 *
 * It also carries the branch's staff notes and the form that writes one (FR-52), which
 * 04-ui-plan.md 20 assumption 4 places in this screen's footer because the owner's six staff
 * menus have no "Catatan" entry and architecture 7.3 declares no staff note route.
 */
export default async function BranchExpensesPage() {
  const actor = await requirePageSession('cash.branchExpenses');
  const { messages, locale } = await getRequestMessages();
  const branchId = resolveWriteBranch(actor, null);
  const scope = resolveReadScope(actor, null);
  const sheet = getBranchExpenseSheet(branchId, scope, getClock());
  const notes = listBranchNotes(branchId, scope);

  return (
    <ExpenseScreen
      sheet={sheet}
      messages={messages}
      locale={locale}
      footer={<BranchNotesSection notes={notes} messages={messages} locale={locale} />}
    />
  );
}
