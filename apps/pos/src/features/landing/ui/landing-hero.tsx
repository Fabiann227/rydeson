import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';
import { SaleSimulation } from './sale-simulation';

/**
 * What Takar POS is, the way in, and the simulation directly under it: the visitor meets the
 * product's claim (a sale at a branch reaches the owner) before any description of it.
 */
export function LandingHero({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  return (
    <>
      <section aria-labelledby="judul" className="mx-auto max-w-6xl px-4 pt-8 md:px-8 md:pt-14">
        <h1 id="judul" className="landing-title max-w-4xl">
          {copy.heroTitle}
        </h1>
        <p className="text-ink-muted mt-5 max-w-2xl text-lg">{copy.heroLede}</p>
        <div className="mt-7 flex flex-wrap gap-3">
          <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg px-6 text-lg">
            {copy.tryDemo}
          </a>
          <a href={`#${SECTION_IDS.journey}`} className="btn btn-outline btn-lg px-6">
            {copy.heroSecondary}
          </a>
        </div>
        <p className="text-ink-muted mt-5 max-w-2xl text-sm">{copy.heroDemoNote}</p>
      </section>

      <section aria-labelledby="simulasi" className="mx-auto mt-14 max-w-6xl px-4 md:mt-20 md:px-8">
        <div className="grid gap-4 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <h2 id="simulasi" className="landing-h2">
              {copy.simTitle}
            </h2>
            <p className="mt-3 max-w-xl text-lg">{copy.simIntro}</p>
          </div>
          <p className="notice notice-sim lg:col-span-5">{copy.simNotice}</p>
        </div>
        <SaleSimulation />
      </section>
    </>
  );
}
