import type { Metadata } from 'next';
import { time } from '@/components/format';
import { nextResetAt } from '@/domain/time';
import { RYDESON_SITE_URL } from '@/features/landing/screens';
import { LandingPage } from '@/features/landing/ui/landing-page';
import { getClock } from '@/lib/clock';
import { getConfig } from '@/lib/config';
import { getRequestMessages } from '@/lib/i18n';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return {
    title: { absolute: messages.landing.title },
    description: messages.landing.description,
  };
}

/**
 * The product page (04-ui-plan.md, 13.30): public, the same for every visitor, and the way
 * into the demo through `/masuk`. Until version 0.4.0 this path only redirected, to the
 * sign-in page or to the signed-in role's landing page; `/masuk` still does the second.
 */
export default async function HomePage() {
  const { locale, messages } = await getRequestMessages();
  const now = getClock().now();
  return (
    <LandingPage
      messages={messages}
      locale={locale}
      nowIso={now.toISOString()}
      resetTime={time(nextResetAt(now))}
      companySiteUrl={getConfig().companySiteUrl ?? RYDESON_SITE_URL}
    />
  );
}
