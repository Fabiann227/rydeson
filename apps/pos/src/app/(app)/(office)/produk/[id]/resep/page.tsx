import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { isUuid } from '@/domain/ids';
import { getRecipe } from '@/features/catalog/queries';
import { RecipeScreen } from '@/features/catalog/ui/recipe-screen';
import { getRequestMessages } from '@/lib/i18n';
import { loadOr404, requirePageSession } from '@/lib/page-session';

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.recipe.title };
}

/** FR-43, FR-44: one product's recipe and which HPP is in force (04-ui-plan.md 13.13). */
export default async function RecipePage({ params }: { params: Promise<{ id: string }> }) {
  await requirePageSession('catalog.manage');
  const { messages } = await getRequestMessages();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const recipe = loadOr404(() => getRecipe(id));
  return <RecipeScreen recipe={recipe} messages={messages} />;
}
