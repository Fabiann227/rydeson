import Link from 'next/link';
import type { Messages } from '@/messages';
import type { StaffAccount } from '../schema';

/**
 * The account table (04-ui-plan.md, 13.23). The owner's own row is listed but not editable
 * here: there is exactly one owner account in this system and no endpoint changes a role.
 */
export function StaffTable({
  accounts,
  selectedId,
  messages,
}: {
  accounts: StaffAccount[];
  selectedId: string | null;
  messages: Messages;
}) {
  const text = messages.staffAdmin;
  return (
    <>
      <table className="data-table max-md:hidden">
        <caption className="sr-only">{text.listHeading}</caption>
        <thead>
          <tr>
            <th scope="col">{text.columnName}</th>
            <th scope="col">{text.columnSignInName}</th>
            <th scope="col">{text.columnBranch}</th>
            <th scope="col" className="max-lg:hidden">
              {text.columnRole}
            </th>
            <th scope="col">{text.columnStatus}</th>
            <th scope="col">
              <span className="sr-only">{messages.products.columnAction}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr
              key={account.id}
              aria-current={account.id === selectedId ? 'true' : undefined}
              className={account.isActive ? '' : 'text-ink-muted'}
            >
              <th scope="row">{account.displayName}</th>
              <td className="font-mono break-all">{account.signInName}</td>
              <td>{account.branchName ?? messages.common.none}</td>
              <td className="max-lg:hidden">{messages.roles[account.role]}</td>
              <td>{account.isActive ? messages.branches.active : messages.branches.inactive}</td>
              <td className="is-number">
                {account.role === 'owner' ? (
                  <span className="text-ink-subtle text-sm">{text.ownerRow}</span>
                ) : (
                  <Link href={`/kelola-staff/${account.id}`} className="btn btn-text">
                    {messages.common.edit}
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul aria-label={text.listHeading} className="border-line border-t md:hidden">
        {accounts.map((account) => (
          <li
            key={account.id}
            className={`row-link border-line min-h-16 border-b py-2 ${
              account.isActive ? '' : 'text-ink-muted'
            }`}
          >
            <p>
              {account.role === 'owner' ? (
                <span className="font-semibold">{account.displayName}</span>
              ) : (
                <Link
                  href={`/kelola-staff/${account.id}`}
                  className="row-link-target font-semibold"
                >
                  {account.displayName}
                </Link>
              )}
            </p>
            <p className="text-ink-muted font-mono text-sm break-all">{account.signInName}</p>
            <p className="text-ink-muted text-sm">
              {account.branchName ?? messages.common.none} · {messages.roles[account.role]} ·{' '}
              {account.isActive ? messages.branches.active : messages.branches.inactive}
            </p>
          </li>
        ))}
      </ul>
    </>
  );
}
