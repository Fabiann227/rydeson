import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { listSelectable } from '@/features/branches/queries';
import { MessageLogScreen } from '@/features/outbox/ui/message-log-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: `${messages.messageLog.title} — ${messages.settings.title}` };
}

/**
 * Pengaturan › Pesan (simulasi) (FR-64; 04-ui-plan.md 13.28). Owner only: `outbox.read` is
 * held by no staff account (architecture 8.5).
 */
export default async function MessageLogPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('outbox.read');
  return (
    <MessageLogScreen actor={actor} branches={listSelectable(actor)} query={await searchParams} />
  );
}
