import type { Metadata } from 'next';
import { Notice } from '@/components/data-views';
import { date } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { describeRange, RangePicker, type DateRange } from '@/components/range-picker';
import { type RawSearchParams, singleParam } from '@/components/search-params';
import { DomainError } from '@/domain/errors';
import type { Locale } from '@/domain/format';
import { addDays, businessDateOf, earliestHistoryDate } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import { listProductsAndCategories } from '@/features/catalog/queries';
import { getReport } from '@/features/reports/queries';
import { reportParamsSchema, type Report } from '@/features/reports/schema';
import { BranchCheckboxes } from '@/features/reports/ui/branch-checkboxes';
import { ReportView } from '@/features/reports/ui/report-view';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';
import { formatMessage, type Messages } from '@/messages';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.report.title };
}

type Loaded = { ok: true; report: Report } | { ok: false; message: string };

function rangeMessage(code: string, today: string, messages: Messages, locale: Locale): string {
  const known = messages.validation as Record<string, string>;
  return formatMessage(known[code] ?? messages.validation.range_invalid_date, {
    from: date(earliestHistoryDate(today), locale),
    to: date(today, locale),
  });
}

/** An invalid range is an error state under the date fields, never a 500 (flow 6, 2a). */
function loadReport(
  raw: { from?: string; to?: string; branchIds?: string[] },
  branchIds: string[],
  today: string,
  messages: Messages,
  locale: Locale,
  actor: Parameters<typeof resolveReadScope>[0],
): Loaded {
  const params = reportParamsSchema.safeParse(raw);
  if (!params.success) {
    return { ok: false, message: messages.validation.range_invalid_date };
  }
  try {
    const scope = resolveReadScope(actor, branchIds.length > 0 ? branchIds : null);
    return { ok: true, report: getReport(params.data, scope, getClock()) };
  } catch (error) {
    if (error instanceof DomainError && error.code === 'validation_failed') {
      const code = Object.values(error.fields ?? {})[0] ?? 'range_invalid_date';
      return { ok: false, message: rangeMessage(code, today, messages, locale) };
    }
    if (error instanceof DomainError && error.code === 'not_found') {
      return { ok: false, message: messages.validation.not_found };
    }
    throw error;
  }
}

/**
 * Laporan (FR-30, FR-58, FR-59). The range and the branch selection both live in the URL, in
 * one `GET` form with one "Tampilkan" button, so the view is shareable and needs no client
 * JavaScript. With nothing ticked the report covers every branch and says so (flow 6 2b).
 */
export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('reports.view');
  const { messages, locale } = await getRequestMessages();
  const query = await searchParams;
  const today = businessDateOf(getClock().now());
  const requested = { from: singleParam(query.from), to: singleParam(query.to) };
  const raw = requested.from || requested.to ? requested : { from: addDays(today, -6), to: today };
  const asked = query.branchIds;
  const branchIds = (Array.isArray(asked) ? asked : asked ? [asked] : []).filter(
    (value) => value !== '',
  );

  const branches = listSelectable(actor);
  const loaded = loadReport(raw, branchIds, today, messages, locale, actor);
  const range: DateRange | null = loaded.ok
    ? { from: loaded.report.range.from, to: loaded.report.range.to }
    : null;
  const rangeText = range ? describeRange(range, locale, messages) : '';
  const categoryNames = new Map(
    listProductsAndCategories().products.map((product) => [product.id, product.categoryName]),
  );

  return (
    <OfficePage heading={messages.report.title}>
      <RangePicker
        path="/laporan"
        range={range}
        today={today}
        earliest={earliestHistoryDate(today)}
        error={loaded.ok ? null : loaded.message}
        messages={messages}
      >
        <BranchCheckboxes branches={branches} selected={branchIds} messages={messages} />
      </RangePicker>

      {branchIds.length === 0 ? (
        <div className="mt-3">
          <Notice kind="info">{messages.report.noBranchSelected}</Notice>
        </div>
      ) : null}

      {loaded.ok ? (
        <div className="mt-6">
          <ReportView
            report={loaded.report}
            rangeText={rangeText}
            categoryOf={(productId) => categoryNames.get(productId) ?? ''}
            messages={messages}
            locale={locale}
          />
        </div>
      ) : null}
    </OfficePage>
  );
}
