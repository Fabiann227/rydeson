import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { CounterShell } from '@/components/counter-shell';
import { readPageActor, signInPathFor } from '@/lib/page-session';

/** Kasir and the staff screens, in the counter shell — for the owner at Kasir as well. */
export default async function CounterLayout({ children }: { children: ReactNode }) {
  const result = await readPageActor();
  if (result.actor === null) {
    redirect(signInPathFor(result.reason));
  }
  return <CounterShell actor={result.actor}>{children}</CounterShell>;
}
