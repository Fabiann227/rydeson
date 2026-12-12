import type { Metadata } from 'next';
import { OfficePage } from '@/components/page-layout';
import { getDashboard } from '@/features/reports/queries';
import { DashboardView } from '@/features/reports/ui/dashboard-view';
import { getClock } from '@/lib/clock';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { ALL_BRANCHES } from '@/lib/scope';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.dashboard.title };
}

/**
 * Read on every load (PRD F-7): there is no refresh control, only the time it was read.
 * The dashboard always covers every branch, per-branch rows included, so it has no scope
 * rail (04-ui-plan.md, 11.2 item 5).
 */
export default async function DashboardPage() {
  await requirePageSession('dashboard.view');
  const { messages, locale } = await getRequestMessages();
  const clock = getClock();
  return (
    <OfficePage heading={messages.dashboard.title} surface="bare">
      <DashboardView
        dashboard={getDashboard(ALL_BRANCHES, clock)}
        renderedAt={clock.now()}
        messages={messages}
        locale={locale}
      />
    </OfficePage>
  );
}
