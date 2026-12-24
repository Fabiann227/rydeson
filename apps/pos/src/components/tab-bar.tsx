'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { DestinationList } from './destination-list';
import { useMessages } from './locale-provider';
import { COUNTER_OVERFLOW, COUNTER_TABS, isCurrentPath } from './navigation';

/**
 * The counter shell's bottom bar below 768 px (04-ui-plan.md, 11.1): the built destinations
 * plus "Lainnya", an upward disclosure — not a modal, no focus trap, `Esc` closes it and
 * returns focus to its toggle.
 *
 * Nothing is rendered on Kasir: during a sale the bottom of the screen belongs to the total
 * and the one action that completes it, and a tab there is a mis-tap that loses the order.
 * From 768 px the band's second row carries the same destinations, so there is no bottom bar.
 *
 * **Which destinations are tabs is declared, not derived from "is it built yet".** The plan
 * fixes four — Kasir, Riwayat, Stok, Setor — because seven labels at 360 px leave 51 px each,
 * below the 44 px target once padding is counted. Deriving the tabs from "is this screen
 * built" is what silently shipped six tabs in slice 3 and would have shipped seven in slice
 * 4, which is how a 360 px bar drifts below its target width without anyone changing this
 * file. `COUNTER_TABS` is the declared four, and the other three live behind "Lainnya".
 */
export function TabBar() {
  const messages = useMessages();
  const pathname = usePathname();
  const panelId = useId();
  const toggleRef = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);

  if (pathname === '/kasir') {
    return null;
  }

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key === 'Escape' && open) {
      setOpen(false);
      toggleRef.current?.focus();
    }
  }

  return (
    <>
      {/* Keeps the last row of content clear of the fixed bar. */}
      <div aria-hidden="true" className="h-20 shrink-0 md:hidden print:hidden" />
      <nav
        aria-label={messages.counter.navigation}
        onKeyDown={onKeyDown}
        className="pos-tab-bar bg-surface fixed inset-x-0 bottom-0 z-20 md:hidden print:hidden"
      >
        <div
          id={panelId}
          hidden={!open}
          className="pos-card pos-popover absolute inset-x-2 bottom-full mb-2"
        >
          <DestinationList destinations={COUNTER_OVERFLOW} itemClass="min-h-12" />
        </div>
        <ul className="flex items-stretch gap-1 px-2 py-2">
          {COUNTER_TABS.map((destination) => {
            const current = isCurrentPath(pathname, destination.href);
            return (
              <li key={destination.key} className="flex flex-1">
                <Link
                  href={destination.href}
                  aria-current={current ? 'page' : undefined}
                  className="pos-pill focus-inset min-h-14 flex-1 px-1 text-center text-xs"
                >
                  {(destination.shortLabel ?? destination.label)(messages)}
                </Link>
              </li>
            );
          })}
          <li className="flex flex-1">
            <button
              ref={toggleRef}
              type="button"
              aria-expanded={open}
              aria-controls={panelId}
              className="pos-pill focus-inset min-h-14 flex-1 px-1 text-center text-xs"
              onClick={() => setOpen(!open)}
            >
              {messages.counter.otherDestinations}
            </button>
          </li>
        </ul>
      </nav>
    </>
  );
}
