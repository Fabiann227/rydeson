import type { StaticImageData } from 'next/image';
import type { Locale } from '@/domain/format';
import dasborEn from './screens/dasbor-en.webp';
import dasborId from './screens/dasbor-id.webp';
import kasirEn from './screens/kasir-en.webp';
import kasirId from './screens/kasir-id.webp';
import strukEn from './screens/struk-en.webp';
import strukId from './screens/struk-id.webp';

/**
 * The application screenshots the landing page shows, one file per screen and language. They
 * are captured from a production build with the seeded demo data by
 * `scripts/capture-landing-screens.mjs`.
 *
 * They are imported rather than placed in `public/`: the proxy refuses every path it does not
 * know to a visitor without a session, so a file in `public/` would redirect to `/masuk` on a
 * public page. An import is served from `/_next/static/media/`, which the proxy skips, under a
 * hashed name with a long cache lifetime, and carries its own width and height, so the page
 * reserves the space before the file arrives (no layout shift).
 */
export type LandingScreen = 'kasir' | 'struk' | 'dasbor';

const FILES: Record<LandingScreen, Record<Locale, StaticImageData>> = {
  kasir: { id: kasirId, en: kasirEn },
  struk: { id: strukId, en: strukEn },
  dasbor: { id: dasborId, en: dasborEn },
};

export function landingScreen(screen: LandingScreen, locale: Locale): StaticImageData {
  return FILES[screen][locale];
}

/** Where "RYDESON" links when the deployment names no company site (`COMPANY_SITE_URL`). */
export const RYDESON_SITE_URL = 'https://rydeson.tech';
