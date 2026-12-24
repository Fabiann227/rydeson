import { Notice } from '@/components/data-views';
import { date as formatDate, quantity, time } from '@/components/format';
import { CounterHeading } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { DailyCountSheet } from '../schema';
import { CountStatusLine, VarianceTable } from './count-views';
import { DailyCountForm } from './daily-count-form';

/**
 * Stok Harian (04-ui-plan.md 13.4): the branch's own count sheet, its state after sending,
 * and the owner's decision on the last settled count — which is how FR-47's "rejecting is
 * visible to the branch" is discharged.
 *
 * Staff only. Nothing on this screen carries a cost, a margin or another branch (NFR-12, 13).
 */
export function DailyCountScreen({
  sheet,
  supplySection,
  messages,
  locale,
}: {
  sheet: DailyCountSheet;
  /** The branch's ingredient balances, rendered by `features/supply` (F-14). */
  supplySection: React.ReactNode;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dailyCount;
  const open = sheet.openCount;
  const settled = sheet.lastSettled;

  return (
    <>
      <CounterHeading screen={text.title} branchName={sheet.branch.name} note={text.intro} />

      <div className="bg-surface border-line m-4 mt-0 border rounded-card p-4">
        {settled !== null && settled.rejectedCount > 0 ? (
          <Notice kind="warning">
            {formatMessage(text.rejectedNotice, {
              n: settled.rejectedCount,
              date: formatDate(settled.businessDate, locale),
            })}
          </Notice>
        ) : null}
        {settled !== null && settled.confirmedCount > 0 ? (
          <Notice kind="info">
            {formatMessage(text.confirmedNotice, {
              n: settled.confirmedCount,
              date: formatDate(settled.businessDate, locale),
            })}
          </Notice>
        ) : null}

        <h2 className="mt-2 text-lg font-semibold">{formatDate(sheet.businessDate, locale)}</h2>

        {sheet.rows.length === 0 ? (
          <p className="mt-2">{text.nothingTracked}</p>
        ) : open !== null ? (
          <div className="mt-2 space-y-3">
            <p role="status" className="notice notice-success">
              {open.varianceCount === 0
                ? formatMessage(text.submittedNoVariance, {
                    date: formatDate(open.businessDate, locale),
                  })
                : formatMessage(text.submitted, {
                    date: formatDate(open.businessDate, locale),
                    n: open.varianceCount,
                  })}
            </p>
            <p className="text-ink-muted text-sm">
              {formatMessage(text.alreadySubmitted, {
                date: formatDate(open.businessDate, locale),
                time: time(open.submittedAt),
              })}
            </p>
            {open.varianceCount === 0 ? (
              <p>{text.noVariance}</p>
            ) : (
              <section aria-labelledby="selisih-judul">
                <h3 id="selisih-judul" className="pos-label mb-2">
                  {text.varianceHeading}
                </h3>
                <VarianceTable
                  lines={open.lines.filter((line) => line.variance !== 0)}
                  showDecision={false}
                  messages={messages}
                />
              </section>
            )}
          </div>
        ) : (
          <div className="mt-2">
            <DailyCountForm
              branchId={sheet.branch.id}
              businessDate={sheet.businessDate}
              rows={sheet.rows}
              locale={locale}
            />
          </div>
        )}
      </div>

      {settled !== null && settled.varianceCount > 0 ? (
        <section
          aria-labelledby="hitungan-terakhir"
          className="bg-surface border-line m-4 mt-0 border rounded-card p-4"
        >
          <h2 id="hitungan-terakhir" className="text-lg font-semibold">
            {formatMessage(text.decisionTitle, { branch: settled.branchName })}
          </h2>
          <CountStatusLine count={settled} messages={messages} />
          <p className="text-ink-muted text-sm">
            {settled.settledAt === null
              ? ''
              : formatMessage(text.settled, { time: time(settled.settledAt) })}
          </p>
          <div className="mt-2">
            <VarianceTable
              lines={settled.lines.filter((line) => line.variance !== 0)}
              showDecision
              messages={messages}
            />
          </div>
          <p className="text-ink-muted mt-2 text-sm">
            {formatMessage(text.decideSaved, {
              n: quantity(settled.confirmedCount),
              m: quantity(settled.rejectedCount),
            })}
          </p>
        </section>
      ) : null}

      {supplySection}
    </>
  );
}
