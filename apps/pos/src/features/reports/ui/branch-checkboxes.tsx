import type { ScopeBranch } from '@/components/branch-scope-rail';
import type { Messages } from '@/messages';

/**
 * One, several or every branch (FR-30), so a checkbox group rather than the one-of-many rail
 * the other owner screens use (04-ui-plan.md, 11.2 item 5). It sits inside the range form, so
 * one press submits both — "Tampilkan" on Laporan, "Unduh CSV" on Kelola Data (FR-60).
 *
 * It takes the shared `ScopeBranch` rather than `features/branches`'s own `Branch`, which is
 * assignable to it: a presentation component needs four fields and no more, and this way
 * `features/reports` does not reach into another feature for a type.
 */
export function BranchCheckboxes({
  branches,
  selected,
  messages,
}: {
  branches: ScopeBranch[];
  selected: string[];
  messages: Messages;
}) {
  return (
    <fieldset className="basis-full">
      <legend className="mb-1 text-sm font-semibold">{messages.report.branchesField}</legend>
      <div className="flex flex-wrap gap-x-6">
        {branches.map((branch) => (
          <label key={branch.id} className="flex min-h-11 items-center gap-2">
            <input
              type="checkbox"
              name="branchIds"
              value={branch.id}
              defaultChecked={selected.includes(branch.id)}
              className="accent-accent size-5"
            />
            <span>
              {branch.name}
              {branch.isActive ? null : (
                <span className="text-ink-muted text-sm"> · {messages.branches.inactive}</span>
              )}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
