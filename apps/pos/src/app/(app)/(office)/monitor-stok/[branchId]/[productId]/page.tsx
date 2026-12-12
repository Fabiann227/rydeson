import type { Metadata } from 'next';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { StockScreen } from '@/features/stock/ui/stock-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.stock.title };
}

/** One tracked product's stock card at one branch: the figure, the entry form and the ledger. */
export default async function StockCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ branchId: string; productId: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('stock.manage');
  const { branchId, productId } = await params;
  const query = await searchParams;
  return (
    <StockScreen
      actor={actor}
      selected={{ branchId, productId }}
      scopeParam={branchId}
      page={Number(singleParam(query.page) ?? '1') || 1}
    />
  );
}
