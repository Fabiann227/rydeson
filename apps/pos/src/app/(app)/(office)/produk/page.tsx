import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { ProductsScreen } from '@/features/catalog/ui/products-screen';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.products.title };
}

/** The product list, or the category list with `?tampilan=kategori`. */
export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageSession('catalog.manage');
  return <ProductsScreen query={await searchParams} selection={{ kind: 'none' }} />;
}
