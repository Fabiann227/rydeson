'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Role } from '@/domain/permissions';
import { AccountMenu } from './account-menu';
import mark from './brand/rydeson-mark.png';
import { LocaleSwitch } from './locale-switch';
import { useMessages } from './locale-provider';
import { COUNTER_DESTINATIONS, isCurrentPath } from './navigation';
import { DestinationList } from './destination-list';

/**
 * The counter shell's band (04-ui-plan.md, 11.1): the shop naming itself, the language
 * switch and the account disclosure in one row, and from 768 px the seven staff
 * destinations in a second row, set on one white pill with a navy pill under the current
 * one (design board `Kasir-B`). Every control in it is at least 48 px tall, the wordmark
 * included, which is what closes QA finding 3.
 *
 * The band stands on the ground rather than on a colour of its own: in Etalase the objects
 * float and the ground runs behind them.
 */
export function ShopBand({
  role,
  displayName,
  branchName,
  branchCode,
}: {
  role: Role;
  displayName: string;
  branchName: string | null;
  branchCode: string | null;
}) {
  const messages = useMessages();
  const pathname = usePathname();
  const menuId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);

  // Kasir has no tab bar: below 768 px its navigation is this disclosure (plan 11.1).
  const needsMenu = pathname === '/kasir';
  const home = role === 'owner' ? '/dasbor' : '/kasir';

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && menuOpen) {
      setMenuOpen(false);
      toggleRef.current?.focus();
    }
  }

  return (
    <header
      className="pos-shop-band relative shrink-0 px-3 pt-2 print:hidden"
      onKeyDown={onKeyDown}
    >
      <div className="flex min-h-14 flex-wrap items-center gap-x-2 gap-y-1">
        <Link
          href={home}
          className="focus-inset rounded-control flex min-h-12 min-w-12 shrink-0 items-center justify-center gap-3 px-2 text-lg font-extrabold md:justify-start"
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
          {/* Below 768 px the `h1` carries the context; the mark plus its padding keeps the
              48 x 48 target without crowding the locale switch and the two disclosures. */}
          <span className="whitespace-nowrap max-md:sr-only">{messages.app.name}</span>
        </Link>
        <p className="pos-label flex items-center whitespace-nowrap max-md:hidden">
          {messages.counter.shopLabel}
        </p>

        <div className="ml-auto flex items-center gap-x-2">
          <LocaleSwitch size="lg" />
          {needsMenu ? (
            <button
              ref={toggleRef}
              type="button"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              className="btn btn-outline btn-lg shadow-lift md:hidden"
              onClick={() => setMenuOpen(!menuOpen)}
            >
              {messages.shell.menu}
            </button>
          ) : null}
          <AccountMenu
            role={role}
            displayName={displayName}
            branchName={branchName}
            branchCode={branchCode}
            size="lg"
          />
        </div>
      </div>

      <nav aria-label={messages.counter.navigation} className="pt-1 pb-1 max-md:hidden">
        <ul className="pos-group focus-inset w-fit max-w-full overflow-x-auto">
          {COUNTER_DESTINATIONS.map((destination) => (
            <li key={destination.key} className="flex">
              <Link
                href={destination.href}
                aria-current={isCurrentPath(pathname, destination.href) ? 'page' : undefined}
                className="pos-pill min-h-12"
              >
                {destination.label(messages)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div
        id={menuId}
        hidden={!menuOpen}
        className="pos-card text-ink absolute inset-x-3 top-full z-40 overflow-hidden md:hidden"
      >
        <nav aria-label={messages.counter.navigation}>
          <DestinationList destinations={COUNTER_DESTINATIONS} itemClass="min-h-12" />
        </nav>
      </div>
    </header>
  );
}
