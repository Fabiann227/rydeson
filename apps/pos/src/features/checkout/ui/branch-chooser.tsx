import Link from 'next/link';
import type { Branch } from '@/features/branches/schema';
import type { Messages } from '@/messages';

/**
 * `/kasir` without `?cabang=` in an owner session (04-ui-plan.md, 13.2.7): list rows, one
 * per branch, each a link that opens Kasir there. An inactive branch is listed without a
 * link, because a deactivated branch accepts no new sale (FR-38).
 *
 * List rows rather than tiles: a branch is identified by its name, and four of them are not
 * chosen by recognising a picture.
 */
export function BranchChooser({
  branches,
  messages,
  basePath = '/kasir',
}: {
  branches: Branch[];
  messages: Messages;
  /** Which screen the chosen branch opens; Kasir unless the caller says otherwise. */
  basePath?: string;
}) {
  return (
    <section aria-labelledby="pilih-cabang" className="p-4 pt-0">
      <div className="border-line bg-surface max-w-2xl border rounded-card overflow-hidden">
        <h2 id="pilih-cabang" className="border-line border-b px-4 py-3 text-xl font-semibold">
          {messages.checkout.chooseBranch}
        </h2>
        <ul>
          {branches.map((branch) => {
            const detail = (
              <>
                <span className="block font-semibold">{branch.name}</span>
                <span className="text-ink-muted block text-sm">
                  <span className="font-mono">{branch.code}</span> · {branch.city}
                  {branch.isActive ? '' : ` · ${messages.branches.inactive}`}
                </span>
              </>
            );
            return (
              <li key={branch.id} className="border-line border-b last:border-b-0">
                {branch.isActive ? (
                  <Link
                    href={`${basePath}?cabang=${branch.id}`}
                    className="focus-inset flex min-h-16 flex-col justify-center px-4 py-2"
                  >
                    {detail}
                  </Link>
                ) : (
                  <span
                    aria-disabled="true"
                    className="text-ink-muted flex min-h-16 flex-col justify-center px-4 py-2"
                  >
                    {detail}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
