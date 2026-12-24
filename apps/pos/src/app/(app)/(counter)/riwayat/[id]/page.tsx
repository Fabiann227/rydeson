import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { CounterHeading } from '@/components/page-layout';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { withQuery } from '@/components/range-picker';
import { PrintButton } from '@/features/checkout/ui/print-button';
import { Receipt } from '@/features/checkout/ui/receipt';
import { loadSale, readSaleFilters } from '@/features/sales/ui/sales-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.sales.detailHeading };
}

/**
 * One earlier sale of this branch, as its receipt (04-ui-plan.md, 13.3). A sale number that
 * exists at another branch renders the not-found page, with wording that never reveals that
 * another branch holds it (FR-41). **No void control is rendered**, because staff may not
 * void — and a direct POST is refused by the server as well (§8.5).
 */
export default async function HistoryDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('sales.view');
  if (actor.role === 'owner') {
    redirect('/transaksi');
  }
  const { messages, locale } = await getRequestMessages();
  const { id } = await params;
  const query = await searchParams;
  const sale = loadSale(id, resolveReadScope(actor, null));
  const backHref = withQuery('/riwayat', {
    ...readSaleFilters(query),
    page: singleParam(query.page),
  });

  return (
    <>
      <CounterHeading screen={messages.sales.historyTitle} branchName={actor.branchName} />
      <div className="bg-surface border-line m-4 mt-0 max-w-xl border rounded-card p-4">
        <p className="mb-3 print:hidden">
          <Link href={backHref} className="pos-link inline-flex min-h-12 items-center">
            {messages.sales.backToList}
          </Link>
        </p>
        <div className="mb-3 flex items-center justify-between gap-3 print:hidden">
          <h2 className="pos-label">{messages.receipt.heading}</h2>
          <PrintButton />
        </div>
        <Receipt sale={sale} messages={messages} locale={locale} />
      </div>
    </>
  );
}
