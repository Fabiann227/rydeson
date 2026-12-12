import Link from 'next/link';
import { EmptyState, Notice, ResultLine } from '@/components/data-views';
import { money, quantity } from '@/components/format';
import { FigureBand, OfficePage } from '@/components/page-layout';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { formatMessage } from '@/messages';
import { listPromos } from '../queries';
import { PromosTable } from './promos-table';

/**
 * Promo Instagram, the list (04-ui-plan.md 13.25): the figure band, then the table. Promos are
 * business-wide — one promo can apply to several branches — so there is no branch scope rail.
 *
 * Owner only. The honesty line of plan section 16 lives on the detail screen, beside the
 * caption it is about, and the demo marker is here because every promo in this list is
 * sample data (FR-33).
 */
export async function PromosScreen() {
  const { messages, locale } = await getRequestMessages();
  const text = messages.promos;
  const list = listPromos(getClock());
  const atCap = list.promos.length >= list.limits.maxPromos;

  return (
    <OfficePage
      heading={text.title}
      note={messages.branches.businessWide}
      action={
        atCap ? (
          <p className="text-ink-muted text-sm">{text.capReached}</p>
        ) : (
          <Link href="/promo/baru" className="btn btn-primary">
            {text.add}
          </Link>
        )
      }
    >
      <FigureBand
        figures={[
          { label: text.runningToday, value: quantity(list.figures.runningToday) },
          { label: text.claimsThisMonth, value: quantity(list.figures.claimsThisMonth) },
          {
            label: text.discountThisMonth,
            value: money(list.figures.discountThisMonthAmount),
          },
        ]}
      />

      <div className="mt-6">
        <ResultLine>{formatMessage(text.count, { n: quantity(list.promos.length) })}</ResultLine>
        {list.promos.length === 0 ? (
          <EmptyState
            message={text.listHeading}
            action={
              <Link href="/promo/baru" className="btn btn-primary">
                {text.add}
              </Link>
            }
          />
        ) : (
          <PromosTable promos={list.promos} messages={messages} locale={locale} />
        )}
      </div>

      <div className="mt-6 max-w-prose space-y-3">
        <Notice kind="sim">{messages.claimPromo.simulationNote}</Notice>
        <p className="text-ink-muted text-sm">{text.demoNote}</p>
      </div>
    </OfficePage>
  );
}
