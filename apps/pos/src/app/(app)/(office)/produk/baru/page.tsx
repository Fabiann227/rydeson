import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { ProductsScreen } from '@/features/catalog/ui/products-screen';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.products.addHeading };
}

export default async function NewProductPage({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageSession('catalog.manage');
  return <ProductsScreen query={await searchParams} selection={{ kind: 'new' }} />;
}
