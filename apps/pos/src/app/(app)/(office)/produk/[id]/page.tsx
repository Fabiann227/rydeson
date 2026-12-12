import type { Metadata } from 'next';
import type { RawSearchParams } from '@/components/search-params';
import { getRequestMessages } from '@/lib/i18n';
import { requirePageSession } from '@/lib/page-session';
import { ProductsScreen } from '@/features/catalog/ui/products-screen';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.products.editHeading };
}

export default async function EditProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<RawSearchParams>;
}) {
  await requirePageSession('catalog.manage');
  const { id } = await params;
  return <ProductsScreen query={await searchParams} selection={{ kind: 'edit', id }} />;
}
