import type { StaticImageData } from 'next/image';
import kop001 from '../../../../public/products/kop-001.webp';
import mkn001 from '../../../../public/products/mkn-001.webp';
import rti001 from '../../../../public/products/rti-001.webp';
import teh001 from '../../../../public/products/teh-001.webp';

/**
 * The 440 px photographs of the simulation's four products, imported from the same files the
 * application uses (`public/products/`, attributed in `ATTRIBUTION.md` there). The 440 px
 * file rather than the 144 px one, because the simulated till draws each photograph edge to
 * edge across a tile about 220 px wide, as the sale screen's tiles are drawn since 0.5.0.
 *
 * The sale screen asks for them by their `public/` address, which is fine behind a session. The
 * landing page is public, and the proxy refuses an unknown path to a visitor without a session,
 * so here they are imported and served from `/_next/static/media/` instead (see `screens.ts`).
 */
const PHOTOS: Record<string, StaticImageData> = {
  'KOP-001': kop001,
  'RTI-001': rti001,
  'TEH-001': teh001,
  'MKN-001': mkn001,
};

export function samplePhoto(sku: string): StaticImageData {
  const photo = PHOTOS[sku];
  if (!photo) {
    throw new Error(`No photograph imported for the sample product ${sku}`);
  }
  return photo;
}
