import Link from 'next/link';
import type { Messages } from '@/messages';
import { withQuery } from './range-picker';

export const ALL_BRANCHES_PARAM = 'semua';

export type ScopeBranch = { id: string; code: string; name: string; isActive: boolean };

/**
 * One-of-many branch links reflecting `?cabang=` (04-ui-plan.md, 11.2 item 5). The scope is
 * in the URL, so it is shareable, survives a reload and needs no client state. It scrolls
 * sideways below 768 px and every item is a 44 px hit area.
 */
export function BranchScopeRail({
  path,
  branches,
  current,
  keep = {},
  allLabel,
  extra,
  messages,
}: {
  path: string;
  branches: ScopeBranch[];
  /** The branch id in force, or `null` for every branch. */
  current: string | null;
  /** URL parameters a change of scope must keep. */
  keep?: Record<string, string | undefined>;
  /** Overrides "Semua cabang" where the scope is wider than branches ("Semua lokasi"). */
  allLabel?: string;
  /**
   * One option that is not a branch, placed second. The supply screens use it for the
   * central store, which is a `stock_location` and not a branch row (ADR 0008).
   */
  extra?: { value: string; label: string };
  messages: Messages;
}) {
  const itemClass = 'pos-pill focus-inset min-h-11';

  return (
    <nav aria-label={messages.branches.scope} className="mt-4">
      <ul className="pos-group focus-inset w-fit max-w-full overflow-x-auto">
        <li className="flex">
          <Link
            href={withQuery(path, { ...keep, cabang: undefined })}
            aria-current={current === null ? 'true' : undefined}
            className={itemClass}
          >
            {allLabel ?? messages.branches.all}
          </Link>
        </li>
        {extra ? (
          <li className="flex">
            <Link
              href={withQuery(path, { ...keep, cabang: extra.value })}
              aria-current={current === extra.value ? 'true' : undefined}
              className={itemClass}
            >
              {extra.label}
            </Link>
          </li>
        ) : null}
        {branches.map((branch) => (
          <li key={branch.id} className="flex">
            <Link
              href={withQuery(path, { ...keep, cabang: branch.id })}
              aria-current={current === branch.id ? 'true' : undefined}
              className={itemClass}
            >
              {branch.name}
              {branch.isActive ? null : (
                <span className="text-ink-muted ml-2 text-sm font-normal">
                  {messages.branches.inactive}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Reads `?cabang=` into a branch id, or `null` for every branch. An unknown value is `null`. */
export function readBranchScope(value: string | undefined, branches: ScopeBranch[]): string | null {
  if (value === undefined || value === ALL_BRANCHES_PARAM) {
    return null;
  }
  return branches.some((branch) => branch.id === value) ? value : null;
}

/**
 * The same, with one extra value allowed through (the central store). An unknown value is
 * `null`, so a hand-edited URL shows everything rather than an error.
 */
export function readLocationScope(
  value: string | undefined,
  branches: ScopeBranch[],
  extraValue: string,
): string | null {
  if (value === extraValue) {
    return value;
  }
  return readBranchScope(value, branches);
}
