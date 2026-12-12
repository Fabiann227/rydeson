import type { Metadata } from 'next';
import { SupplyItemScreen } from '@/features/catalog/ui/supply-items-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.supplyItems.addHeading };
}

/** FR-45: a new ingredient or packaging item. It reads no data of its own. */
export default async function NewSupplyItemPage() {
  await requirePageSession('catalog.manage');
  const { messages } = await getRequestMessages();
  return <SupplyItemScreen item={null} balances={[]} messages={messages} />;
}
