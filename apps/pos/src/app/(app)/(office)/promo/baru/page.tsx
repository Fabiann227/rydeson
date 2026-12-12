import type { Metadata } from 'next';
import Link from 'next/link';
import { OfficePage } from '@/components/page-layout';
import { listPromos } from '@/features/promos/queries';
import { PromoForm } from '@/features/promos/ui/promo-form';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.promos.addHeading };
}

/**
 * The new-promo form (FR-55; 04-ui-plan.md 13.25). Owner only. It reads the same query as the
 * list, because the form needs the branches it may offer and the period defaults to today in
 * WIB — the business date the server would use, not the device's date.
 */
export default async function NewPromoPage() {
  await requirePageSession('promos.manage');
  const { messages } = await getRequestMessages();
  const list = listPromos(getClock());

  return (
    <OfficePage
      heading={messages.promos.addHeading}
      note={messages.branches.businessWide}
      action={
        <Link href="/promo" className="btn btn-outline">
          {messages.promos.backToList}
        </Link>
      }
    >
      <PromoForm promo={null} branches={list.branches} today={list.businessDate} />
    </OfficePage>
  );
}
