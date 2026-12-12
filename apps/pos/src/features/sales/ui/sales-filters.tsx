import { RangePicker, type DateRange } from '@/components/range-picker';
import { SALE_STATUSES } from '@/domain/sale';
import type { BusinessDate } from '@/domain/time';
import type { Messages } from '@/messages';

export type SaleFilters = {
  from?: string;
  to?: string;
  status?: string;
  number?: string;
  cabang?: string;
  page?: string;
};

/**
 * The ledger filters of 04-ui-plan.md 12.3: range presets and two dates, a status select, and
 * an exact-match number search (FR-27). Everything lives in the URL and the whole thing works
 * without client JavaScript.
 */
export function SalesFilters({
  path,
  range,
  today,
  filters,
  rangeError,
  numberError,
  messages,
}: {
  path: string;
  /** The range in force; `null` when the requested one was invalid or a number search is on. */
  range: DateRange | null;
  today: BusinessDate;
  filters: SaleFilters;
  rangeError: string | null;
  numberError: string | null;
  messages: Messages;
}) {
  const text = messages.sales;
  return (
    <section aria-label={text.filters} className="space-y-3">
      <RangePicker
        path={path}
        range={range}
        today={today}
        keep={{ status: filters.status, cabang: filters.cabang }}
        error={rangeError}
        messages={messages}
      >
        <div className="min-w-0 flex-1 basis-32 md:flex-none">
          <label htmlFor="saring-status" className="mb-1 block text-sm font-semibold">
            {messages.common.status}
          </label>
          <select
            id="saring-status"
            name="status"
            defaultValue={filters.status ?? ''}
            className="field-input"
          >
            <option value="">{text.statusAll}</option>
            {SALE_STATUSES.map((option) => (
              <option key={option} value={option}>
                {messages.saleStatuses[option]}
              </option>
            ))}
          </select>
        </div>
      </RangePicker>

      <form action={path} method="get" className="flex flex-wrap items-end gap-3">
        {filters.cabang ? <input type="hidden" name="cabang" value={filters.cabang} /> : null}
        <div className="min-w-0 flex-1 md:max-w-xs">
          <label htmlFor="cari-nomor" className="mb-1 block text-sm font-semibold">
            {text.searchNumber}
          </label>
          <input
            id="cari-nomor"
            type="search"
            name="number"
            defaultValue={filters.number}
            autoComplete="off"
            spellCheck={false}
            required
            aria-describedby="cari-nomor-bantuan"
            aria-invalid={numberError ? true : undefined}
            className="field-input font-mono"
          />
        </div>
        <button type="submit" className="btn btn-outline">
          {messages.common.search}
        </button>
        <p
          id="cari-nomor-bantuan"
          className={`w-full text-sm ${numberError ? 'text-danger font-bold' : 'text-ink-muted'}`}
        >
          {numberError ?? text.searchNumberHelp}
        </p>
      </form>
    </section>
  );
}
