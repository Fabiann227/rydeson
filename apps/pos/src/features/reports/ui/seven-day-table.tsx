import { money, weekdayDate } from '@/components/format';
import type { Locale } from '@/domain/format';
import type { Messages } from '@/messages';
import { CellBar } from './day-bars';

/**
 * Net sales per business date with an in-cell bar (04-ui-plan.md, 13.9 item 6). One series,
 * today's bar in navy **and** labelled "hari ini" in text, so the mark never depends on
 * colour. Every figure is in the row beside its bar, so nothing exists only as a bar.
 */
export function SevenDayTable({
  days,
  today,
  messages,
  locale,
}: {
  days: { businessDate: string; netSalesAmount: number }[];
  today: string;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.dashboard;
  const maximum = Math.max(1, ...days.map((day) => day.netSalesAmount));

  return (
    <table className="data-table">
      <caption className="sr-only">{text.lastSevenDays}</caption>
      <thead>
        <tr>
          <th scope="col">{text.columnDate}</th>
          <th scope="col" className="w-1/2 max-md:hidden">
            <span className="sr-only">{text.columnComparison}</span>
          </th>
          <th scope="col" className="is-number">
            {text.columnNet}
          </th>
        </tr>
      </thead>
      {days.map((day) => {
        const isToday = day.businessDate === today;
        const bar = <CellBar share={day.netSalesAmount / maximum} isToday={isToday} />;
        return (
          <tbody key={day.businessDate}>
            <tr>
              <th scope="row" className="whitespace-nowrap">
                <span className="pos-num font-normal">{weekdayDate(day.businessDate, locale)}</span>
                {isToday ? (
                  <span className="text-ink-muted font-normal"> · {text.todayMark}</span>
                ) : null}
              </th>
              <td className="max-md:hidden">{bar}</td>
              <td className="is-number pos-num">{money(day.netSalesAmount)}</td>
            </tr>
            <tr aria-hidden="true" className="dashboard-bar-row md:hidden">
              <td colSpan={2}>{bar}</td>
            </tr>
          </tbody>
        );
      })}
    </table>
  );
}
