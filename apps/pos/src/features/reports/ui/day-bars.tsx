import { date, money, weekdayDate } from '@/components/format';
import type { Locale } from '@/domain/format';
import { formatMessage, type Messages } from '@/messages';

/**
 * Per-day net sales as server-rendered SVG (no chart library, no inline style: sizes are
 * SVG presentation attributes, which the CSP allows). One series, so no colour sequence.
 */

/** A horizontal bar inside a table cell. Decorative: the exact value is in the same row. */
export function CellBar({ share, isToday }: { share: number; isToday: boolean }) {
  return (
    <svg
      viewBox="0 0 100 8"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="block h-2 w-full"
    >
      <rect width="100" height="8" className="fill-bar-track" />
      <rect
        width={Math.round(share * 100)}
        height="8"
        className={isToday ? 'fill-bar-today' : 'fill-bar'}
      />
    </svg>
  );
}

type Day = { businessDate: string; netSalesAmount: number };

function labelStep(dayCount: number): number {
  if (dayCount <= 7) {
    return 1;
  }
  return dayCount <= 14 ? 2 : 7;
}

/**
 * A column chart with a baseline and a labelled maximum. It is one image with a name that
 * states the range, the highest and the lowest day; the same data follows as a table.
 */
export function ColumnChart({
  days,
  today,
  rangeText,
  messages,
  locale,
}: {
  days: Day[];
  today: string;
  rangeText: string;
  messages: Messages;
  locale: Locale;
}) {
  const highest = days.reduce((best, day) =>
    day.netSalesAmount > best.netSalesAmount ? day : best,
  );
  const lowest = days.reduce((best, day) =>
    day.netSalesAmount < best.netSalesAmount ? day : best,
  );
  const maximum = Math.max(1, highest.netSalesAmount);
  const step = labelStep(days.length);
  const slot = 10;
  const barWidth = 6;
  const height = 100;

  return (
    <div
      role="img"
      aria-label={formatMessage(messages.report.chartName, {
        range: rangeText,
        highDate: date(highest.businessDate, locale),
        highAmount: money(highest.netSalesAmount),
        lowDate: date(lowest.businessDate, locale),
        lowAmount: money(lowest.netSalesAmount),
      })}
      className="overflow-x-auto"
    >
      <div aria-hidden="true" className={days.length > 40 ? 'min-w-120' : ''}>
        <p className="text-ink-subtle pos-num mb-1 text-xs">
          {formatMessage(messages.report.chartMaximum, { amount: money(highest.netSalesAmount) })}
        </p>
        <svg
          viewBox={`0 0 ${days.length * slot} ${height}`}
          preserveAspectRatio="none"
          className="border-ink-muted block h-48 w-full border-b lg:h-64"
        >
          {days.map((day, index) => {
            const barHeight = Math.round((day.netSalesAmount / maximum) * height);
            return (
              <rect
                key={day.businessDate}
                x={index * slot + (slot - barWidth) / 2}
                y={height - barHeight}
                width={barWidth}
                height={barHeight}
                className={day.businessDate === today ? 'fill-bar-today' : 'fill-bar'}
              />
            );
          })}
        </svg>
        <ol className="text-ink-muted mt-1 flex text-xs">
          {days.map((day, index) => (
            <li key={day.businessDate} className="min-w-0 flex-1 text-center whitespace-nowrap">
              {index % step === 0 ? weekdayDate(day.businessDate, locale).split(', ')[1] : ''}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
