import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { OfficeShell } from '@/components/office-shell';
import { readPageActor, signInPathFor } from '@/lib/page-session';

/** The owner's back office: the white shell with the index of sixteen menus. */
export default async function OfficeLayout({ children }: { children: ReactNode }) {
  const result = await readPageActor();
  if (result.actor === null) {
    redirect(signInPathFor(result.reason));
  }
  return <OfficeShell actor={result.actor}>{children}</OfficeShell>;
}
