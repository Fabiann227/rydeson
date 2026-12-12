import type { Metadata } from 'next';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { SupplyScreen } from '@/features/supply/ui/supply-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.stock.title };
}

/**
 * One supply item's stock card (FR-24, FR-26). The route is the architecture's
 * `/monitor-stok/pusat/[supplyItemId]`; `?lokasi=` names a branch when the card is a
 * branch's rather than the central store's, because a location is not a branch id.
 */
export default async function SupplyCardPage({
  params,
  searchParams,
}: {
  params: Promise<{ supplyItemId: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('stock.manage');
  const { supplyItemId } = await params;
  const query = await searchParams;
  const location = singleParam(query.lokasi);
  return (
    <SupplyScreen
      actor={actor}
      selected={{ supplyItemId, locationParam: location }}
      scopeParam={location}
      page={Number(singleParam(query.page) ?? '1') || 1}
    />
  );
}
