import Link from 'next/link';
import { quantity, time } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { formatMessage, type Messages } from '@/messages';
import type { DistributionView } from '../schema';

/**
 * One stored distribution (04-ui-plan.md 13.17), read-only: both halves of the movement with
 * the reference they share. A distribution cannot be edited — a mistake is corrected with a
 * reverse distribution, which the note says in words (FR-46).
 */
export function DistributionDetail({
  distribution,
  messages,
}: {
  distribution: DistributionView;
  messages: Messages;
}) {
  const text = messages.distribution;
  const central = messages.supplyStock.central;
  const branch = `${distribution.branchName} (${distribution.branchCode})`;
  const from = distribution.direction === 'to_branch' ? central : branch;
  const to = distribution.direction === 'to_branch' ? branch : central;

  return (
    <OfficePage
      heading={`${text.detailTitle} ${distribution.reference}`}
      note={formatMessage(text.movedFromTo, { from, to })}
      action={
        <Link href="/monitor-stok/bahan" className="pos-link inline-flex min-h-11 items-center">
          {text.backToList}
        </Link>
      }
    >
      <p role="status" className="notice notice-success">
        {formatMessage(text.saved, { n: quantity(distribution.itemCount), from, to })}
      </p>
      <p className="text-ink-muted mt-2 text-sm">
        {formatMessage(text.createdBy, {
          name: distribution.createdBy.displayName,
          time: time(distribution.createdAt),
        })}
      </p>
      <p className="text-ink-muted mt-1 text-sm">
        {formatMessage(text.sharedReference, { reference: distribution.reference })}
      </p>

      <section aria-labelledby="isi-distribusi" className="mt-6">
        <h2 id="isi-distribusi" className="pos-label mb-2">
          {text.detailHeading}
        </h2>
        <table className="data-table">
          <caption className="sr-only">{text.detailHeading}</caption>
          <thead>
            <tr>
              <th scope="col">{text.columnItem}</th>
              <th scope="col" className="is-number">
                {text.columnQuantity}
              </th>
            </tr>
          </thead>
          <tbody>
            {distribution.lines.map((line) => (
              <tr key={line.supplyItemId}>
                <th scope="row">
                  <Link
                    href={`/monitor-stok/pusat/${line.supplyItemId}`}
                    className="pos-link inline-flex min-h-11 items-center"
                  >
                    {line.name}
                  </Link>
                  <span className="text-ink-muted block text-sm font-normal">
                    {messages.supplyUnits[line.unit]}
                  </span>
                </th>
                <td className="is-number pos-num">{quantity(line.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      <p className="text-ink-muted mt-6 max-w-prose text-sm">{text.note}</p>
    </OfficePage>
  );
}
