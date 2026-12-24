import { getImage } from 'astro:assets';
import type { ImageMetadata } from 'astro';
import { demoProducts, rupiah } from '../../../data/demo-shop';
import { useTranslations } from '../../../i18n';
import type { Locale } from '../../../i18n';
import type { ChipTone } from './prims';
import type {
  AppCopy,
  AppColumns,
  DashboardCopy,
  FlowCopy,
  RoadmapCopy,
  WebsiteCopy,
  WebsitePhotos,
} from './screens';

/**
 * The words, statuses and photographs of the drawn example screens, put together from the
 * dictionaries. Status colours are part of the drawing, so they live here, in row order.
 * Every name, figure and photograph in these drawings is fictional (the coffee shop is the
 * same fictional "Sudut Pagi" as the demo data in src/data/demo-shop.ts).
 */

type RowCopy = { cells: readonly string[]; status: string };
type AppText = Omit<AppCopy, 'rows'> & { rows: readonly RowCopy[] };

function withTones(copy: AppText, tones: readonly ChipTone[]): AppCopy {
  return {
    ...copy,
    rows: copy.rows.map((row, i) => ({ ...row, tone: tones[i] ?? 'neutral' })),
  };
}

const photo = (sku: string) => demoProducts.find((product) => product.sku === sku);

export interface HomeDrawings {
  website: { copy: WebsiteCopy; photos: WebsitePhotos };
  webApp: AppCopy;
  dashboard: DashboardCopy;
  flow: FlowCopy;
  roadmap: RoadmapCopy;
}

/** A photograph for a drawing, resized and emitted like any other optimised image. */
async function photoUrl(image: ImageMetadata, width: number): Promise<string> {
  return (await getImage({ src: image, width, format: 'webp' })).src;
}

export async function homeDrawings(locale: Locale): Promise<HomeDrawings> {
  const d = useTranslations(locale).home.drawings;
  const products = await Promise.all(
    ['RTI-001', 'KOP-003', 'NON-003', 'TEH-004']
      .map(photo)
      .filter((product) => product !== undefined)
      .map(async (product) => ({
        name: product.name,
        price: rupiah(product.price, locale),
        src: await photoUrl(product.photo, 440),
      })),
  );
  const hero = photo('KOP-004');

  return {
    website: {
      copy: d.website,
      photos: { hero: hero ? await photoUrl(hero.photo, 440) : '', products },
    },
    webApp: withTones(d.webApp, ['success', 'blue', 'success', 'warning', 'success', 'blue']),
    dashboard: d.dashboard,
    flow: d.flow,
    roadmap: d.roadmap,
  };
}

/** The two drawn systems of the industries block, with their table columns. */
export function useCaseDrawings(locale: Locale): {
  clinic: { copy: AppCopy; columns: AppColumns };
  professional: { copy: AppCopy; columns: AppColumns };
} {
  const u = useTranslations(locale).home.useCases;
  return {
    clinic: {
      copy: withTones(u.clinic, ['success', 'blue', 'neutral', 'neutral', 'warning', 'neutral']),
      columns: [222, 310, 450, 620],
    },
    professional: {
      copy: withTones(u.professional, [
        'success',
        'success',
        'warning',
        'neutral',
        'success',
        'warning',
      ]),
      columns: [222, 370, 500, 642],
    },
  };
}
