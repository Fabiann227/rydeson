import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isUuid } from '@/domain/ids';
import { getStockCount } from '@/features/stock/queries';
import { CountDecisionScreen } from '@/features/stock/ui/count-decision-screen';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404, requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.dailyCount.decisionTitle };
}

/**
 * The owner's decision on one submitted count (FR-47, 04-ui-plan.md 13.15). A count of a
 * branch outside the scope is answered exactly as a missing one, with 404 (FR-41).
 */
export default async function StockCountPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageSession('stock.manage');
  const { messages, locale } = await getRequestMessages();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const count = loadOr404(() => getStockCount(resolveReadScope(actor, null), id));
  return <CountDecisionScreen count={count} messages={messages} locale={locale} />;
}
