import { DemoStrip } from '@/components/demo-strip';
import { CONTENT_ID, SkipLink } from '@/components/skip-link';
import type { Locale } from '@/domain/format';
import type { Messages } from '@/messages';
import { LandingDemoData } from './landing-demo-data';
import { LandingFeatures } from './landing-features';
import { LandingHeader } from './landing-header';
import { LandingHero } from './landing-hero';
import { LandingJourney } from './landing-journey';
import { LandingRoles } from './landing-roles';

/**
 * The product page at `/` (04-ui-plan.md, 13.30). Its structure follows Rydesea's landing
 * page: what the product is, the product shown and handled, how to try it, what it does, who
 * does what, what is simulated, and the way in. Its look is Takar POS's own Etalase.
 *
 * Reads no session and no data: it is the same page for every visitor.
 */
export function LandingPage({
  messages,
  locale,
  nowIso,
  resetTime,
  companySiteUrl,
}: {
  messages: Messages;
  locale: Locale;
  nowIso: string;
  resetTime: string;
  companySiteUrl: string;
}) {
  return (
    <div className="bg-ground flex min-h-dvh flex-col">
      <SkipLink />
      <DemoStrip nowIso={nowIso} />
      <LandingHeader messages={messages} />
      <main id={CONTENT_ID} tabIndex={-1} className="flex-1 pb-20">
        <LandingHero messages={messages} />
        <LandingJourney messages={messages} locale={locale} />
        <LandingFeatures messages={messages} />
        <LandingRoles messages={messages} />
        <LandingDemoData messages={messages} resetTime={resetTime} />
      </main>
      <footer className="text-ink-muted mx-auto w-full max-w-6xl px-4 pb-10 text-sm md:px-8">
        <p className="text-ink font-bold">
          {messages.app.name}{' '}
          <a href={companySiteUrl} rel="noopener noreferrer" className="pos-link">
            {messages.signIn.companyLink}
          </a>
        </p>
        <p className="mt-2 max-w-2xl">{messages.landing.footerScreens}</p>
      </footer>
    </div>
  );
}
