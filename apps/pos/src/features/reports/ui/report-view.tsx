import { TableScroll } from '@/components/data-views';
import {
  margin,
  money,
  negativeMoney,
  quantity,
  signedMoney,
  weekdayDate,
} from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { Report } from '../schema';
import { ColumnChart } from './day-bars';
import { CashPerBranchTable, ExpenseCategoryTable, PromoClaimTables } from './cash-tables';
import {
  BranchReportTable,
  CategoryReportTable,
  MethodReportTable,
  ProductReportTable,
} from './report-tables';

/** Up to this many days the per-day table is open by default. */
const OPEN_TABLE_DAYS = 14;

/**
 * Laporan (04-ui-plan.md, 13.10): net sales for the range in the navy block, the figures that
 * make it up as a definition list, the arithmetic in words — BR-2's reproducibility made
 * visible rather than claimed — and then the breakdowns, each under the question it answers.
 */
export function ReportView({
  report,
  rangeText,
  categoryOf,
  messages,
  locale,
}: {
  report: Report;
  rangeText: string;
  /** A product's category name, for the per-product table's "Kategori" column. */
  categoryOf: (productId: string) => string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.report;
  const { totals } = report;
  const hasSales = totals.saleCount > 0;
  const isSingleDay = report.range.dayCount === 1;

  const figures: [string, string][] = [
    [text.gross, money(totals.grossSalesAmount)],
    [text.discount, totals.discountAmount > 0 ? negativeMoney(totals.discountAmount) : money(0)],
    [
      text.promoDiscount,
      totals.promoDiscountAmount > 0 ? negativeMoney(totals.promoDiscountAmount) : money(0),
    ],
    [text.tax, money(totals.taxAmount)],
    [text.saleCount, quantity(totals.saleCount)],
    [text.average, money(totals.averageSaleAmount)],
    [
      text.voided,
      formatMessage(text.voidedValue, {
        n: quantity(totals.voidedCount),
        amount: money(totals.voidedAmount),
      }),
    ],
    [text.cogs, money(totals.costOfGoodsAmount)],
    [text.grossProfit, money(totals.grossProfitAmount)],
    [text.margin, margin(totals.marginTenths, locale)],
  ];

  const sections = [
    ...(isSingleDay ? [] : [{ id: 'laporan-harian', label: text.perDay }]),
    { id: 'laporan-cabang', label: text.perBranch },
    { id: 'laporan-kas', label: text.cashHeading },
    { id: 'laporan-promo', label: text.promoHeading },
    { id: 'laporan-produk', label: text.byProduct },
    { id: 'laporan-kategori', label: text.byCategory },
    { id: 'laporan-metode', label: text.byMethod },
  ];

  return (
    <>
      {hasSales ? (
        <nav aria-labelledby="laporan-isi" className="mb-6">
          <h2 id="laporan-isi" className="pos-label">
            {text.onThisPage}
          </h2>
          <ol className="list-inside list-decimal">
            {sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="pos-link inline-flex min-h-11 items-center">
                  {section.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
      ) : null}

      {/* Block 6 of 12, the figures that make it up 6 of 12 beside it (plan 13.10 item 4). */}
      <div className="grid gap-6 md:grid-cols-12">
        <div className="bg-block text-on-block rounded-sheet shadow-block p-5 md:col-span-6 md:p-7">
          <p className="text-block-label tracking-label text-xs font-bold uppercase">{text.net}</p>
          <p className="pos-num mt-2 text-4xl leading-tight">{money(totals.netSalesAmount)}</p>
          <p className="bg-block-chip text-block-label mt-3 inline-block rounded-full px-3 py-1 text-sm">
            {rangeText}
          </p>
        </div>
        <div className="md:col-span-6">
          <dl aria-label={text.details} className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {figures.map(([term, value]) => (
              <div key={term}>
                <dt className="text-ink-muted text-sm">{term}</dt>
                <dd className="pos-num">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-ink-muted mt-4 max-w-prose text-sm">{text.formula}</p>
        </div>
      </div>

      {!hasSales ? (
        <p className="border-line mt-8 border-t py-4">{text.noSales}</p>
      ) : (
        <>
          {isSingleDay ? null : (
            <section aria-labelledby="laporan-harian" className="mt-8">
              <h2 id="laporan-harian" className="pos-label pb-2">
                {text.perDay}
              </h2>
              <ColumnChart
                days={report.byDate}
                today={report.availableRange.to}
                rangeText={rangeText}
                messages={messages}
                locale={locale}
              />
              <details open={report.range.dayCount <= OPEN_TABLE_DAYS} className="mt-4">
                <summary className="text-accent flex min-h-11 items-center font-bold underline underline-offset-4">
                  {text.viewDailyNumbers}
                </summary>
                <TableScroll label={text.perDay}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th scope="col">{text.columnDate}</th>
                        <th scope="col" className="is-number">
                          {text.saleCount}
                        </th>
                        <th scope="col" className="is-number">
                          {text.net}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {report.byDate.map((day) => (
                        <tr key={day.businessDate}>
                          <th scope="row">
                            <span className="pos-num font-normal whitespace-nowrap">
                              {weekdayDate(day.businessDate, locale)}
                            </span>
                            {day.businessDate === report.availableRange.to ? (
                              <span className="text-ink-muted font-normal">
                                {' '}
                                · {text.todayMark}
                              </span>
                            ) : null}
                          </th>
                          <td className="is-number pos-num">{quantity(day.saleCount)}</td>
                          <td className="is-number pos-num">{money(day.netSalesAmount)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </TableScroll>
              </details>
            </section>
          )}

          <section aria-labelledby="laporan-cabang" className="mt-8">
            <h2 id="laporan-cabang" className="pos-label pb-2">
              {text.profitPerBranch}
            </h2>
            <BranchReportTable report={report} messages={messages} locale={locale} />
          </section>

          <section aria-labelledby="laporan-kas" className="mt-8">
            <h2 id="laporan-kas" className="pos-label pb-2">
              {text.cashHeading}
            </h2>
            <dl
              aria-label={text.cashHeading}
              className="border-line grid gap-x-6 gap-y-3 border-b pb-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              {(
                [
                  [text.expenses, money(report.cash.expensesAmount)],
                  [text.expensesTill, money(report.cash.tillAmount)],
                  [text.expensesPettyCash, money(report.cash.pettyCashAmount)],
                  [text.netResult, signedMoney(report.cash.netResultAmount)],
                ] as [string, string][]
              ).map(([term, value]) => (
                <div key={term}>
                  <dt className="text-ink-muted text-sm">{term}</dt>
                  <dd className="pos-num text-2xl">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="text-ink-muted mt-3 max-w-prose text-sm">{text.netResultFormula}</p>

            <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-6">
              <div className="min-w-0">
                <h3 className="pos-label pb-2">{text.expensesByCategory}</h3>
                {report.cash.byCategory.length === 0 ? (
                  <p className="border-line border-t py-4">{text.noExpenses}</p>
                ) : (
                  <ExpenseCategoryTable cash={report.cash} messages={messages} />
                )}
              </div>
              <div>
                <h3 className="pos-label pb-2">{text.pettyCashMovement}</h3>
                <dl className="border-line border-t">
                  {(
                    [
                      [text.pettyCashTopUp, money(report.cash.pettyCash.toppedUpAmount)],
                      [text.pettyCashSpent, money(report.cash.pettyCash.spentAmount)],
                      [text.pettyCashBalance, money(report.cash.pettyCash.balanceAmount)],
                    ] as [string, string][]
                  ).map(([term, value]) => (
                    <div
                      key={term}
                      className="border-line flex flex-wrap items-baseline justify-between gap-x-4 border-b py-2"
                    >
                      <dt>{term}</dt>
                      <dd className="pos-num">{value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </div>

            <div className="mt-6">
              <h3 className="pos-label pb-2">{text.cashPerBranch}</h3>
              <CashPerBranchTable cash={report.cash} messages={messages} />
            </div>
          </section>

          <section aria-labelledby="laporan-promo" className="mt-8">
            <h2 id="laporan-promo" className="pos-label pb-2">
              {text.promoHeading}
            </h2>
            <dl
              aria-label={text.promoHeading}
              className="border-line grid gap-x-6 gap-y-3 border-b pb-4 sm:grid-cols-2"
            >
              <div>
                <dt className="text-ink-muted text-sm">{text.promoClaims}</dt>
                <dd className="pos-num text-2xl">{quantity(report.promos.claimCount)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted text-sm">{text.promoGiven}</dt>
                <dd className="pos-num text-2xl">{money(report.promos.discountGivenAmount)}</dd>
              </div>
            </dl>
            <div className="mt-6">
              {report.promos.claimCount === 0 ? (
                <p className="border-line border-t py-4">{text.noPromoClaims}</p>
              ) : (
                <PromoClaimTables promos={report.promos} messages={messages} />
              )}
            </div>
          </section>

          <section aria-labelledby="laporan-produk" className="mt-8">
            <h2 id="laporan-produk" className="pos-label pb-2">
              {text.byProduct}
            </h2>
            <p className="text-ink-muted mb-3 max-w-prose text-sm">{text.beforeDiscountNote}</p>
            <ProductReportTable
              rows={report.byProduct}
              categoryOf={categoryOf}
              messages={messages}
            />
          </section>

          <div className="mt-8 grid gap-8 md:grid-cols-2 md:gap-6">
            <section aria-labelledby="laporan-kategori" className="min-w-0">
              <h2 id="laporan-kategori" className="pos-label pb-2">
                {text.byCategory}
              </h2>
              <CategoryReportTable rows={report.byCategory} messages={messages} />
            </section>
            <section aria-labelledby="laporan-metode" className="min-w-0">
              <h2 id="laporan-metode" className="pos-label pb-2">
                {text.byMethod}
              </h2>
              <MethodReportTable report={report} messages={messages} />
            </section>
          </div>
        </>
      )}
    </>
  );
}
