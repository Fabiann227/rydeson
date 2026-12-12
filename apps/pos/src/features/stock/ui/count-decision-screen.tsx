import Link from 'next/link';
import { Notice } from '@/components/data-views';
import { date as formatDate, quantity, time } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { StockCountView } from '../schema';
import { CountDecisionForm } from './count-decision-form';
import { VarianceTable } from './count-views';

/**
 * The owner's decision screen for one submitted count (04-ui-plan.md 13.15): who counted,
 * when, for which business date, every variance with its two figures — and the decision.
 * A settled count shows the same table with each line's outcome and no controls.
 */
export function CountDecisionScreen({
  count,
  messages,
  locale,
}: {
  count: StockCountView;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dailyCount;
  const variances = count.lines.filter((line) => line.variance !== 0);
  const isPending = count.status === 'pending';

  return (
    <OfficePage
      heading={text.decisionTitle}
      note={formatMessage(text.decisionIntro, {
        branch: `${count.branchName} (${count.branchCode})`,
        date: formatDate(count.businessDate, locale),
        name: count.submittedBy.displayName,
        time: time(count.submittedAt),
      })}
      action={
        <Link href="/monitor-stok" className="pos-link inline-flex min-h-11 items-center">
          {text.backToMonitor}
        </Link>
      }
    >
      {isPending ? null : (
        <Notice kind="info" live="status">
          {count.settledAt === null
            ? text.statusSettled
            : `${formatMessage(text.settled, { time: time(count.settledAt) })} ${formatMessage(
                text.decideSaved,
                { n: quantity(count.confirmedCount), m: quantity(count.rejectedCount) },
              )}`}
        </Notice>
      )}

      {variances.length === 0 ? (
        <p className="mt-4">{text.noVariance}</p>
      ) : (
        <section aria-labelledby="keputusan-judul" className="mt-4">
          <h2 id="keputusan-judul" className="text-lg font-semibold">
            {isPending ? text.decisionHeading : text.varianceHeading}
          </h2>
          <p className="text-ink-muted mt-1 max-w-prose text-sm">{text.decideConsequence}</p>
          <div className="mt-3">
            {isPending ? (
              <CountDecisionForm stockCountId={count.id} lines={variances} />
            ) : (
              <VarianceTable lines={variances} showDecision messages={messages} />
            )}
          </div>
        </section>
      )}

      <section aria-labelledby="semua-baris" className="mt-8">
        <h2 id="semua-baris" className="pos-label mb-2">
          {text.allLines}
        </h2>
        <VarianceTable lines={count.lines} showDecision={!isPending} messages={messages} />
      </section>
    </OfficePage>
  );
}
