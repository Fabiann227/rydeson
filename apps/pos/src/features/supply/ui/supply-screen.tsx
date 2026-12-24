import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BranchScopeRail, readLocationScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine, SubNav } from '@/components/data-views';
import { quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { DomainError } from '@/domain/errors';
import { isUuid } from '@/domain/ids';
import { CENTRAL_LOCATION_PARAM, type StockLocation } from '@/domain/supply';
import { listSelectable } from '@/features/branches/queries';
import type { Actor } from '@/lib/actor';
import { getRequestMessages } from '@/lib/i18n';
import { formatMessage } from '@/messages';
import { getSupplyCard, getSupplyMonitor } from '../queries';
import { resolveSupplyScope, type SupplyBalanceView, type SupplyCard } from '../schema';
import { SupplyCardPanel } from './supply-card-panel';
import { SupplyTable, supplyRowKey } from './supply-views';

/** 50 balance rows at a time; the rail and the lowest-first order are the way through them. */
const PAGE_SIZE = 50;

function loadCard(
  scope: ReturnType<typeof resolveSupplyScope>,
  location: StockLocation,
  supplyItemId: string,
  page: number,
  centralName: string,
): SupplyCard {
  try {
    return getSupplyCard(scope, location, supplyItemId, page, centralName);
  } catch (error) {
    // Unknown, out of scope, or removed by a reset: the same answer for all of them.
    if (error instanceof DomainError && error.code === 'not_found') {
      notFound();
    }
    throw error;
  }
}

/**
 * Monitor Stok, sub-view "Bahan & kemasan" (04-ui-plan.md 13.15, 13.16): every supply
 * balance in scope, lowest first, with its place named — the central store first, then the
 * branches — and the selected balance's card beside the list from 1024 px.
 *
 * Nothing here is a cost: the per-unit cost belongs to Bahan & kemasan (§8.4).
 */
export async function SupplyScreen({
  actor,
  selected,
  scopeParam,
  page,
}: {
  actor: Actor;
  /** The (location, item) pair of the open card, from the path and `?lokasi=`. */
  selected: { supplyItemId: string; locationParam: string | undefined } | null;
  scopeParam: string | undefined;
  page: number;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.supplyStock;
  const branches = listSelectable(actor);
  const current = readLocationScope(scopeParam, branches, CENTRAL_LOCATION_PARAM);
  const scope = resolveSupplyScope(actor, current ?? undefined);
  const monitor = getSupplyMonitor(scope, text.central);

  let card: SupplyCard | null = null;
  if (selected) {
    if (!isUuid(selected.supplyItemId)) {
      notFound();
    }
    const asked = selected.locationParam;
    if (asked !== undefined && asked !== CENTRAL_LOCATION_PARAM && !isUuid(asked)) {
      notFound();
    }
    const location: StockLocation =
      asked === undefined || asked === CENTRAL_LOCATION_PARAM
        ? { kind: 'central' }
        : { kind: 'branch', branchId: asked };
    // The card's own location decides the scope it is read in, so a direct link works.
    const cardScope = resolveSupplyScope(
      actor,
      location.kind === 'central' ? CENTRAL_LOCATION_PARAM : location.branchId,
    );
    card = loadCard(cardScope, location, selected.supplyItemId, page, text.central);
  }

  const listPage = Math.max(1, page);
  const rows = card ? monitor.rows : monitor.rows.slice(0, listPage * PAGE_SIZE);

  return (
    <OfficePage
      heading={messages.stock.title}
      note={text.intro}
      action={
        <Link href="/distribusi/baru" className="btn btn-outline">
          {messages.distribution.newDistribution}
        </Link>
      }
      subNav={
        <SubNav
          label={messages.stock.views}
          views={[
            { href: '/monitor-stok', label: messages.stock.viewProducts, current: false },
            { href: '/monitor-stok/bahan', label: messages.stock.viewSupplies, current: true },
          ]}
        />
      }
      scope={
        <BranchScopeRail
          path="/monitor-stok/bahan"
          branches={branches}
          current={current}
          allLabel={text.allLocations}
          extra={{ value: CENTRAL_LOCATION_PARAM, label: text.central }}
          messages={messages}
        />
      }
    >
      <FigureBand
        figures={[
          { label: messages.stock.figureBelow, value: quantity(monitor.lowStockCount) },
          { label: messages.stock.figureZero, value: quantity(monitor.zeroCount) },
        ]}
      />

      <p className="text-ink-muted mt-4 text-sm">{text.selectPrompt}</p>

      <div className="mt-2 lg:flex lg:items-start lg:gap-6">
        <div className={`min-w-0 flex-1 ${card ? 'max-lg:hidden' : ''}`}>
          {monitor.rows.length === 0 ? (
            <EmptyState
              message={current === null ? text.empty : text.emptyFilter}
              action={
                <Link href="/bahan" className="pos-link inline-flex min-h-11 items-center">
                  {messages.recipe.openSupplyItems}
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
              <SupplyTable
                rows={rows}
                selectedKey={
                  card
                    ? supplyRowKey({
                        stockLocation: card.location.key,
                        supplyItemId: card.item.id,
                      })
                    : null
                }
                messages={messages}
              />
              {rows.length < monitor.rows.length ? (
                <p className="mt-4">
                  <Link
                    href={`/monitor-stok/bahan?${new URLSearchParams({
                      ...(current ? { cabang: current } : {}),
                      page: String(listPage + 1),
                    }).toString()}`}
                    className="btn btn-outline"
                  >
                    {messages.stock.next50}
                  </Link>
                </p>
              ) : null}
            </>
          )}
        </div>

        {card ? (
          <aside
            aria-labelledby="kartu-judul"
            className="lg:border-line max-w-3xl lg:sticky lg:top-0 lg:max-h-dvh lg:w-120 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:pl-6 xl:w-160"
          >
            <SupplyCardPanel card={card} messages={messages} locale={locale} />
          </aside>
        ) : null}
      </div>
    </OfficePage>
  );
}

/**
 * The branch's own supply balances, read-only, inside the counter shell (F-14: staff see
 * their branch's ingredient and packaging stock). No central balance and no cost.
 */
export async function BranchSupplySection({ rows }: { rows: SupplyBalanceView[] }) {
  const { messages } = await getRequestMessages();
  const text = messages.supplyStock;
  return (
    <section
      aria-labelledby="stok-bahan-cabang"
      className="bg-surface border-line m-4 mt-0 border rounded-card p-4"
    >
      <h2 id="stok-bahan-cabang" className="text-lg font-semibold">
        {text.branchHeading}
      </h2>
      <p className="text-ink-muted mt-1 max-w-prose text-sm">{text.branchIntro}</p>
      {rows.length === 0 ? (
        <p className="mt-2">{text.branchEmpty}</p>
      ) : (
        <ul aria-label={text.branchHeading} className="border-line mt-3 border-t">
          {rows.map((row) => (
            <li
              key={row.supplyItemId}
              className="border-line flex min-h-11 flex-wrap items-center justify-between gap-x-3 border-b py-2"
            >
              <span>
                {row.name}
                <span className="text-ink-muted text-sm"> · {messages.supplyUnits[row.unit]}</span>
              </span>
              <span className="pos-num">{quantity(row.quantityOnHand)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
