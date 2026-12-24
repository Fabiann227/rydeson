import { DemoStrip } from '@/components/demo-strip';
import { CONTENT_ID, SkipLink } from '@/components/skip-link';
import type { Locale } from '@/domain/format';
import type { Messages } from '@/messages';
import { LandingDemoData } from './landing-demo-data';
import { LandingFeatures } from './landing-features';
import { LandingHeader } from './landing-header';
import { LandingHero } from './landing-hero';
import { LandingJourney } from './landing-journey';
import { LandingClosing } from './landing-closing';
import { LandingRoles } from './landing-roles';

/**
 * The product page at `/` (04-ui-plan.md, 13.30). Its structure follows Rydesea's landing
 * page: what the product is, the product shown and handled, how to try it, what it does, who
 * does what, what is simulated, and the way in. Its look is the RYDESON dark foundation as the
 * company site's own project page draws it (ProjectTakar): a framed column, hairline bands,
 * real screens in panel frames, and the 45° pattern behind the first and the last band.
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
    <div className="flex min-h-dvh flex-col">
      <SkipLink />
      <DemoStrip nowIso={nowIso} />
      <LandingHeader messages={messages} />
      <main id={CONTENT_ID} tabIndex={-1} className="flex-1">
        <LandingHero messages={messages} />
        <LandingJourney messages={messages} locale={locale} />
        <LandingFeatures messages={messages} />
        <LandingRoles messages={messages} />
        <LandingDemoData messages={messages} resetTime={resetTime} />
        <LandingClosing messages={messages} />
      </main>
      <footer className="landing-band bg-ground-deep text-ink-quiet text-small">
        <div className="landing-frame py-12">
          <p className="text-ink text-body font-semibold">
            {messages.app.name}{' '}
            <a href={companySiteUrl} rel="noopener noreferrer" className="pos-link">
              {messages.signIn.companyLink}
            </a>
          </p>
          <p className="mt-3 max-w-2xl">{messages.landing.footerScreens}</p>
        </div>
      </footer>
    </div>
  );
}
