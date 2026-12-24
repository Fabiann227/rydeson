import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';
import { LandingPattern } from './landing-pattern';

/**
 * The way in, once more, at the end of the page: a centred invitation over the pattern rising
 * from the foot, as the company site closes its project pages. One short statement, so it is
 * the one centred block on the page.
 */
export function LandingClosing({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  return (
    <section aria-labelledby="coba" className="landing-band relative overflow-hidden">
      <LandingPattern flipped />
      <div className="landing-frame relative py-20 md:py-32">
        <div className="mx-auto flex max-w-3xl flex-col items-center gap-6 text-center">
          <h2 id="coba" className="landing-title">
            {copy.closingTitle}
          </h2>
          <p className="landing-lead max-w-xl">{copy.closingBody}</p>
          <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg mt-2 px-8">
            {copy.tryDemo}
          </a>
        </div>
      </div>
    </section>
  );
}
