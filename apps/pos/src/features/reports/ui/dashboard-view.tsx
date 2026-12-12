import Link from 'next/link';
import { margin, money, quantity, time, weekdayDateLong } from '@/components/format';
import { FigureBand } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { Dashboard } from '../schema';
import { BranchTodayTable } from './branch-today-table';
import { SevenDayTable } from './seven-day-table';

/**
 * Dasbor (04-ui-plan.md, 13.9): today in ten seconds, across four branches. The navy block
 * holds today's all-branch net sales; the other figures sit on hairlines, never boxed. The
 * worklist is a numbered list because it is read in order of urgency, and a zero item stays
 * in it so the list's shape never changes.
 */
export function DashboardView({
  dashboard,
  renderedAt,
  messages,
  locale,
}: {
  dashboard: Dashboard;
  renderedAt: Date;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dashboard;
  const { today, byBranch, lastSevenDays } = dashboard;
  const oneBranch = byBranch.length === 1;

  const actions: { key: string; label: string; count: number; href: string | null }[] = [
    {
      key: 'deposits',
      label: text.actionDeposits,
      count: dashboard.waiting.pendingDepositCount,
      href: dashboard.waiting.pendingDepositCount > 0 ? '/setoran-kas?status=submitted' : null,
    },
    {
      key: 'variances',
      label: text.actionVariances,
      count: dashboard.waiting.pendingStockCountCount,
      href: dashboard.waiting.pendingStockCountCount > 0 ? '/monitor-stok' : null,
    },
    {
      key: 'notes',
      label: text.actionNotes,
      count: dashboard.waiting.unreadNoteCount,
      href: dashboard.waiting.unreadNoteCount > 0 ? '/catatan-karyawan?status=unread' : null,
    },
    {
      // Products and supplies together: both are explained by the one stock screen.
      key: 'low-stock',
      label: text.actionLowStock,
      count: dashboard.waiting.lowStockCount + dashboard.waiting.lowSupplyStockCount,
      href:
        dashboard.waiting.lowStockCount + dashboard.waiting.lowSupplyStockCount > 0
          ? '/monitor-stok'
          : null,
    },
  ];

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-x-3">
        <p className="pos-num font-normal">{weekdayDateLong(dashboard.businessDate, locale)}</p>
        <p className="text-ink-muted text-sm">
          {formatMessage(text.updated, { time: time(renderedAt) })}
        </p>
      </div>

      <div className="mt-5">
        <FigureBand
          block={{
            label: oneBranch ? text.netTodayOne : text.netToday,
            amount: money(today.netSalesAmount),
          }}
          figures={[
            { label: text.saleCount, value: quantity(today.saleCount) },
            { label: text.average, value: money(today.averageSaleAmount) },
            { label: text.grossProfit, value: money(today.grossProfitAmount) },
            { label: text.margin, value: margin(today.marginTenths, locale) },
          ]}
          beneath={today.saleCount === 0 ? text.noSalesToday : undefined}
        />
        {today.voidedCount > 0 ? (
          <p className="text-ink-muted mt-2 text-sm">
            {formatMessage(text.voidedLine, {
              n: quantity(today.voidedCount),
              amount: money(today.voidedAmount),
            })}
          </p>
        ) : null}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-12">
        <section aria-labelledby="dasbor-tindakan" className="pos-card p-5 lg:col-span-5">
          <h2 id="dasbor-tindakan" className="text-lg font-extrabold">
            {text.needsAction}
          </h2>
          <ol className="mt-3 grid list-inside list-decimal gap-2">
            {actions.map((action) => (
              <li
                key={action.key}
                className="pos-tile flex min-h-12 items-center px-2 font-semibold"
              >
                {action.href ? (
                  <Link
                    href={action.href}
                    className="pos-link inline-flex min-h-11 items-center px-3"
                  >
                    {formatMessage(action.label, { n: quantity(action.count) })}
                  </Link>
                ) : (
                  <span className="text-ink-muted px-3">
                    {formatMessage(action.label, { n: quantity(action.count) })}
                  </span>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="dasbor-minggu" className="pos-card p-5 lg:col-span-7">
          <h2 id="dasbor-minggu" className="mb-3 text-lg font-extrabold">
            {text.lastSevenDays}
          </h2>
          <SevenDayTable
            days={lastSevenDays}
            today={dashboard.businessDate}
            messages={messages}
            locale={locale}
          />
          <p className="mt-3">
            <Link href="/laporan" className="pos-link inline-flex min-h-11 items-center">
              {text.openReport}
            </Link>
          </p>
        </section>
      </div>

      <section aria-labelledby="dasbor-cabang" className="pos-card mt-4 p-5">
        <h2 id="dasbor-cabang" className="mb-3 text-lg font-extrabold">
          {text.perBranch}
        </h2>
        <BranchTodayTable branches={byBranch} messages={messages} locale={locale} />
      </section>
    </>
  );
}
