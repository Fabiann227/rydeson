import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine, SubNav } from '@/components/data-views';
import { quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { DomainError } from '@/domain/errors';
import { isUuid } from '@/domain/ids';
import { listSelectable } from '@/features/branches/queries';
import { getMonitor, getProductCard, listPendingCountSummaries } from '@/features/stock/queries';
import type { StockCard } from '@/features/stock/schema';
import type { Actor } from '@/lib/actor';
import { getRequestMessages } from '@/lib/i18n';
import { resolveReadScope, type BranchScope } from '@/lib/scope';
import { formatMessage } from '@/messages';
import { PendingCounts } from './pending-counts';
import { StockCardPanel } from './stock-card-panel';
import { StockTable, stockRowKey } from './stock-views';

/** 50 balance rows at a time; the rail and the lowest-first order are the way through them. */
const PAGE_SIZE = 50;

function loadCard(
  scope: BranchScope,
  branchId: string,
  productId: string,
  page: number,
): StockCard {
  try {
    return getProductCard(scope, branchId, productId, page);
  } catch (error) {
    // Unknown, out of scope, removed by a reset, or not tracked: the same answer for all.
    if (error instanceof DomainError && error.code === 'not_found') {
      notFound();
    }
    throw error;
  }
}

/**
 * Monitor Stok (04-ui-plan.md, 13.15 and 13.16): every balance in scope, lowest first, with
 * its place named; and for the selected (branch, product) pair the stock card with its entry
 * form and its ledger beside the list from 1024 px, on its own page below that.
 */
export async function StockScreen({
  actor,
  selected,
  scopeParam,
  page,
}: {
  actor: Actor;
  selected: { branchId: string; productId: string } | null;
  scopeParam: string | undefined;
  page: number;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.stock;
  const branches = listSelectable(actor);
  const current = readBranchScope(scopeParam, branches);
  const scope = resolveReadScope(actor, current);
  const monitor = getMonitor(scope);

  if (selected && (!isUuid(selected.branchId) || !isUuid(selected.productId))) {
    notFound();
  }
  const card = selected ? loadCard(scope, selected.branchId, selected.productId, page) : null;
  const listPage = Math.max(1, page);
  const rows = card ? monitor.rows : monitor.rows.slice(0, listPage * PAGE_SIZE);
  const zeroCount = monitor.rows.filter((row) => row.quantityOnHand === 0).length;
  const pending = listPendingCountSummaries(scope);

  return (
    <OfficePage
      heading={text.title}
      note={text.intro}
      action={
        <Link href="/distribusi/baru" className="btn btn-outline">
          {messages.distribution.newDistribution}
        </Link>
      }
      subNav={
        <SubNav
          label={text.views}
          views={[
            { href: '/monitor-stok', label: text.viewProducts, current: true },
            { href: '/monitor-stok/bahan', label: text.viewSupplies, current: false },
          ]}
        />
      }
      scope={
        <BranchScopeRail
          path="/monitor-stok"
          branches={branches}
          current={current}
          messages={messages}
        />
      }
    >
      <FigureBand
        figures={[
          { label: text.figureBelow, value: quantity(monitor.lowStockCount) },
          { label: text.figureZero, value: quantity(zeroCount) },
          {
            label: text.figurePendingVariance,
            value: quantity(pending.reduce((sum, count) => sum + count.varianceCount, 0)),
          },
        ]}
      />

      <PendingCounts counts={pending} messages={messages} locale={locale} />

      <p className="text-ink-muted mt-4 text-sm">{text.selectPrompt}</p>

      <div className="mt-2 lg:flex lg:items-start lg:gap-6">
        <div className={`min-w-0 flex-1 ${card ? 'max-lg:hidden' : ''}`}>
          {monitor.rows.length === 0 ? (
            <EmptyState
              message={current === null ? text.empty : text.emptyFilter}
              action={
                <Link href="/produk" className="pos-link inline-flex min-h-11 items-center">
                  {text.openProducts}
                </Link>
              }
            />
          ) : (
            <>
              <ResultLine>
                {formatMessage(messages.common.showing, {
                  from: 1,
                  to: rows.length,
                  total: monitor.rows.length,
                })}
              </ResultLine>
              <StockTable
                rows={rows}
                selectedKey={
                  card
                    ? stockRowKey({ branchId: card.branch.id, productId: card.product.id })
                    : null
                }
                showBranch={current === null}
                messages={messages}
              />
              {rows.length < monitor.rows.length ? (
                <p className="mt-4">
                  <Link
                    href={`/monitor-stok?${new URLSearchParams({
                      ...(current ? { cabang: current } : {}),
                      page: String(listPage + 1),
                    }).toString()}`}
                    className="btn btn-outline"
                  >
                    {text.next50}
                  </Link>
                </p>
              ) : null}
            </>
          )}
        </div>

        {/* The pane is given width only when a card is open: an empty 480 px pane would
            squeeze the balance table to a third of the content width at 1024 px. */}
        {card ? (
          <aside
            aria-labelledby="kartu-judul"
            className="lg:border-line max-w-3xl lg:sticky lg:top-0 lg:max-h-dvh lg:w-120 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:pl-6 xl:w-160"
          >
            <StockCardPanel card={card} messages={messages} locale={locale} />
          </aside>
        ) : null}
      </div>
    </OfficePage>
  );
}
