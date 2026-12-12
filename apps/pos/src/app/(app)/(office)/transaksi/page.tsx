import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { OfficePage } from '@/components/page-layout';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { businessDateOf } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import { loadList, readSaleFilters, SalesLedger } from '@/features/sales/ui/sales-screen';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.sales.transactionsTitle };
}

/**
 * Transaksi (04-ui-plan.md, 13.11): every branch's transactions, with the branch scope in the
 * URL so the view is shareable and survives a reload. A number search finds a sale whatever
 * the rail says, because the number carries the branch code.
 *
 * Staff hold `sales.list` for their own branch, so this page would render for them — in the
 * owner's shell, offering the owner's sixteen menus. Their ledger is `/riwayat`, and they are
 * sent there, mirroring the redirect that page already makes for the owner (finding S-3).
 */
export default async function TransactionsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('sales.list');
  if (actor.role === 'staff') {
    redirect('/riwayat');
  }
  const { messages, locale } = await getRequestMessages();
  const query = await searchParams;
  const branches = listSelectable(actor);
  const current = readBranchScope(singleParam(query.cabang), branches);
  const filters = readSaleFilters(query);
  const result = loadList(query, resolveReadScope(actor, current), messages);

  return (
    <OfficePage
      heading={messages.sales.transactionsTitle}
      scope={
        <BranchScopeRail
          path="/transaksi"
          branches={branches}
          current={current}
          keep={{ from: filters.from, to: filters.to, status: filters.status }}
          messages={messages}
        />
      }
    >
      <SalesLedger
        path="/transaksi"
        list={result.ok ? result.list : null}
        result={result}
        filters={filters}
        selectedId={null}
        showBranch={current === null}
        today={businessDateOf(getClock().now())}
        messages={messages}
        locale={locale}
      />
    </OfficePage>
  );
}
