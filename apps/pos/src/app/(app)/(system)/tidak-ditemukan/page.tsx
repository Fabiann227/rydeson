import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { NotFoundContent } from '@/components/system-pages';
import { getRequestMessages } from '@/lib/i18n';
import { getPageActor } from '@/lib/page-session';
import { SIGN_IN_PATH } from '@/lib/route-policy';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.pages.notFoundTitle };
}

/**
 * The addressable "not found" page of 04-ui-plan.md 13.29. A record that cannot be reached
 * normally renders the group's `not-found` boundary; this route exists so the page can also
 * be linked to and seen on its own.
 */
export default async function NotFoundPage() {
  const actor = await getPageActor();
  if (!actor) {
    redirect(SIGN_IN_PATH);
  }
  const { messages } = await getRequestMessages();
  return <NotFoundContent role={actor.role} messages={messages} />;
}
