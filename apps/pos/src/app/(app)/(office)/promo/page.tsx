import type { Metadata } from 'next';
import { PromosScreen } from '@/features/promos/ui/promos-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.promos.title };
}

/**
 * Promo Instagram (FR-55 to FR-57; 04-ui-plan.md 13.25). Owner only: creating and
 * deactivating a promo are the owner's alone (architecture 8.5). Promos are business-wide, so
 * there is no branch scope in the URL.
 */
export default async function PromosPage() {
  await requirePageSession('promos.manage');
  return <PromosScreen />;
}
