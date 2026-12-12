import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CounterHeading } from '@/components/page-layout';
import { isUuid } from '@/domain/ids';
import { listSelectable } from '@/features/branches/queries';
import { BranchChooser } from '@/features/checkout/ui/branch-chooser';
import { ClaimPromoScreen } from '@/features/promos/ui/claim-promo-screen';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveReadScope } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.claimPromo.title };
}

/**
 * Klaim Promo (FR-56, FR-57; 04-ui-plan.md 13.7): the terms of the promos running today at
 * one branch.
 *
 * Staff read their own branch; architecture 8.5 gives the owner the same reading for every
 * branch, so the owner names one in `?cabang=` and otherwise meets the branch chooser — the
 * same shape as `/kasir`, because which branch a promo runs at is not something to guess.
 */
export default async function ClaimPromoPage({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string | string[] }>;
}) {
  const actor = await requirePageSession('promos.readTerms');
  const { messages } = await getRequestMessages();
  const { cabang } = await searchParams;
  const requested = typeof cabang === 'string' && isUuid(cabang) ? cabang : null;

  if (actor.role === 'staff') {
    if (actor.branchId === null) {
      notFound();
    }
    return <ClaimPromoScreen branchId={actor.branchId} scope={resolveReadScope(actor, null)} />;
  }
  if (requested === null) {
    return (
      <div className="flex min-h-0 flex-1 flex-col">
        <CounterHeading screen={messages.checkout.chooseBranchTitle} branchName={null} />
        <BranchChooser
          branches={listSelectable(actor)}
          messages={messages}
          basePath="/klaim-promo"
        />
      </div>
    );
  }
  return <ClaimPromoScreen branchId={requested} scope={resolveReadScope(actor, null)} />;
}
