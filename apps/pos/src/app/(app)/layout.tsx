import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { readPageActor, signInPathFor } from '@/lib/page-session';

/**
 * The signed-in area. It settles only one thing — that there is a session — and leaves the
 * chrome to the route group below it: the counter shell for the screens used at a counter,
 * the office shell for the owner's back office (04-ui-plan.md, section 11). The shell
 * follows the task, not the role.
 */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const result = await readPageActor();
  if (result.actor === null) {
    redirect(signInPathFor(result.reason));
  }
  return children;
}
