import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BranchScopeRail, readBranchScope } from '@/components/branch-scope-rail';
import { EmptyState, ResultLine } from '@/components/data-views';
import { quantity } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { listSelectable } from '@/features/branches/queries';
import { listStaffAccounts } from '@/features/staff/queries';
import { getRequestMessages } from '@/lib/i18n';
import type { Actor } from '@/lib/actor';
import { formatMessage } from '@/messages';
import { StaffForm } from './staff-form';
import { StaffTable } from './staff-table';

export type StaffSelection = { kind: 'none' } | { kind: 'new' } | { kind: 'edit'; id: string };

/**
 * Kelola Staff (04-ui-plan.md, 13.23): the account table with the branch scope rail, and the
 * form beside it from 1024 px. There is no role control anywhere: this endpoint always writes
 * `role = "staff"` and the database allows exactly one owner row.
 */
export async function StaffScreen({
  actor,
  selection,
  scopeParam,
}: {
  actor: Actor;
  selection: StaffSelection;
  scopeParam?: string;
}) {
  const { messages } = await getRequestMessages();
  const text = messages.staffAdmin;
  const { accounts } = listStaffAccounts();
  const branches = listSelectable(actor);
  const current = readBranchScope(scopeParam, branches);

  const selected =
    selection.kind === 'edit' ? accounts.find((account) => account.id === selection.id) : null;
  if (selection.kind === 'edit' && (!selected || selected.role === 'owner')) {
    notFound();
  }
  const paneOpen = selection.kind !== 'none';
  const visible =
    current === null ? accounts : accounts.filter((account) => account.branchId === current);

  return (
    <OfficePage
      heading={text.title}
      action={
        paneOpen ? undefined : (
          <Link href="/kelola-staff/baru" className="btn btn-primary">
            {text.add}
          </Link>
        )
      }
      scope={
        <BranchScopeRail
          path="/kelola-staff"
          branches={branches}
          current={current}
          messages={messages}
        />
      }
    >
      <div className="lg:flex lg:items-start lg:gap-6">
        <div className={`min-w-0 flex-1 ${paneOpen ? 'max-lg:hidden' : ''}`}>
          <ResultLine>{formatMessage(text.count, { n: quantity(visible.length) })}</ResultLine>
          {visible.length === 0 ? (
            <EmptyState message={text.listHeading} />
          ) : (
            <StaffTable accounts={visible} selectedId={selected?.id ?? null} messages={messages} />
          )}
        </div>

        {paneOpen ? (
          <aside className="lg:border-line max-w-lg lg:sticky lg:top-0 lg:max-h-dvh lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:pl-6 xl:w-112">
            <p className="mb-3 lg:hidden">
              <Link href="/kelola-staff" className="pos-link inline-flex min-h-11 items-center">
                {text.backToList}
              </Link>
            </p>
            <StaffForm
              key={selected?.id ?? 'baru'}
              account={selected ?? null}
              branches={branches}
            />
          </aside>
        ) : null}
      </div>
    </OfficePage>
  );
}
