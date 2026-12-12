import type { Metadata } from 'next';
import { listSupplyItemsWithLimits } from '@/features/catalog/queries';
import { SupplyItemsScreen } from '@/features/catalog/ui/supply-items-screen';
import { getSupplyMonitor } from '@/features/supply/queries';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.supplyItems.title };
}

/**
 * Bahan & kemasan (FR-45, 04-ui-plan.md 13.14). The items belong to `features/catalog`; the
 * central balance beside each one belongs to `features/supply`, so the page reads both and
 * the screen is given the balances as plain numbers (ADR 0008, module map §7).
 */
export default async function SupplyItemsPage() {
  await requirePageSession('catalog.manage');
  const { messages } = await getRequestMessages();
  const list = listSupplyItemsWithLimits();
  const central = getSupplyMonitor(
    { includeCentral: true, branches: 'none' },
    messages.supplyStock.central,
  );
  const centralQuantities = Object.fromEntries(
    central.rows.map((row) => [row.supplyItemId, row.quantityOnHand]),
  );

  return (
    <SupplyItemsScreen list={list} centralQuantities={centralQuantities} messages={messages} />
  );
}
