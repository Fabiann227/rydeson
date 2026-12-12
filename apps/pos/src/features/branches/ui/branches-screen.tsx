import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmptyState, ResultLine } from '@/components/data-views';
import { quantity } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { list as listBranches } from '@/features/branches/queries';
import { getRequestMessages } from '@/lib/i18n';
import { ALL_BRANCHES } from '@/lib/scope';
import { formatMessage } from '@/messages';
import { BranchForm } from './branch-form';
import { BranchesTable } from './branches-table';

export type BranchSelection = { kind: 'none' } | { kind: 'new' } | { kind: 'edit'; id: string };

/**
 * Kelola Cabang (04-ui-plan.md, 13.24): the branch table with its form beside it from
 * 1024 px, on its own page below that. Business-wide, so there is no branch scope rail —
 * this screen *is* about the branches.
 */
export async function BranchesScreen({ selection }: { selection: BranchSelection }) {
  const { messages } = await getRequestMessages();
  const text = messages.branchAdmin;
  const { branches, limits } = listBranches(ALL_BRANCHES);

  const selected =
    selection.kind === 'edit' ? branches.find((branch) => branch.id === selection.id) : null;
  if (selection.kind === 'edit' && !selected) {
    notFound();
  }
  const paneOpen = selection.kind !== 'none';
  const atCap = branches.length >= limits.maxBranches;

  return (
    <OfficePage
      heading={text.title}
      note={messages.branches.businessWide}
      action={
        paneOpen ? undefined : atCap ? (
          <p className="text-ink-muted text-sm">{text.capReached}</p>
        ) : (
          <Link href="/kelola-cabang/baru" className="btn btn-primary">
            {text.add}
          </Link>
        )
      }
    >
      <div className="lg:flex lg:items-start lg:gap-6">
        <div className={`min-w-0 flex-1 ${paneOpen ? 'max-lg:hidden' : ''}`}>
          <ResultLine>{formatMessage(text.count, { n: quantity(branches.length) })}</ResultLine>
          {branches.length === 0 ? (
            <EmptyState message={text.listHeading} />
          ) : (
            <BranchesTable
              branches={branches}
              selectedId={selected?.id ?? null}
              messages={messages}
            />
          )}
        </div>

        {paneOpen ? (
          <aside className="lg:border-line max-w-lg lg:sticky lg:top-0 lg:max-h-dvh lg:w-96 lg:shrink-0 lg:overflow-y-auto lg:border-l lg:pl-6 xl:w-112">
            <p className="mb-3 lg:hidden">
              <Link href="/kelola-cabang" className="pos-link inline-flex min-h-11 items-center">
                {text.backToList}
              </Link>
            </p>
            <BranchForm key={selected?.id ?? 'baru'} branch={selected ?? null} />
          </aside>
        ) : null}
      </div>
    </OfficePage>
  );
}
