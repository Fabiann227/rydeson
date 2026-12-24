'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { AccountMenu } from './account-menu';
import mark from './brand/rydeson-mark.png';
import { IndexRail } from './index-rail';
import { LocaleSwitch } from './locale-switch';
import { useMessages } from './locale-provider';

/**
 * The office shell's app bar (04-ui-plan.md, 11.2): a panel with a hairline under it, its
 * controls outlined (dark foundation, 2026-12-25). Below 1024 px a "Menu" disclosure is the first control after the wordmark
 * and holds the same index of sixteen menus that the rail shows from 1024 px. Every control
 * is at least 44 px tall.
 */
export function OfficeBar({ displayName }: { displayName: string }) {
  const messages = useMessages();
  const pathname = usePathname();
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  // The disclosure belongs to the page it was opened on: navigating closes it.
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const open = openedOn === pathname;

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && open) {
      setOpenedOn(null);
      toggleRef.current?.focus();
    }
  }

  return (
    <header className="pos-app-bar relative shrink-0 px-3 py-2 print:hidden" onKeyDown={onKeyDown}>
      <div className="flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1">
        <Link
          href="/dasbor"
          className="focus-inset rounded-control flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-3 px-2 text-lg font-semibold md:justify-start"
        >
          {/* A plain <img>: next/image adds an inline style, which the CSP forbids. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mark.src}
            width={mark.width}
            height={mark.height}
            alt={messages.app.markAlt}
            className="h-7 w-auto"
          />
          {/* Below 768 px the mark alone keeps the 44 px target without crowding the "Menu"
              disclosure, the locale switch and "Akun" off the bar. */}
          <span className="whitespace-nowrap max-md:sr-only">{messages.app.name}</span>
        </Link>
        <button
          ref={toggleRef}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          className="btn btn-outline shrink-0 lg:hidden"
          onClick={() => setOpenedOn(open ? null : pathname)}
        >
          {messages.shell.menu}
        </button>
        <p className="pos-label flex items-center whitespace-nowrap max-xl:hidden">
          {messages.counter.shopLabel}
        </p>

        <div className="ml-auto flex items-center gap-x-2">
          <p className="text-ink-muted text-sm whitespace-nowrap max-md:hidden">
            {messages.roles.owner}
          </p>
          <LocaleSwitch />
          <AccountMenu
            role="owner"
            displayName={displayName}
            branchName={null}
            branchCode={null}
            size="md"
          />
        </div>
      </div>

      <div
        id={panelId}
        hidden={!open}
        className="pos-menu-sheet pos-card pos-popover absolute inset-x-3 top-full z-40 mt-2 lg:hidden"
      >
        <IndexRail variant="sheet" />
      </div>
    </header>
  );
}
