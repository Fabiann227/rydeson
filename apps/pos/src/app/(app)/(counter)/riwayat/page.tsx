import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { CounterHeading } from '@/components/page-layout';
import type { RawSearchParams } from '@/components/search-params';
import { businessDateOf } from '@/domain/time';
import { loadList, readSaleFilters, SalesLedger } from '@/features/sales/ui/sales-screen';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.sales.historyTitle };
}

/**
 * Riwayat Transaksi (04-ui-plan.md, 13.3): the one branch of this session, over any business
 * date, so a staff member can answer a customer's question about an earlier sale. No branch
 * filter and no branch column: there is only one branch here. No cost, profit or margin
 * anywhere (FR-41), and no void control (§8.5).
 *
 * The owner has the four-branch ledger at `/transaksi`, so they are sent there.
 */
export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('sales.list');
  if (actor.role === 'owner') {
    redirect('/transaksi');
  }
  const { messages, locale } = await getRequestMessages();
  const query = await searchParams;
  const scope = resolveReadScope(actor, null);
  const result = loadList(query, scope, messages);

  return (
    <>
      <CounterHeading screen={messages.sales.historyTitle} branchName={actor.branchName} />
      <div className="bg-surface border-line m-4 mt-0 border rounded-card p-4">
        <SalesLedger
          path="/riwayat"
          list={result.ok ? result.list : null}
          result={result}
          filters={readSaleFilters(query)}
          selectedId={null}
          showBranch={false}
          today={businessDateOf(getClock().now())}
          messages={messages}
          locale={locale}
        />
      </div>
    </>
  );
}
