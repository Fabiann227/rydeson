'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMessages } from './locale-provider';
import { isCurrentPath, type Destination } from './navigation';

/**
 * A list of counter destinations as links: the tab bar's "Lainnya" disclosure and the Kasir
 * menu disclosure below 768 px (04-ui-plan.md 11.1).
 *
 * Until slice 6 this file also held `LaterSliceList`, for menu entries whose screens were
 * not built yet. Slice 6 built the last two, so `Destination.href` is no longer nullable and
 * there is nothing left to render as unavailable.
 */
export function DestinationList({
  destinations,
  itemClass,
}: {
  destinations: Destination[];
  /** `min-h-12` in the counter room, `min-h-11` in the office room. */
  itemClass: string;
}) {
  const messages = useMessages();
  const pathname = usePathname();

  return (
    <ul className="grid gap-0.5 p-2">
      {destinations.map((destination) => {
        const current = isCurrentPath(pathname, destination.href);
        return (
          <li key={destination.key}>
            <Link
              href={destination.href}
              aria-current={current ? 'page' : undefined}
              className={`pos-rail-item focus-inset ${itemClass}`}
            >
              {destination.label(messages)}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
