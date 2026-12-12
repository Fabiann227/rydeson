import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Locale } from '@/domain/format';
import { addDays, daysBetween, type BusinessDate } from '@/domain/time';
import { formatMessage, type Messages } from '@/messages';
import { date } from './format';

export type DateRange = { from: BusinessDate; to: BusinessDate };

type PresetKey = 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth';

/** The five presets of the UI plan, as business dates relative to today (WIB). */
export function rangePresets(today: BusinessDate): { key: PresetKey; range: DateRange }[] {
  const yesterday = addDays(today, -1);
  return [
    { key: 'today', range: { from: today, to: today } },
    { key: 'yesterday', range: { from: yesterday, to: yesterday } },
    { key: 'last7', range: { from: addDays(today, -6), to: today } },
    { key: 'last30', range: { from: addDays(today, -29), to: today } },
    { key: 'thisMonth', range: { from: `${today.slice(0, 8)}01`, to: today } },
  ];
}

/** Builds a URL from a path and the parameters that have a value. */
export function withQuery(path: string, params: Record<string, string | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      search.set(key, value);
    }
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

/** "25 Nov 2026" for one day, "19 Nov 2026 – 25 Nov 2026 (7 hari)" for a longer range. */
export function describeRange(range: DateRange, locale: Locale, messages: Messages): string {
  if (range.from === range.to) {
    return date(range.from, locale);
  }
  return formatMessage(messages.ranges.span, {
    from: date(range.from, locale),
    to: date(range.to, locale),
    days: daysBetween(range.from, range.to) + 1,
  });
}

/**
 * Presets as links plus two native date inputs in a GET form: the range lives in the URL
 * and the page works without client JavaScript.
 */
export function RangePicker({
  path,
  action,
  submitLabel,
  range,
  today,
  earliest,
  keep = {},
  error,
  messages,
  children,
}: {
  path: string;
  /**
   * Where the form submits, when that is not `path`. `/kelola-data` points it at the CSV
   * endpoint so "Unduh CSV" is one press rather than a filter step and then a download
   * (FR-60); the preset links still go to `path`, because they load a screen.
   */
  action?: string;
  /** The submit button's label, when "Tampilkan" is not what the button does. */
  submitLabel?: string;
  /** The range in force; `null` when the requested one was invalid. */
  range: DateRange | null;
  today: BusinessDate;
  /** The first selectable date, when the screen has one. */
  earliest?: BusinessDate;
  /** Other URL parameters that a change of range must keep. */
  keep?: Record<string, string | undefined>;
  /** Shown under the date fields. */
  error: string | null;
  messages: Messages;
  /** Extra fields of the same form, such as a status filter. */
  children?: ReactNode;
}) {
  const presets = rangePresets(today);
  return (
    <div className="space-y-3">
      <nav aria-label={messages.ranges.label}>
        <ul className="border-line focus-inset flex overflow-x-auto border-b">
          {presets.map(({ key, range: preset }) => {
            const selected = range?.from === preset.from && range.to === preset.to;
            return (
              <li key={key} className="shrink-0">
                <Link
                  href={withQuery(path, { ...keep, from: preset.from, to: preset.to })}
                  aria-current={selected ? 'true' : undefined}
                  className={`flex h-11 items-center border-b-2 px-3 whitespace-nowrap ${
                    selected
                      ? 'border-accent text-ink font-bold'
                      : 'text-ink-muted hover:text-ink border-transparent'
                  }`}
                >
                  {messages.ranges[key]}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <form action={action ?? path} method="get" className="flex flex-wrap items-end gap-3">
        {Object.entries(keep).map(([name, value]) =>
          value ? <input key={name} type="hidden" name={name} value={value} /> : null,
        )}
        <div className="min-w-0 flex-1 basis-32 md:flex-none">
          <label htmlFor="rentang-dari" className="mb-1 block text-sm font-semibold">
            {messages.common.from}
          </label>
          <input
            id="rentang-dari"
            type="date"
            name="from"
            defaultValue={range?.from}
            min={earliest}
            max={today}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'rentang-galat' : undefined}
            className="field-input"
          />
        </div>
        <div className="min-w-0 flex-1 basis-32 md:flex-none">
          <label htmlFor="rentang-sampai" className="mb-1 block text-sm font-semibold">
            {messages.common.to}
          </label>
          <input
            id="rentang-sampai"
            type="date"
            name="to"
            defaultValue={range?.to}
            min={earliest}
            max={today}
            required
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? 'rentang-galat' : undefined}
            className="field-input"
          />
        </div>
        {children}
        <button
          type="submit"
          className={`btn w-full md:w-auto ${submitLabel ? 'btn-primary' : 'btn-outline'}`}
        >
          {submitLabel ?? messages.common.show}
        </button>
      </form>
      {error ? (
        <p id="rentang-galat" role="alert" className="notice notice-error">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** "Sebelumnya" / "Halaman x dari y" / "Berikutnya" as links; nothing when there is one page. */
export function Pagination({
  page,
  totalPages,
  hrefFor,
  messages,
}: {
  page: number;
  totalPages: number;
  hrefFor: (page: number) => string;
  messages: Messages;
}) {
  if (totalPages <= 1) {
    return null;
  }
  return (
    <nav aria-label={messages.common.paging} className="mt-4 flex items-center gap-3">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className="btn btn-outline">
          {messages.common.previous}
        </Link>
      ) : null}
      <p className="text-sm">
        {formatMessage(messages.common.pageOf, { page, total: totalPages })}
      </p>
      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className="btn btn-outline">
          {messages.common.next}
        </Link>
      ) : null}
    </nav>
  );
}
