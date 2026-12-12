'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useMessages } from './locale-provider';
import { isCurrentPath, OFFICE_GROUPS } from './navigation';

/**
 * The owner's index of sixteen menus in six groups (04-ui-plan.md, 11.2): large rounded
 * buttons on the rail's white card, with a navy pill and its soft navy shadow under the
 * current one (design board `Dasbor-B`). No icons, and the groups keep their headings, so
 * the position of a menu is learnable.
 *
 * The same list is the content of the "Menu" disclosure below 1024 px, where items are 48 px
 * rather than 44 px tall.
 */
export function IndexRail({ variant }: { variant: 'rail' | 'sheet' }) {
  const messages = useMessages();
  const pathname = usePathname();
  const isRail = variant === 'rail';
  const itemHeight = isRail ? 'min-h-11' : 'min-h-12';

  return (
    <nav aria-label={messages.shell.navigation} className={isRail ? '' : 'p-3'}>
      {/* The sixteen stay in the owner's own order inside each group, so the position of a
          menu is learnable. Since slice 6 every one of them is a link. */}
      {OFFICE_GROUPS.map((group) => (
        <div key={group.key} className="mb-2">
          <h2 className="pos-label flex h-6 items-center px-4">{group.label(messages)}</h2>
          <ul className="grid gap-0.5">
            {group.items.map((item) => {
              const current = isCurrentPath(pathname, item.href);
              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    aria-current={current ? 'page' : undefined}
                    className={`pos-rail-item focus-inset ${itemHeight}`}
                  >
                    {item.label(messages)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
