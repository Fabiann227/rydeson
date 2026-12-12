import type { Metadata } from 'next';
import { getDepositSheet } from '@/features/cash/queries';
import { DepositSheetScreen } from '@/features/cash/ui/deposit-sheet-screen';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope, resolveWriteBranch } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.deposits.title };
}

/**
 * Setor Kas (FR-50, FR-51; 04-ui-plan.md 13.6): the branch hands over the day's cash. Staff
 * only — the owner confirms a deposit and never submits one (architecture 8.5) — so the
 * branch and the business date come from the session and the server clock (flow 2 4c).
 */
export default async function DepositCashPage() {
  const actor = await requirePageSession('cash.submitDeposit');
  const { messages, locale } = await getRequestMessages();
  const branchId = resolveWriteBranch(actor, null);
  const sheet = getDepositSheet(branchId, resolveReadScope(actor, null), getClock());

  return <DepositSheetScreen sheet={sheet} messages={messages} locale={locale} />;
}
