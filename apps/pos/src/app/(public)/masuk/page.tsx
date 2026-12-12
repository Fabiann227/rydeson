import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import mark from '@/components/brand/rydeson-mark.png';
import { DemoStrip } from '@/components/demo-strip';
import { time } from '@/components/format';
import { LocaleSwitch } from '@/components/locale-switch';
import { nextResetAt } from '@/domain/time';
import { landingPathFor } from '@/features/auth/demo-accounts';
import { listDemoAccounts } from '@/features/auth/queries';
import { SignInForm } from '@/features/auth/ui/sign-in-form';
import { getClock } from '@/lib/clock';
import { getConfig } from '@/lib/config';
import { getRequestMessages } from '@/lib/i18n';
import { getPageActor } from '@/lib/page-session';
import { formatMessage, type Messages } from '@/messages';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.signIn.title };
}

function arrivalNoticeFor(reason: string | undefined, messages: Messages): string | null {
  if (reason === 'sesi-berakhir') {
    return messages.signIn.sessionEnded;
  }
  if (reason === 'sesi-tidak-valid') {
    return messages.signIn.sessionInvalid;
  }
  return reason === 'keluar' ? messages.signIn.signedOut : null;
}

/**
 * 04-ui-plan.md, 13.1: an entry page on the counter room's warm ground, with no band
 * (there is no branch yet) and deliberately **no photograph** — `/masuk` was revision 1's
 * tightest LCP figure and a hero image would be the generic answer to "too plain".
 */
export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ alasan?: string | string[] }>;
}) {
  const actor = await getPageActor();
  if (actor) {
    redirect(landingPathFor(actor.role));
  }
  const { messages } = await getRequestMessages();
  const { alasan } = await searchParams;
  const companySiteUrl = getConfig().companySiteUrl;
  const now = getClock().now();
  const resetTime = time(nextResetAt(now));

  return (
    <div className="bg-ground flex min-h-dvh flex-col">
      <DemoStrip nowIso={now.toISOString()} />
      <main className="mx-auto w-full max-w-2xl p-4 md:p-8 lg:max-w-6xl lg:pt-12">
        <SignInForm
          accounts={listDemoAccounts()}
          arrivalNotice={arrivalNoticeFor(
            typeof alasan === 'string' ? alasan : undefined,
            messages,
          )}
          discardOrder={alasan === 'sesi-tidak-valid'}
          intro={
            <>
              <div className="flex items-center justify-between gap-4">
                {/* A plain <img>: next/image adds an inline style, which the CSP forbids. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mark.src}
                  width={mark.width}
                  height={mark.height}
                  alt={messages.app.markAlt}
                  className="h-8 w-auto"
                />
                <LocaleSwitch />
              </div>
              <h1 className="mt-6 text-3xl font-bold">{messages.app.name}</h1>
              <p className="text-ink-muted text-sm">{messages.app.byline}</p>
              <p className="mt-4 max-w-prose">{messages.signIn.intro}</p>
            </>
          }
          demoNotice={
            <p className="notice notice-sim">
              {messages.signIn.demoNotice}{' '}
              {formatMessage(messages.demo.nextResetSentence, { time: resetTime })}
            </p>
          }
          footer={
            <p className="text-ink-muted text-sm">
              {companySiteUrl ? (
                <a href={companySiteUrl} rel="noopener noreferrer" className="pos-link">
                  {messages.signIn.companyLink}
                </a>
              ) : (
                messages.signIn.companyCredit
              )}
            </p>
          }
        />
      </main>
    </div>
  );
}
