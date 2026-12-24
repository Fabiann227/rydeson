import mark from '@/components/brand/rydeson-mark.png';
import { LocaleSwitch } from '@/components/locale-switch';
import { SIGN_IN_PATH } from '@/lib/route-policy';
import type { Messages } from '@/messages';

export const SECTION_IDS = {
  journey: 'cara-mencoba',
  features: 'fitur',
  roles: 'peran',
  demoData: 'data-demo',
} as const;

/**
 * The page's chrome, as the company site's header: a panel bar that stays at the top, the mark
 * and the name, the four sections, the language switch and the way in.
 */
export function LandingHeader({ messages }: { messages: Messages }) {
  const copy = messages.landing;
  const sections = [
    { id: SECTION_IDS.journey, label: copy.navJourney },
    { id: SECTION_IDS.features, label: copy.navFeatures },
    { id: SECTION_IDS.roles, label: copy.navRoles },
    { id: SECTION_IDS.demoData, label: copy.navDemoData },
  ];

  return (
    <header className="landing-header">
      <div className="landing-frame flex min-h-16 items-center justify-between gap-3 md:min-h-18">
        <p className="flex items-center gap-3">
          {/* A plain <img>: next/image adds an inline style, which the CSP forbids. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={mark.src}
            width={mark.width}
            height={mark.height}
            alt={messages.app.markAlt}
            className="h-8 w-auto"
          />
          <span className="text-lg leading-none font-semibold tracking-tight">
            {messages.app.name}
          </span>
        </p>
        <nav aria-label={copy.sections} className="max-lg:hidden">
          <ul className="flex items-center gap-6">
            {sections.map((section) => (
              <li key={section.id}>
                <a
                  href={`#${section.id}`}
                  className="text-ink hover:text-link inline-flex min-h-11 items-center font-medium"
                >
                  {section.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-3">
          <LocaleSwitch />
          <a href={SIGN_IN_PATH} className="btn btn-primary max-sm:hidden">
            {copy.tryDemo}
          </a>
        </div>
      </div>
    </header>
  );
}
