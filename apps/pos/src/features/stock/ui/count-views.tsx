import { quantity, signedQuantity } from '@/components/format';
import { formatMessage, type Messages } from '@/messages';
import type { StockCountLineView, StockCountView } from '../schema';

/** A difference, signed — but a line counted exactly as recorded reads `0`, not `+0`. */
function difference(variance: number): string {
  return variance === 0 ? '0' : signedQuantity(variance);
}

/** A line's decision as a word; nothing here is carried by colour alone (plan §15). */
export function DecisionWord({
  decision,
  messages,
}: {
  decision: StockCountLineView['decision'];
  messages: Messages;
}) {
  const text = messages.dailyCount;
  if (decision === 'confirmed') {
    return <span className="text-success font-bold">{text.decisionConfirmed}</span>;
  }
  if (decision === 'rejected') {
    return <span className="text-danger font-bold">{text.decisionRejected}</span>;
  }
  return <span className="text-ink-muted">{text.decisionPending}</span>;
}

/**
 * The variances of one count, read-only: what the branch sees after submitting and what the
 * owner sees once the count is settled. Three figures and the decision, no cost.
 */
export function VarianceTable({
  lines,
  showDecision,
  messages,
}: {
  lines: StockCountLineView[];
  showDecision: boolean;
  messages: Messages;
}) {
  const text = messages.dailyCount;
  return (
    <>
      <table className="data-table max-md:hidden">
        <caption className="sr-only">{text.varianceHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnProduct}</th>
            <th scope="col" className="is-number">
              {text.columnRecorded}
            </th>
            <th scope="col" className="is-number">
              {text.columnCounted}
            </th>
            <th scope="col" className="is-number">
              {text.columnVariance}
            </th>
            {showDecision ? <th scope="col">{text.columnDecision}</th> : null}
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.productId}>
              <th scope="row">
                {line.name}
                <span className="text-ink-muted block font-mono text-sm font-normal">
                  {line.sku}
                </span>
              </th>
              <td className="is-number pos-num">{quantity(line.recordedQuantity)}</td>
              <td className="is-number pos-num">{quantity(line.countedQuantity)}</td>
              <td className="is-number pos-num">{difference(line.variance)}</td>
              {showDecision ? (
                <td>
                  <DecisionWord decision={line.decision} messages={messages} />
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.varianceHeading} className="border-line border-t md:hidden">
        {lines.map((line) => (
          <li key={line.productId} className="border-line border-b py-2">
            <p className="flex justify-between gap-3">
              <span className="font-semibold">{line.name}</span>
              <span className="pos-num">{difference(line.variance)}</span>
            </p>
            <p className="text-ink-muted flex flex-wrap justify-between gap-x-3 text-sm">
              <span className="pos-num">
                {formatMessage(text.recordedInline, { n: quantity(line.recordedQuantity) })} ·{' '}
                {text.columnCounted} {quantity(line.countedQuantity)}
              </span>
              {showDecision ? <DecisionWord decision={line.decision} messages={messages} /> : null}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}

/** The one-line summary of a count's state, used on both the branch and owner screens. */
export function CountStatusLine({
  count,
  messages,
}: {
  count: StockCountView;
  messages: Messages;
}) {
  const text = messages.dailyCount;
  return (
    <p className="text-sm">
      {count.status === 'pending' ? text.statusPending : text.statusSettled}
      {' · '}
      {formatMessage(text.pendingRow, {
        branch: count.branchName,
        date: count.businessDate,
        n: count.varianceCount,
      })}
    </p>
  );
}
