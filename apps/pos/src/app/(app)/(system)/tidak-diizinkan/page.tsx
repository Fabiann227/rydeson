import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { SwitchRoleButton } from '@/components/switch-role-button';
import { landingPathFor } from '@/features/auth/demo-accounts';
import { getRequestMessages } from '@/lib/i18n';
import { getPageActor } from '@/lib/page-session';
import { SIGN_IN_PATH } from '@/lib/route-policy';
import { formatMessage } from '@/messages';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.pages.notPermittedTitle };
}

/**
 * Shown when the proxy refuses an owner page for a staff session (as a rewrite, so the
 * address bar keeps the refused URL), and where a page render is sent when the caller's
 * `reads` limit is exhausted. **It contains no owner data** and does not count against that
 * limit itself (NFR-12, NFR-13).
 */
export default async function NotPermittedPage({
  searchParams,
}: {
  searchParams: Promise<{ alasan?: string | string[]; tunggu?: string | string[] }>;
}) {
  const actor = await getPageActor();
  if (!actor) {
    redirect(SIGN_IN_PATH);
  }
  const { messages } = await getRequestMessages();
  const text = messages.pages;
  const { alasan, tunggu } = await searchParams;
  const waitSeconds = Number(tunggu);
  const isRateLimited = alasan === 'terlalu-banyak';
  const home = landingPathFor(actor.role);
  // The owner is refused one screen, not the other way round: the daily count belongs to the
  // branch (architecture 8.5), so the owner must not be told to sign in as the owner.
  const isOwner = actor.role === 'owner';

  return (
    <div className="pos-sheet m-4 max-w-xl p-5 md:m-6 md:p-6">
      <h1 className="pos-heading">
        {isRateLimited
          ? text.tooManyRequestsTitle
          : isOwner
            ? text.notPermittedStaffTitle
            : text.notPermittedTitle}
      </h1>
      <p className="mt-2">
        {isRateLimited
          ? formatMessage(text.tooManyRequestsBody, {
              seconds: Number.isInteger(waitSeconds) && waitSeconds > 0 ? waitSeconds : 60,
            })
          : isOwner
            ? text.notPermittedStaffBody
            : actor.branchName
              ? formatMessage(text.notPermittedBody, { branch: actor.branchName })
              : text.notPermittedBodyPlain}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href={home} className="btn btn-primary btn-lg">
          {actor.role === 'owner' ? text.backToDashboard : text.backToCheckout}
        </Link>
        {isRateLimited ? null : <SwitchRoleButton />}
      </div>
    </div>
  );
}
