import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isUuid } from '@/domain/ids';
import { getDistribution } from '@/features/supply/queries';
import { resolveSupplyScope } from '@/features/supply/schema';
import { DistributionDetail } from '@/features/supply/ui/distribution-detail';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404, requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.distribution.detailTitle };
}

/** One stored distribution, read-only (FR-46). Outside the scope answers 404 (FR-41). */
export default async function DistributionPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requirePageSession('stock.manage');
  const { messages } = await getRequestMessages();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const distribution = loadOr404(() => getDistribution(resolveSupplyScope(actor, undefined), id));
  return <DistributionDetail distribution={distribution} messages={messages} />;
}
