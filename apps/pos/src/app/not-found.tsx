import { CounterShell } from '@/components/counter-shell';
import { OfficeShell } from '@/components/office-shell';
import { NotFoundContent } from '@/components/system-pages';
import { getRequestMessages } from '@/lib/i18n';
import { getPageActor } from '@/lib/page-session';

/**
 * An address that matches no route. A signed-in visitor keeps the shell of their role;
 * without a session the proxy has already sent the visitor to the sign-in page, so the bare
 * page is only a fallback.
 */
export default async function NotFound() {
  const { messages } = await getRequestMessages();
  const actor = await getPageActor();
  if (actor?.role === 'owner') {
    return (
      <OfficeShell actor={actor}>
        <NotFoundContent role="owner" messages={messages} />
      </OfficeShell>
    );
  }
  if (actor) {
    return (
      <CounterShell actor={actor}>
        <NotFoundContent role={actor.role} messages={messages} />
      </CounterShell>
    );
  }
  return (
    <main className="bg-ground min-h-dvh">
      <NotFoundContent role={null} messages={messages} />
    </main>
  );
}
