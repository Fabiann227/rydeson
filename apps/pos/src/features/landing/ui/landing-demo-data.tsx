import { formatMessage, type Messages } from '@/messages';
import { SECTION_IDS } from './landing-header';

/**
 * What is simulated, stated once and in full (UI plan §16), on a panel edged in lilac — the
 * foundation's colour for fictional data — as the company site sets its demo note. The facts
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
    <section
      id={SECTION_IDS.demoData}
      aria-labelledby={`${SECTION_IDS.demoData}-judul`}
      className="landing-band"
    >
      <div className="landing-frame py-14 md:py-20">
        <h2 id={`${SECTION_IDS.demoData}-judul`} className="landing-h2">
          {copy.demoTitle}
        </h2>
        <ul className="landing-demo-note mt-8 max-w-3xl px-6 py-2">
          {facts.map((fact) => (
            <li key={fact} className="border-line py-4 not-first:border-t">
              {fact}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
