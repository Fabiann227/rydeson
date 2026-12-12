import type { Metadata } from 'next';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { StockScreen } from '@/features/stock/ui/stock-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.stock.title };
}

/** Every balance in scope, lowest first (FR-26). The branch scope lives in `?cabang=`. */
export default async function StockMonitorPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('stock.manage');
  const query = await searchParams;
  return (
    <StockScreen
      actor={actor}
      selected={null}
      scopeParam={singleParam(query.cabang)}
      page={Number(singleParam(query.page) ?? '1') || 1}
    />
  );
}
