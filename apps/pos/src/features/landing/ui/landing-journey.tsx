import type { Locale } from '@/domain/format';
import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { landingScreen, type LandingScreen } from '../screens';
import { SECTION_IDS } from './landing-header';

/**
 * The primary journey of the demo (UI plan §3), as the three steps a visitor takes in the real
 * application, each beside the real screen it lands on. A numbered list because it is a
 * sequence; the large numeral is the list's own number drawn as the step's landmark. Each
 * screen sits in a panel frame whose bar names the product and marks the data as simulated,
 * as the company site frames its screenshots.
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
      className="landing-band"
    >
      <div className="landing-frame py-14 md:py-20">
        <h2 id={`${SECTION_IDS.journey}-judul`} className="landing-h2">
          {copy.journeyTitle}
        </h2>
        <p className="landing-lead mt-4 max-w-2xl">{copy.journeyIntro}</p>

        <ol className="mt-12 grid gap-16 md:gap-20">
          {steps.map((step, index) => {
            const image = landingScreen(step.screen, locale);
            return (
              <li
                key={step.screen}
                className="grid gap-6 lg:grid-cols-12 lg:items-center lg:gap-12"
              >
                <div className="lg:col-span-4">
                  <span aria-hidden="true" className="landing-step-number">
                    {index + 1}
                  </span>
                  <h3 className="text-item-sm mt-5 font-semibold tracking-item">{step.title}</h3>
                  <p className="text-ink-muted mt-3 max-w-prose">{step.body}</p>
                </div>
                <figure className="landing-shot lg:col-span-8">
                  <figcaption className="landing-shot-bar">
                    <strong className="font-semibold">{messages.app.name}</strong>
                    <span className="pos-sim-mark">{messages.settings.simulated}</span>
                  </figcaption>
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
                </figure>
              </li>
            );
          })}
        </ol>

        <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg mt-14 px-7">
          {copy.journeyAction}
        </a>
      </div>
    </section>
  );
}
