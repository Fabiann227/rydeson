import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';
import { LandingPattern } from './landing-pattern';
import { SaleSimulation } from './sale-simulation';

/**
 * What Takar POS is, the way in, and the simulation directly under it: the visitor meets the
 * product's claim (a sale at a branch reaches the owner) before any description of it.
 */
export function LandingHero({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  return (
    <>
      <section aria-labelledby="judul" className="relative overflow-hidden">
        <LandingPattern />
        <div className="landing-frame relative pt-14 pb-16 md:pt-24 md:pb-24">
          <h1 id="judul" className="landing-title max-w-4xl">
            {copy.heroTitle}
          </h1>
          <p className="landing-lead mt-6 max-w-2xl">{copy.heroLede}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg px-7">
              {copy.tryDemo}
            </a>
            <a href={`#${SECTION_IDS.journey}`} className="btn btn-outline btn-lg px-7">
              {copy.heroSecondary}
            </a>
          </div>
          <p className="text-ink-muted text-small mt-6 max-w-2xl">{copy.heroDemoNote}</p>
        </div>
      </section>

      <section aria-labelledby="simulasi" className="landing-band">
        <div className="landing-frame py-14 md:py-20">
          <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-7">
              <h2 id="simulasi" className="landing-h2">
                {copy.simTitle}
              </h2>
              <p className="landing-lead mt-4 max-w-xl">{copy.simIntro}</p>
            </div>
            <p className="notice notice-sim text-ink-muted lg:col-span-5">{copy.simNotice}</p>
          </div>
          <SaleSimulation />
        </div>
      </section>
    </>
  );
}
