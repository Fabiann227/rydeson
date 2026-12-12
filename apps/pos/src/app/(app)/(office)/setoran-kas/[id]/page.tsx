import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isUuid } from '@/domain/ids';
import { getDepositDecision } from '@/features/cash/queries';
import { DepositDecisionScreen } from '@/features/cash/ui/deposit-decision-screen';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404, requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.deposits.queueTitle };
}

/**
 * The owner's decision on one deposit (FR-51, flow 3). The FR-50 arithmetic is recomputed
 * here, at render time, and the figure this page shows is the one the decision carries back
 * to the server, which refuses it if it has moved since (flow 3 3c).
 *
 * A deposit of a branch outside the scope is answered exactly as a missing one, with 404.
 */
export default async function DepositDecisionPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageSession('cash.decideDeposit');
  const { messages, locale } = await getRequestMessages();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const view = loadOr404(() => getDepositDecision(resolveReadScope(actor, null), id));
  return <DepositDecisionScreen view={view} messages={messages} locale={locale} />;
}
