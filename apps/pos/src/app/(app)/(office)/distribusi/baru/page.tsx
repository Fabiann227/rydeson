import type { Metadata } from 'next';
import Link from 'next/link';
import { OfficePage } from '@/components/page-layout';
import { getDistributionSheet } from '@/features/supply/queries';
import { DistributionForm } from '@/features/supply/ui/distribution-form';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.distribution.title };
}

/**
 * Distribusi Baru (FR-46, 04-ui-plan.md 13.17). Business-wide rather than branch-scoped: the
 * destination branch is a field in the form, not the scope of the screen (plan 11.2 item 5).
 */
export default async function NewDistributionPage() {
  await requirePageSession('stock.manage');
  const { messages } = await getRequestMessages();
  const sheet = getDistributionSheet();

  return (
    <OfficePage
      heading={messages.distribution.title}
      note={messages.branches.businessWide}
      action={
        <Link href="/monitor-stok/bahan" className="pos-link inline-flex min-h-11 items-center">
          {messages.distribution.backToList}
        </Link>
      }
    >
      <div className="max-w-3xl">
        <DistributionForm sheet={sheet} />
      </div>
    </OfficePage>
  );
}
