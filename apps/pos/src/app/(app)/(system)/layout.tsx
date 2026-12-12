import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { CounterShell } from '@/components/counter-shell';
import { OfficeShell } from '@/components/office-shell';
import { getPageActor } from '@/lib/page-session';
import { SIGN_IN_PATH } from '@/lib/route-policy';

/**
 * The system pages keep the demo strip and the shell of the session's role (04-ui-plan.md,
 * 13.29): a staff session stays in the counter room, the owner in the office.
 */
export default async function SystemLayout({ children }: { children: ReactNode }) {
  const actor = await getPageActor();
  if (!actor) {
    redirect(SIGN_IN_PATH);
  }
  return actor.role === 'owner' ? (
    <OfficeShell actor={actor}>{children}</OfficeShell>
  ) : (
    <CounterShell actor={actor}>{children}</CounterShell>
  );
}
