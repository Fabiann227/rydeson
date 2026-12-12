import type { Metadata } from 'next';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { PettyCashScreen } from '@/features/cash/ui/petty-cash-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.pettyCash.title };
}

/**
 * Petty Cash (FR-49; 04-ui-plan.md 13.18). Owner only: it names every branch, and a top-up is
 * the owner's action. Staff read their own branch's balance on `/pengeluaran`, where it is the
 * figure a petty-cash expense is judged against (architecture 7.3, 8.5).
 */
export default async function PettyCashPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('cash.managePettyCash');
  const query = await searchParams;
  return (
    <PettyCashScreen
      actor={actor}
      scopeParam={singleParam(query.cabang)}
      page={Number(singleParam(query.page) ?? '1') || 1}
    />
  );
}
