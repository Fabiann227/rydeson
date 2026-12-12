import type { ReactNode } from 'react';
import { lastResetBoundary } from '@/domain/time';
import type { Actor } from '@/lib/actor';
import { getClock } from '@/lib/clock';
import { DemoStrip } from './demo-strip';
import { ShellNotices } from './shell-notices';
import { ShopBand } from './shop-band';
import { CONTENT_ID, SkipLink } from './skip-link';
import { TabBar } from './tab-bar';

/**
 * The counter room (04-ui-plan.md, 11.1): warm ground, the demo strip, the shop's roast-brown
 * band, and below 768 px the staff tab bar — except on Kasir, where the navy block owns the
 * foot of the screen. The owner who opens Kasir enters this shell too: the shell follows the
 * task, not the role.
 *
 * It reads no resettable data (architecture 11): the reset instant it passes down is the hour
 * boundary, computed from the clock.
 */
export function CounterShell({ actor, children }: { actor: Actor; children: ReactNode }) {
  const now = getClock().now();
  return (
    <div className="pos-counter flex min-h-dvh flex-col">
      <SkipLink />
      <DemoStrip nowIso={now.toISOString()} />
      <ShopBand
        role={actor.role}
        displayName={actor.displayName}
        branchName={actor.branchName}
        branchCode={actor.branchCode}
      />
      <ShellNotices renderedResetAt={lastResetBoundary(now).toISOString()} />
      <main id={CONTENT_ID} tabIndex={-1} className="flex min-h-0 flex-1 flex-col">
        {children}
      </main>
      <TabBar />
    </div>
  );
}
