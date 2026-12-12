import type { Metadata } from 'next';
import { getDailyCountSheet } from '@/features/stock/queries';
import { DailyCountScreen } from '@/features/stock/ui/daily-count-screen';
import { getBranchSupplyStock } from '@/features/supply/queries';
import { resolveSupplyScope } from '@/features/supply/schema';
import { BranchSupplySection } from '@/features/supply/ui/supply-screen';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { resolveWriteBranch } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.dailyCount.title };
}

/**
 * Stok Harian (FR-47, 04-ui-plan.md 13.4): the branch of the session counts its tracked
 * products. Staff only — the owner settles counts and never submits one (architecture 8.5).
 *
 * Two features are read here: `stock` for the count sheet and `supply` for the branch's
 * ingredient balances, which F-14 says the branch may see. Neither carries a cost.
 */
export default async function DailyStockPage() {
  const actor = await requirePageSession('stock.count');
  const { messages, locale } = await getRequestMessages();
  const branchId = resolveWriteBranch(actor, null);
  const sheet = getDailyCountSheet(branchId, getClock());
  const supplyRows = getBranchSupplyStock(
    resolveSupplyScope(actor, undefined),
    messages.supplyStock.central,
  );

  return (
    <DailyCountScreen
      sheet={sheet}
      supplySection={<BranchSupplySection rows={supplyRows} />}
      messages={messages}
      locale={locale}
    />
  );
}
