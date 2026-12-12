import type { ScopeBranch } from '@/components/branch-scope-rail';
import { RangePicker, type DateRange } from '@/components/range-picker';
import type { BusinessDate } from '@/domain/time';
import type { Messages } from '@/messages';
import { BranchCheckboxes } from './branch-checkboxes';

/**
 * The transaction export form (FR-60; 04-ui-plan.md 13.26): Laporan's range presets and
 * branch checkbox group, with "Unduh CSV" as the one action.
 *
 * It is a plain `GET` form whose action is the CSV endpoint, so pressing the button is an
 * ordinary navigation that the browser turns into a download because of the response's
 * `Content-Disposition`. No client JavaScript, no blob and no object URL — which also means
 * the file comes down the same authorised request path as every other read, and a staff
 * session pointed at that address gets 403 rather than a file.
 *
 * The preset links still address `/kelola-data`, because a preset loads a screen: pressing
 * "7 hari terakhir" fills the dates in, and the button then submits them to the endpoint.
 * Following Laporan, a preset does not carry the branch ticks — a repeated parameter is not
 * something a single link can hold — so the ticks are made after the range, not before.
 */
export function TransactionExportForm({
  range,
  today,
  earliest,
  branches,
  selectedBranchIds,
  rangeError,
  messages,
}: {
  /** The range in force, as the screen resolved it from the URL. */
  range: DateRange | null;
  today: BusinessDate;
  earliest: BusinessDate;
  branches: ScopeBranch[];
  selectedBranchIds: string[];
  rangeError: string | null;
  messages: Messages;
}) {
  const text = messages.manageData;

  return (
    <section aria-labelledby="kelola-data-ekspor">
      <h2 id="kelola-data-ekspor" className="pos-label border-line border-b pb-2">
        {text.exportHeading}
      </h2>

      <div className="mt-3">
        <RangePicker
          path="/kelola-data"
          action="/api/v1/reports/transactions.csv"
          submitLabel={text.download}
          range={range}
          today={today}
          earliest={earliest}
          error={rangeError}
          messages={messages}
        >
          <BranchCheckboxes branches={branches} selected={selectedBranchIds} messages={messages} />
        </RangePicker>
      </div>

      <div className="text-ink-muted mt-3 max-w-prose space-y-2 text-sm">
        <p>{text.contents}</p>
        <p>{text.sameAsReport}</p>
        <p>{text.voidRowsNote}</p>
      </div>
    </section>
  );
}
