import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { DepositQueueScreen } from '@/features/cash/ui/deposit-queue-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.deposits.queueTitle };
}

/** Setoran Kas (FR-51; 04-ui-plan.md 13.19): the owner's confirmation queue. */
export default async function DepositsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('cash.decideDeposit');
  return <DepositQueueScreen actor={actor} query={await searchParams} />;
}
