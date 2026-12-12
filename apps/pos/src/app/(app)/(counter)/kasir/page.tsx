import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CounterHeading } from '@/components/page-layout';
import { DomainError } from '@/domain/errors';
import { isUuid } from '@/domain/ids';
import { listSelectable } from '@/features/branches/queries';
import { getCatalog } from '@/features/checkout/queries';
import type { CatalogResponse } from '@/features/checkout/schema';
import { BranchChooser } from '@/features/checkout/ui/branch-chooser';
import { Checkout } from '@/features/checkout/ui/checkout';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.checkout.title };
}

/** An unknown or inactive branch is the not-found page, not a 500 (flow 1 8a). */
function loadCatalog(branchId: string): CatalogResponse {
  try {
    return getCatalog(branchId, getClock());
  } catch (error) {
    if (error instanceof DomainError) {
      notFound();
    }
    throw error;
  }
}

/**
 * The sale screen: one catalogue read, then everything happens in the browser (FR-5).
 *
 * Staff always sell at their own branch. The owner must name one — `/kasir` without
 * `?cabang=` shows the branch chooser of 04-ui-plan.md 13.2.7 rather than guessing, because
 * which branch a sale lands in is not something to guess.
 */
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ cabang?: string | string[]; promo?: string | string[] }>;
}) {
  const actor = await requirePageSession('checkout.use');
  const { messages } = await getRequestMessages();
  const { cabang, promo } = await searchParams;
  const requested = typeof cabang === 'string' && isUuid(cabang) ? cabang : null;
  // Plan 13.7: Klaim Promo links here with the promo it wants in the reduction slot.
  const askedPromoId = typeof promo === 'string' && isUuid(promo) ? promo : null;

  if (actor.role === 'staff') {
    if (actor.branchId === null) {
      notFound();
    }
    return (
      <Checkout
        initialCatalog={loadCatalog(actor.branchId)}
        role="staff"
        branchId={actor.branchId}
        initialPromoId={askedPromoId}
      />
    );
  }

  if (requested === null) {
    return (
      <div className="kasir-page">
        <CounterHeading screen={messages.checkout.chooseBranchTitle} branchName={null} />
        <BranchChooser branches={listSelectable(actor)} messages={messages} />
      </div>
    );
  }
  return (
    <Checkout
      initialCatalog={loadCatalog(requested)}
      role="owner"
      branchId={requested}
      initialPromoId={askedPromoId}
    />
  );
}
