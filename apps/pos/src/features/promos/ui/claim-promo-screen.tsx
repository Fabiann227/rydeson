import Link from 'next/link';
import { quantity } from '@/components/format';
import { Notice } from '@/components/data-views';
import { CounterHeading } from '@/components/page-layout';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404 } from '@/lib/page-session';
import type { BranchScope } from '@/lib/scope';
import { formatMessage } from '@/messages';
import { getClaimPromoSheet } from '../queries';
import { PromoRowBody } from './promo-row';

/**
 * Klaim Promo (04-ui-plan.md 13.7): the terms of the promos running today at this branch, so
 * a customer gets what the Instagram post promised.
 *
 * It reads; it does not write. A claim is recorded when the sale is completed at Kasir
 * (FR-56), which is what the sentence under the list says and what "Pakai di Kasir" does —
 * it opens Kasir with that promo already chosen in the reduction slot.
 *
 * A promo at its limit stays in the list, in `ink-muted`, with no link: the staff member
 * still needs to be able to read why it cannot be used.
 */
export async function ClaimPromoScreen({
  branchId,
  scope,
}: {
  branchId: string;
  scope: BranchScope;
}) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.claimPromo;
  const sheet = loadOr404(() => getClaimPromoSheet(branchId, scope, getClock()));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <CounterHeading screen={messages.nav.claimPromo} branchName={sheet.branch.name} />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
        <div className="bg-surface border-line max-w-3xl border rounded-card overflow-hidden">
          {sheet.promos.length === 0 ? (
            <div className="space-y-3 p-4">
              <p>{text.empty}</p>
              <Link href="/kasir" className="btn btn-outline btn-lg">
                {text.emptyLink}
              </Link>
            </div>
          ) : (
            <ul aria-label={text.listLabel}>
              {sheet.promos.map((promo) => {
                const atLimit = promo.claimsLeft === 0;
                return (
                  <li
                    key={promo.id}
                    className="border-line flex flex-wrap items-start justify-between gap-4 border-b p-4 last:border-b-0"
                  >
                    <PromoRowBody
                      promo={promo}
                      messages={messages}
                      locale={locale}
                      atLimit={atLimit}
                      extra={formatMessage(text.claimsHere, {
                        n: quantity(promo.claimsAtThisBranch),
                      })}
                    />
                    {atLimit ? null : (
                      <Link
                        href={`/kasir?promo=${promo.id}`}
                        className="btn btn-outline btn-lg shrink-0"
                      >
                        {text.useInCheckout}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="mt-4 max-w-3xl space-y-3">
          <p className="text-ink-muted text-sm">{text.note}</p>
          <Notice kind="sim">{text.simulationNote}</Notice>
        </div>
      </div>
    </div>
  );
}
