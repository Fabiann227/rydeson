import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Messages } from '@/messages';

/**
 * Small presentation pieces the office room shares. None of them holds state, so they stay
 * server components and ship no JavaScript.
 */

/** A branch's name with its code, formatted the one way (04-ui-plan.md, section 9). */
export function BranchName({
  name,
  code,
  isActive = true,
  messages,
}: {
  name: string;
  code: string;
  isActive?: boolean;
  messages: Messages;
}) {
  return (
    <>
      {name} <span className="text-ink-muted font-mono text-sm">({code})</span>
      {isActive ? null : (
        <span className="text-ink-muted text-sm"> · {messages.branches.inactive}</span>
      )}
    </>
  );
}

export type Tone = 'normal' | 'muted' | 'low' | 'out' | 'danger' | 'success' | 'sim';

const TONE_CLASS: Record<Tone, string> = {
  normal: 'text-ink',
  muted: 'text-ink-muted',
  low: 'text-stock-low font-bold',
  out: 'text-stock-out font-bold',
  danger: 'text-danger font-bold',
  success: 'text-success font-bold',
  sim: 'text-sim font-bold',
};

/** A state as a word; the tone only reinforces it, never carries it (plan section 15). */
export function StatusText({ word, tone }: { word: string; tone: Tone }) {
  return <span className={TONE_CLASS[tone]}>{word}</span>;
}

const NOTICE_CLASS: Record<string, string> = {
  info: 'notice',
  success: 'notice notice-success',
  warning: 'notice notice-warning',
  error: 'notice notice-error',
  sim: 'notice notice-sim',
};

/**
 * One line of message at the top of a region. `live` makes it an announcement; nothing here
 * is timed — a notice stays until the state changes (WCAG 2.2.1).
 */
export function Notice({
  kind,
  live,
  children,
}: {
  kind: 'info' | 'success' | 'warning' | 'error' | 'sim';
  live?: 'status' | 'alert';
  children: ReactNode;
}) {
  return (
    <p role={live} className={NOTICE_CLASS[kind]}>
      {children}
    </p>
  );
}

/** Sub-view links under a page heading ("Produk · Kategori") as a segmented control. */
export function SubNav({
  label,
  views,
}: {
  label: string;
  views: { href: string; label: string; current: boolean }[];
}) {
  return (
    <nav aria-label={label} className="mt-4">
      <ul className="pos-group focus-inset w-fit max-w-full overflow-x-auto">
        {views.map((view) => (
          <li key={view.href} className="flex">
            <Link
              href={view.href}
              aria-current={view.current ? 'page' : undefined}
              className="pos-pill min-h-11"
            >
              {view.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The result line above a table: how many there are, and which part is on screen. */
export function ResultLine({ children }: { children: ReactNode }) {
  return (
    <p aria-live="polite" className="text-ink-muted mb-2 text-sm">
      {children}
    </p>
  );
}

/**
 * A table whose columns must not shrink below their content scrolls inside its own container
 * rather than pushing the page sideways (04-ui-plan.md, 12.1 "awkward data: long numbers").
 * The container is focusable and named, so it can be scrolled from the keyboard.
 */
export function TableScroll({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className="focus-inset table-scroll max-w-full overflow-x-auto"
    >
      {children}
    </div>
  );
}

/** What belongs here, and the action that puts it there. Never an illustration. */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="py-4">
      <p>{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}
