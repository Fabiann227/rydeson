import type { Locale } from '@/domain/format';
import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { landingScreen, type LandingScreen } from '../screens';
import { SECTION_IDS } from './landing-header';

/**
 * The primary journey of the demo (UI plan §3), as the three steps a visitor takes in the real
 * application, each beside the real screen it lands on. A numbered list because it is a
 * sequence; the large numeral is the list's own number drawn as the step's landmark.
 */
export function LandingJourney({ messages, locale }: { messages: Messages; locale: Locale }) {
  const copy = messages.landing;
  const steps: { screen: LandingScreen; title: string; body: string; alt: string }[] = [
    { screen: 'kasir', title: copy.step1Title, body: copy.step1Body, alt: copy.step1Alt },
    { screen: 'struk', title: copy.step2Title, body: copy.step2Body, alt: copy.step2Alt },
    { screen: 'dasbor', title: copy.step3Title, body: copy.step3Body, alt: copy.step3Alt },
  ];

  return (
    <section
      id={SECTION_IDS.journey}
      aria-labelledby={`${SECTION_IDS.journey}-judul`}
      className="mx-auto mt-24 max-w-6xl px-4 md:mt-32 md:px-8"
    >
      <h2 id={`${SECTION_IDS.journey}-judul`} className="landing-h2">
        {copy.journeyTitle}
      </h2>
      <p className="mt-3 max-w-2xl text-lg">{copy.journeyIntro}</p>

      <ol className="mt-10 grid gap-14 md:gap-20">
        {steps.map((step, index) => {
          const image = landingScreen(step.screen, locale);
          return (
            <li key={step.screen} className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-10">
              <div className="lg:col-span-4">
                <span aria-hidden="true" className="landing-step-number">
                  {index + 1}
                </span>
                <h3 className="mt-4 text-2xl font-extrabold tracking-tight">{step.title}</h3>
                <p className="text-ink-muted mt-3 max-w-prose">{step.body}</p>
              </div>
              <div className="landing-shot lg:col-span-8">
                {/* A plain <img>: next/image adds an inline style, which the CSP forbids. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.src}
                  width={image.width}
                  height={image.height}
                  alt={step.alt}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </li>
          );
        })}
      </ol>

      <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg mt-14 px-6 text-lg">
        {copy.journeyAction}
      </a>
    </section>
  );
}
