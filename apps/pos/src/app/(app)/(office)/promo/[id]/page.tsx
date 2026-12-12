import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isUuid } from '@/domain/ids';
import { PromoDetailScreen } from '@/features/promos/ui/promo-detail-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.promos.detailHeading };
}

/**
 * One promo with its caption and its claim report (FR-55 to FR-57; 04-ui-plan.md 13.25).
 * Owner only. An id that is not a UUID cannot name a record, so it is the not-found page
 * rather than a query.
 */
export default async function PromoDetailPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageSession('promos.manage');
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  return <PromoDetailScreen promoId={id} />;
}
