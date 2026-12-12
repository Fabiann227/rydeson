import Link from 'next/link';
import { quantity } from '@/components/format';
import { formatMessage, type Messages } from '@/messages';
import type { BranchWithCounts } from '../schema';

/**
 * The branch table (04-ui-plan.md, 13.24): six branches at most, compared on the same
 * attributes, so a table. Below 768 px it becomes stacked rows that name each value.
 */
export function BranchesTable({
  branches,
  selectedId,
  messages,
}: {
  branches: BranchWithCounts[];
  selectedId: string | null;
  messages: Messages;
}) {
  const text = messages.branchAdmin;
  const taxWord = (branch: BranchWithCounts) =>
    branch.tax.enabled
      ? formatMessage(messages.branches.taxOn, { percent: branch.tax.ratePercent })
      : messages.branches.taxOff;
  /** On a phone the row has no "Pajak" header to lean on, so the word stands alone. */
  const taxPhrase = (branch: BranchWithCounts) =>
    branch.tax.enabled ? taxWord(branch) : messages.branches.taxOffInline;

  return (
    <>
      <table className="data-table max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnBranch}</th>
            <th scope="col">{text.columnCity}</th>
            <th scope="col" className="is-number">
              {text.columnStaff}
            </th>
            <th scope="col" className="is-number max-lg:hidden">
              {text.columnSales}
            </th>
            <th scope="col">{text.columnTax}</th>
            <th scope="col">{text.columnStatus}</th>
            <th scope="col">
              <span className="sr-only">{messages.products.columnAction}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {branches.map((branch) => (
            <tr
              key={branch.id}
              aria-current={branch.id === selectedId ? 'true' : undefined}
              className={branch.isActive ? '' : 'text-ink-muted'}
            >
              <th scope="row">
                {branch.name}
                <span className="text-ink-muted block font-mono text-sm font-normal">
                  {branch.code}
                </span>
              </th>
              <td>{branch.city}</td>
              <td className="is-number pos-num">{quantity(branch.staffCount)}</td>
              <td className="is-number pos-num max-lg:hidden">{quantity(branch.saleCount)}</td>
              <td>{taxWord(branch)}</td>
              <td>{branch.isActive ? messages.branches.active : messages.branches.inactive}</td>
              <td className="is-number">
                <Link href={`/kelola-cabang/${branch.id}`} className="btn btn-text">
                  {messages.common.edit}
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {branches.map((branch) => (
          <li
            key={branch.id}
            className={`row-link border-line min-h-16 border-b py-2 ${
              branch.isActive ? '' : 'text-ink-muted'
            }`}
          >
            <p className="flex justify-between gap-3">
              <Link href={`/kelola-cabang/${branch.id}`} className="row-link-target font-semibold">
                {branch.name}
              </Link>
              <span className="font-mono text-sm">{branch.code}</span>
            </p>
            <p className="text-ink-muted text-sm">
              {branch.city} · {text.columnStaff} {quantity(branch.staffCount)} · {taxPhrase(branch)}{' '}
              · {branch.isActive ? messages.branches.active : messages.branches.inactive}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
