import Link from 'next/link';
import { date as formatDate } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';
import type { PendingCountSummary } from '../schema';

/**
 * The one thing on Monitor Stok that needs a decision (04-ui-plan.md 13.15), so it sits
 * above the balance table rather than below it. Each row opens that count.
 */
export function PendingCounts({
  counts,
  messages,
  locale,
}: {
  counts: PendingCountSummary[];
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dailyCount;
  if (counts.length === 0) {
    return null;
  }
  return (
    <section
      aria-labelledby="selisih-menunggu"
      className="border-line rounded-card mt-6 border p-4"
    >
      <h2 id="selisih-menunggu" className="text-lg font-semibold">
        {text.pendingHeading}
      </h2>
      <ul className="border-line mt-2 border-t">
        {counts.map((count) => (
          <li
            key={count.id}
            className="border-line flex flex-wrap items-center justify-between gap-x-4 border-b"
          >
            <span>
              {formatMessage(text.pendingRow, {
                branch: `${count.branchName} (${count.branchCode})`,
                date: formatDate(count.businessDate, locale),
                n: count.varianceCount,
              })}
            </span>
            <Link
              href={`/monitor-stok/hitungan/${count.id}`}
              className="pos-link inline-flex min-h-11 items-center"
            >
              {text.openCount}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
