import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getSupplyItem } from '@/features/catalog/queries';
import { SupplyItemScreen } from '@/features/catalog/ui/supply-items-screen';
import { getSupplyMonitor } from '@/features/supply/queries';
import { singleParam, type RawSearchParams } from '@/components/search-params';
import { isUuid } from '@/domain/ids';
import { ALL_BRANCHES } from '@/lib/scope';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404, requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.supplyItems.editHeading };
}

/** FR-45: one item, its balances at every location, and a link to its ledger (plan 13.14). */
export default async function SupplyItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageSession('catalog.manage');
  const { messages } = await getRequestMessages();
  const { id } = await params;
  const query = await searchParams;
  if (!isUuid(id)) {
    notFound();
  }
  const item = loadOr404(() => getSupplyItem(id));
  const monitor = getSupplyMonitor(
    { includeCentral: true, branches: ALL_BRANCHES },
    messages.supplyStock.central,
  );
  const balances = monitor.rows
    .filter((row) => row.supplyItemId === id)
    .map((row) => ({
      key: row.stockLocation,
      name: row.locationName,
      quantityOnHand: row.quantityOnHand,
    }));
  return (
    <SupplyItemScreen
      item={item}
      balances={balances}
      justSaved={singleParam(query.disimpan) === '1'}
      messages={messages}
    />
  );
}
