import { SIGN_IN_PATH } from '@/lib/route-policy';
import { formatMessage, type Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';

/**
 * What is simulated, stated once and in full (UI plan §16), and the closing way in. The facts
 * match the README's "Demo data" and "Demo accounts" sections and the catalogue's demo notice.
 */
export function LandingDemoData({
  messages,
  resetTime,
}: {
  messages: Messages;
  /** The next hourly reset, `14.00`, from the server clock at render time. */
  resetTime: string;
}) {
  const copy = messages.landing;
  const facts = [
    copy.demoShop,
    `${copy.demoReset} ${formatMessage(messages.demo.nextResetSentence, { time: resetTime })}`,
    copy.demoAccounts,
    copy.demoNothingSent,
    copy.demoPhotos,
  ];

  return (
    <div className="mx-auto mt-24 grid max-w-6xl gap-8 px-4 md:mt-32 md:px-8 lg:grid-cols-12 lg:items-start">
      <section
        id={SECTION_IDS.demoData}
        aria-labelledby={`${SECTION_IDS.demoData}-judul`}
        className="lg:col-span-7"
      >
        <h2 id={`${SECTION_IDS.demoData}-judul`} className="landing-h2">
          {copy.demoTitle}
        </h2>
        <ul className="mt-6 grid gap-3">
          {facts.map((fact) => (
            <li key={fact} className="notice notice-sim text-base">
              {fact}
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="coba" className="pos-sheet p-6 md:p-8 lg:col-span-5 lg:mt-16">
        <h2 id="coba" className="landing-h2">
          {copy.closingTitle}
        </h2>
        <p className="mt-3 text-lg">{copy.closingBody}</p>
        <a href={SIGN_IN_PATH} className="btn btn-primary btn-lg mt-6 w-full px-6 text-lg">
          {copy.tryDemo}
        </a>
      </section>
    </div>
  );
}
