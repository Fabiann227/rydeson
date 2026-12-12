import Link from 'next/link';
import { Notice } from '@/components/data-views';
import { money } from '@/components/format';
import { OfficePage } from '@/components/page-layout';
import { formatMessage, type Messages } from '@/messages';
import type { RecipeView } from '../schema';
import { RecipeForm } from './recipe-form';

/**
 * Resep (04-ui-plan.md 13.13). FR-44 is stated before the work, not after it fails: the
 * sentence under the heading says a recipe only computes HPP and that ingredient stock moves
 * through distribution and confirmed counts alone.
 */
export function RecipeScreen({ recipe, messages }: { recipe: RecipeView; messages: Messages }) {
  const text = messages.recipe;
  return (
    <OfficePage
      heading={formatMessage(text.heading, { name: recipe.product.name })}
      note={text.exclusion}
      action={
        <Link
          href={`/produk/${recipe.product.id}`}
          className="pos-link inline-flex min-h-11 items-center"
        >
          {text.backToProduct}
        </Link>
      }
    >
      {recipe.isStale ? (
        <Notice kind="warning">
          {formatMessage(text.costChanged, {
            name: recipe.product.name,
            amount: money(recipe.derivedHppAmount),
          })}
        </Notice>
      ) : null}

      <p className="text-ink-muted mt-2 font-mono text-sm">{recipe.product.sku}</p>

      <div className="mt-4 max-w-3xl">
        {recipe.items.length === 0 ? (
          <p>
            {text.noSupplyItems}{' '}
            <Link href="/bahan" className="pos-link inline-flex min-h-11 items-center">
              {text.openSupplyItems}
            </Link>
          </p>
        ) : (
          <RecipeForm recipe={recipe} />
        )}
      </div>
    </OfficePage>
  );
}
