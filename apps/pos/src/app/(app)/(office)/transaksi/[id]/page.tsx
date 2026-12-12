import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { date } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { withQuery } from '@/components/range-picker';
import { type RawSearchParams } from '@/components/search-params';
import { PrintButton } from '@/features/checkout/ui/print-button';
import { Receipt } from '@/features/checkout/ui/receipt';
import { loadSale, readSaleFilters } from '@/features/sales/ui/sales-screen';
import { VoidSale } from '@/features/sales/ui/void-sale';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.sales.detailHeading };
}

/**
 * One transaction: the receipt, and under it the void section (04-ui-plan.md, 13.11). The
 * void is an inline confirmation that states the consequence by name — which branch the stock
 * returns to and which business date's figures change — and never a dialog (FR-28).
 *
 * Staff hold `sales.view` for their own branch but may never void; their receipt is at
 * `/riwayat/[id]`, which renders no void control, so they are sent there (finding S-3).
 */
export default async function TransactionDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('sales.view');
  const { id } = await params;
  if (actor.role === 'staff') {
    redirect(`/riwayat/${id}`);
  }
  const { messages, locale } = await getRequestMessages();
  const query = await searchParams;
  const sale = loadSale(id, resolveReadScope(actor, null));
  const backHref = withQuery('/transaksi', readSaleFilters(query));

  return (
    <OfficePage
      heading={messages.sales.detailHeading}
      action={
        <Link href={backHref} className="pos-link inline-flex min-h-11 items-center print:hidden">
          {messages.sales.backToList}
        </Link>
      }
    >
      <div className="max-w-xl">
        <div className="mb-3 flex items-center justify-between gap-3 print:hidden">
          <h2 className="pos-label">{messages.receipt.heading}</h2>
          <PrintButton />
        </div>
        <Receipt sale={sale} messages={messages} locale={locale} />
        <VoidSale
          saleId={sale.id}
          saleNumber={sale.saleNumber}
          status={sale.status}
          branchName={sale.branch.name}
          businessDate={date(sale.businessDate, locale)}
        />
      </div>
    </OfficePage>
  );
}
