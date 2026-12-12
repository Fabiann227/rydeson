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
 * Monitor Stok, sub-view "Bahan & kemasan" (FR-26). The location scope lives in `?cabang=`,
 * where `pusat` names the central store (ADR 0008).
 */
export default async function SupplyMonitorPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('stock.manage');
  const query = await searchParams;
  return (
    <SupplyScreen
      actor={actor}
      selected={null}
      scopeParam={singleParam(query.cabang)}
      page={Number(singleParam(query.page) ?? '1') || 1}
    />
  );
}
