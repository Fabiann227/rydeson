import type { ReactNode } from 'react';
import { lastResetBoundary } from '@/domain/time';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { DemoStrip } from './demo-strip';
import { IndexRail } from './index-rail';
import { OfficeBar } from './office-bar';
import { ShellNotices } from './shell-notices';
import { CONTENT_ID, SkipLink } from './skip-link';

/**
 * The office room (04-ui-plan.md, 11.2): the cool ground, the demo strip, the app bar, and
 * from 1024 px the index of sixteen menus down the left on its own white card, scrolling
 * inside it. The rail precedes the content in the DOM, as it does visually, so the tab order
 * matches the reading order.
 */
export function OfficeShell({ actor, children }: { actor: Actor; children: ReactNode }) {
  const now = getClock().now();
  return (
    <div className="pos-office flex min-h-dvh flex-col">
      <SkipLink />
      <DemoStrip nowIso={now.toISOString()} />
      <OfficeBar displayName={actor.displayName} />
      <ShellNotices renderedResetAt={lastResetBoundary(now).toISOString()} />
      <div className="flex min-h-0 flex-1">
        <div className="pos-sheet sticky top-4 mt-1 mb-4 ml-4 hidden pos-rail-card w-60 shrink-0 overflow-y-auto px-3 py-3 lg:block print:hidden">
          <IndexRail variant="rail" />
        </div>
        <main id={CONTENT_ID} tabIndex={-1} className="min-w-0 flex-1">
          {children}
        </main>
      </div>
    </div>
  );
}
