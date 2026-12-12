import { NotFoundContent } from '@/components/system-pages';
import { getRequestMessages } from '@/lib/i18n';
import { getPageActor } from '@/lib/page-session';

/** A record that does not exist, or that belongs to another branch (FR-41), inside the shell. */
export default async function NotFoundInShell() {
  const { messages } = await getRequestMessages();
  const actor = await getPageActor();
  return <NotFoundContent role={actor?.role ?? null} messages={messages} />;
}
