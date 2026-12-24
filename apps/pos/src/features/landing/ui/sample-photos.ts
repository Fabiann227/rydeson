import type { StaticImageData } from 'next/image';
import kop001 from '../../../../public/products/sm/kop-001.webp';
import mkn001 from '../../../../public/products/sm/mkn-001.webp';
import rti001 from '../../../../public/products/sm/rti-001.webp';
import teh001 from '../../../../public/products/sm/teh-001.webp';

/**
 * The 144 px photographs of the simulation's four products, imported from the same files the
 * sale screen uses (`public/products/sm/`, attributed in `ATTRIBUTION.md` there).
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
