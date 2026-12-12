import type { Metadata } from 'next';
import { Notice } from '@/components/data-views';
import { OfficePage } from '@/components/page-layout';
import type { DateRange } from '@/components/range-picker';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { addDays, businessDateOf, earliestHistoryDate, validateReportRange } from '@/domain/time';
import { listSelectable } from '@/features/branches/queries';
import { TransactionExportForm } from '@/features/reports/ui/export-form';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.manageData.title };
}

/**
 * Kelola Data (FR-60, FR-62; 04-ui-plan.md 13.26): take the transaction report out as a
 * file, and say plainly what else is not here.
 *
 * The page itself runs no query against resettable data — the file is produced by the CSV
 * endpoint when the button is pressed, not by this render — so the only read is the branch
 * list the checkbox group needs. The range is validated here as well as at the endpoint, so
 * a hand-edited address shows the error under the date fields rather than handing the
 * visitor a download that fails.
 *
 * FR-62 is the second half of the screen and is written as a definition list of what does
 * not exist, each entry ending in "belum ada" rather than in a promise.
 */
export default async function ManageDataPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('reports.view');
  const { messages } = await getRequestMessages();
  const text = messages.manageData;
  const query = await searchParams;
  const today = businessDateOf(getClock().now());

  const asked = { from: singleParam(query.from), to: singleParam(query.to) };
  const requested =
    asked.from || asked.to
      ? { from: asked.from ?? asked.to ?? today, to: asked.to ?? asked.from ?? today }
      : { from: addDays(today, -6), to: today };
  const checked = validateReportRange(requested.from, requested.to, today);
  const range: DateRange | null = checked.ok ? requested : null;
  const rangeError = checked.ok
    ? null
    : ((messages.validation as Record<string, string>)[checked.code] ??
      messages.validation.range_invalid_date);

  const branchIds = (
    Array.isArray(query.branchIds) ? query.branchIds : query.branchIds ? [query.branchIds] : []
  ).filter((value) => value !== '');

  return (
    <OfficePage heading={text.title} note={messages.branches.businessWide}>
      <TransactionExportForm
        range={range}
        today={today}
        earliest={earliestHistoryDate(today)}
        branches={listSelectable(actor)}
        selectedBranchIds={branchIds}
        rangeError={rangeError}
        messages={messages}
      />

      <section aria-labelledby="kelola-data-hanya-ekspor" className="mt-8 max-w-prose">
        <h2 id="kelola-data-hanya-ekspor" className="pos-label border-line border-b pb-2">
          {text.onlyExportHeading}
        </h2>
        <div className="mt-3">
          <Notice kind="info">{text.onlyExportNote}</Notice>
        </div>
      </section>

      <section aria-labelledby="kelola-data-belum-ada" className="mt-8 max-w-prose">
        <h2 id="kelola-data-belum-ada" className="pos-label border-line border-b pb-2">
          {text.notAvailableHeading}
        </h2>
        <dl className="mt-1">
          {(
            [
              [text.retentionTerm, text.retentionText],
              [text.archiveTerm, text.archiveText],
              [text.bulkTerm, text.bulkText],
              [text.importTerm, text.importText],
            ] as const
          ).map(([term, description]) => (
            <div key={term} className="border-line border-b py-3">
              <dt className="font-semibold">{term}</dt>
              <dd className="text-ink-muted">{description}</dd>
            </div>
          ))}
        </dl>
      </section>
    </OfficePage>
  );
}
