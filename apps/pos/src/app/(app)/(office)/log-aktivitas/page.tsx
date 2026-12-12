import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { ActivityLogScreen } from '@/features/activity/ui/activity-log-screen';
import { listSelectable } from '@/features/branches/queries';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.activityLog.title };
}

/**
 * Log Aktivitas (FR-61; 04-ui-plan.md 13.27). Owner only: `activity.read` is held by no
 * staff account, so a staff session lands on the not-permitted page (architecture 8.5).
 *
 * The branch list is read here rather than inside `features/activity`, so the feature does
 * not import another feature (architecture section 4, module rule 1).
 */
export default async function ActivityLogPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const actor = await requirePageSession('activity.read');
  return (
    <ActivityLogScreen actor={actor} branches={listSelectable(actor)} query={await searchParams} />
  );
}
