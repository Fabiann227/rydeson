import Link from 'next/link';
import { BranchName, Notice, StatusText, TableScroll } from '@/components/data-views';
import { date as formatDate, money, quantity } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404 } from '@/lib/page-session';
import { formatMessage } from '@/messages';
import { promoPeriodText, promoRuleText } from '../caption';
import { getPromo } from '../queries';
import { CaptionCopy } from './caption-copy';
import { PromoForm } from './promo-form';

/**
 * One promo (04-ui-plan.md 13.25), in the order the plan sets: the terms as prose, the rule,
 * period, branches and limit as a definition list, then **the caption** with its copy action
 * and the honesty line above it, then the claim report.
 *
 * The form comes last rather than first: on this screen the owner is usually reading what the
 * promo gave away, not changing it — and once it has a claim it cannot be changed at all.
 */
export async function PromoDetailScreen({ promoId }: { promoId: string }) {
  const { messages, locale } = await getRequestMessages();
  const text = messages.promos;
  const detail = loadOr404(() => getPromo(promoId, getClock(), locale));
  const { promo } = detail;
  const claimTotals = detail.claimsByBranch.reduce(
    (sum, row) => ({
      claimCount: sum.claimCount + row.claimCount,
      discountGivenAmount: sum.discountGivenAmount + row.discountGivenAmount,
    }),
    { claimCount: 0, discountGivenAmount: 0 },
  );

  return (
    <OfficePage
      heading={promo.name}
      note={messages.branches.businessWide}
      action={
        <Link href="/promo" className="btn btn-outline">
          {text.backToList}
        </Link>
      }
    >
      <div className="space-y-8">
        <section aria-labelledby="promo-syarat-judul" className="max-w-prose space-y-2">
          <h2 id="promo-syarat-judul" className="pos-label">
            {text.termsHeading}
          </h2>
          <p className="break-words whitespace-pre-line">{promo.terms}</p>
        </section>

        <section aria-labelledby="promo-rincian-judul">
          <h2 id="promo-rincian-judul" className="pos-label pb-2">
            {text.detailsHeading}
          </h2>
          <dl className="border-line grid gap-x-6 gap-y-3 border-t pt-3 sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted text-sm">{text.columnRule}</dt>
              <dd>{promoRuleText(promo.rule, locale)}</dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{text.periodLabel}</dt>
              <dd className="pos-num">{promoPeriodText(promo.startsOn, promo.endsOn, locale)}</dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{text.branchesLabel}</dt>
              <dd>
                <ul>
                  {promo.branches.map((branch) => (
                    <li key={branch.id}>
                      <BranchName
                        name={branch.name}
                        code={branch.code}
                        isActive={branch.isActive}
                        messages={messages}
                      />
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{text.limitLabel}</dt>
              <dd className="pos-num">
                {formatMessage(text.claimsOf, {
                  used: quantity(promo.claimsUsed),
                  max: quantity(promo.maxClaims),
                })}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{text.columnStatus}</dt>
              <dd>
                <StatusText
                  word={messages.promoStatuses[promo.status]}
                  tone={promo.status === 'running' ? 'success' : 'muted'}
                />
                {promo.limitReachedOn === null ? null : (
                  <span className="text-ink-muted block text-sm">
                    {formatMessage(text.limitReachedOn, {
                      n: quantity(promo.maxClaims),
                      date: formatDate(promo.limitReachedOn, locale),
                    })}
                  </span>
                )}
              </dd>
            </div>
            <div>
              <dt className="text-ink-muted text-sm">{text.columnDiscountGiven}</dt>
              <dd className="pos-num">{money(promo.discountGivenAmount)}</dd>
            </div>
          </dl>
        </section>

        {detail.overlaps.length === 0 ? null : (
          <div className="max-w-prose space-y-2">
            {detail.overlaps.map((overlap) => (
              <Notice key={`${overlap.promoId}-${overlap.branchName}`} kind="warning">
                {formatMessage(text.overlapWarning, {
                  promo: overlap.promoName,
                  branch: overlap.branchName,
                })}
              </Notice>
            ))}
          </div>
        )}

        <section aria-labelledby="promo-caption-judul" className="space-y-3">
          <h2 id="promo-caption-judul" className="pos-label">
            {text.captionHeading}
          </h2>
          <div className="max-w-prose">
            <Notice kind="sim">{text.captionNote}</Notice>
          </div>
          <CaptionCopy caption={detail.caption} />
        </section>

        <section aria-labelledby="promo-klaim-judul">
          <h2 id="promo-klaim-judul" className="pos-label pb-2">
            {text.claimReportHeading}
          </h2>
          {claimTotals.claimCount === 0 ? (
            <p className="border-line border-t py-4">{text.noClaims}</p>
          ) : (
            <TableScroll label={text.claimReportHeading}>
              <table className="data-table">
                <caption className="sr-only">{text.claimReportHeading}</caption>
                <thead>
                  <tr>
                    <th scope="col">{text.columnBranch}</th>
                    <th scope="col" className="is-number">
                      {text.columnClaims}
                    </th>
                    <th scope="col" className="is-number">
                      {text.columnDiscountGiven}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {detail.claimsByBranch.map((row) => (
                    <tr key={row.branchId} className={row.isActive ? '' : 'text-ink-muted'}>
                      <th scope="row">
                        <BranchName
                          name={row.branchName}
                          code={row.branchCode}
                          isActive={row.isActive}
                          messages={messages}
                        />
                      </th>
                      <td className="is-number pos-num">{quantity(row.claimCount)}</td>
                      <td className="is-number pos-num">{money(row.discountGivenAmount)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row">{text.claimTotal}</th>
                    <td className="is-number pos-num">{quantity(claimTotals.claimCount)}</td>
                    <td className="is-number pos-num">{money(claimTotals.discountGivenAmount)}</td>
                  </tr>
                </tfoot>
              </table>
            </TableScroll>
          )}
        </section>

        <section className="border-line border-t pt-6">
          <PromoForm promo={promo} branches={detail.branches} today={detail.businessDate} />
        </section>
      </div>
    </OfficePage>
  );
}
