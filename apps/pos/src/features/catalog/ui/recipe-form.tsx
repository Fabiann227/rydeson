'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy } from '@/components/form-field';
import { money } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { recipeHpp } from '@/domain/cost';
import { MAX_STOCK_ENTRY_QUANTITY } from '@/domain/stock';
import { formatMessage } from '@/messages';
import type { RecipeResponse, RecipeView } from '../schema';

type Row = { key: string; supplyItemId: string; digits: string };

const emptyRow = (): Row => ({ key: crypto.randomUUID(), supplyItemId: '', digits: '' });

/**
 * Resep (04-ui-plan.md 13.13): one row per component, the derived HPP computed live from the
 * same arithmetic the server uses (`domain/cost.recipeHpp`), and the choice between the
 * entered cost and the derived one — with the source in force stated in words, as FR-43
 * requires.
 *
 * FR-44 is stated above this form by the screen: a recipe computes HPP and consumes nothing.
 */
export function RecipeForm({ recipe }: { recipe: RecipeView }) {
  const messages = useMessages();
  const text = messages.recipe;
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(
    recipe.components.length === 0
      ? [emptyRow()]
      : recipe.components.map((component) => ({
          key: component.supplyItemId,
          supplyItemId: component.supplyItemId,
          digits: String(component.quantityPerUnit),
        })),
  );
  const [hppSource, setHppSource] = useState(recipe.product.hppSource);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const itemsById = new Map(recipe.items.map((item) => [item.id, item]));

  const filled = rows.filter((row) => row.supplyItemId !== '' && row.digits !== '');
  const derived = recipeHpp(
    filled.map((row) => ({
      quantityPerUnit: Number(row.digits),
      costPerUnitAmount: itemsById.get(row.supplyItemId)?.costPerUnitAmount ?? 0,
    })),
  );

  function update(key: string, change: Partial<Row>) {
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...change } : row)));
    setFieldErrors({});
    setFormError(null);
    setStatus(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problems: Record<string, string> = {};
    const seen = new Set<string>();
    for (const row of rows) {
      if (row.supplyItemId === '' && row.digits === '') {
        continue;
      }
      if (row.supplyItemId === '') {
        problems[row.key] = text.chooseItem;
        continue;
      }
      if (seen.has(row.supplyItemId)) {
        problems[row.key] = text.duplicateItem;
      }
      seen.add(row.supplyItemId);
      const amount = row.digits === '' ? 0 : Number(row.digits);
      if (amount < 1 || amount > MAX_STOCK_ENTRY_QUANTITY) {
        problems[row.key] = text.errorQuantity;
      }
    }
    if (hppSource === 'recipe' && filled.length === 0) {
      setFormError(text.errorEmpty);
      return;
    }
    setFieldErrors(problems);
    if (Object.keys(problems).length > 0) {
      return;
    }

    setSaving(true);
    const result = await callApi<RecipeResponse>(
      'PUT',
      `/api/v1/products/${recipe.product.id}/recipe`,
      {
        hppSource,
        components: filled.map((row) => ({
          supplyItemId: row.supplyItemId,
          quantityPerUnit: Number(row.digits),
        })),
      },
    );
    setSaving(false);
    if (!result.ok) {
      setFormError(result.error.message || messages.common.saveFailed);
      return;
    }
    setStatus(
      formatMessage(hppSource === 'recipe' ? text.saved : text.savedManual, {
        name: recipe.product.name,
        amount: money(result.data.hppAmount),
      }),
    );
    router.refresh();
  }

  if (recipe.items.length === 0) {
    return <p>{text.noSupplyItems}</p>;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p role="status" className={status ? 'notice notice-success' : 'sr-only'}>
        {status ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <fieldset>
        <legend className="pos-label">{text.listHeading}</legend>
        <ul className="border-line border-t">
          {rows.map((row, index) => {
            const item = itemsById.get(row.supplyItemId);
            const amount = row.digits === '' ? null : Number(row.digits);
            const lineCost = item && amount !== null ? amount * item.costPerUnitAmount : null;
            const itemId = `resep-bahan-${row.key}`;
            const amountId = `resep-jumlah-${row.key}`;
            return (
              <li key={row.key} className="border-line border-b py-3">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="min-w-56 flex-1">
                    <label htmlFor={itemId} className="mb-1 block text-sm font-semibold">
                      {formatMessage(text.itemLabel, { n: index + 1 })}
                    </label>
                    <select
                      id={itemId}
                      className="field-input"
                      value={row.supplyItemId}
                      disabled={saving}
                      onChange={(event) => update(row.key, { supplyItemId: event.target.value })}
                    >
                      <option value="">{text.chooseItem}</option>
                      {recipe.items.map((option) => (
                        <option key={option.id} value={option.id}>
                          {option.name} ({messages.supplyUnits[option.unit]})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={amountId} className="mb-1 block text-sm font-semibold">
                      {formatMessage(text.quantityLabel, { n: index + 1 })}
                    </label>
                    <input
                      id={amountId}
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      className="field-input pos-num w-24"
                      value={row.digits}
                      disabled={saving}
                      aria-invalid={fieldErrors[row.key] ? true : undefined}
                      aria-describedby={describedBy(amountId, false, Boolean(fieldErrors[row.key]))}
                      onChange={(event) =>
                        update(row.key, {
                          digits: event.target.value.replace(/\D/g, '').slice(0, 4),
                        })
                      }
                    />
                  </div>
                  {rows.length > 1 ? (
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={saving}
                      onClick={() =>
                        setRows((current) => current.filter((other) => other.key !== row.key))
                      }
                    >
                      {formatMessage(text.removeRowNamed, { n: index + 1 })}
                    </button>
                  ) : null}
                </div>
                <p className="text-ink-muted mt-1 text-sm">
                  {item
                    ? `${text.columnCost}: ${money(item.costPerUnitAmount)}${
                        lineCost === null ? '' : ` · ${text.columnLineCost}: ${money(lineCost)}`
                      }`
                    : ''}
                </p>
                {fieldErrors[row.key] ? (
                  <p id={`${amountId}-galat`} className="text-danger mt-1 text-sm font-bold">
                    {fieldErrors[row.key]}
                  </p>
                ) : null}
              </li>
            );
          })}
        </ul>
        <p className="mt-3">
          <button
            type="button"
            className="btn btn-outline"
            disabled={saving}
            onClick={() => setRows((current) => [...current, emptyRow()])}
          >
            {text.addRow}
          </button>
        </p>
      </fieldset>

      <div className="border-line border-t pt-4 text-right">
        <p className="pos-label">{text.derived}</p>
        <p aria-live="polite" className="pos-num text-2xl">
          {money(derived)}
        </p>
        <p className="text-ink-muted mt-1 text-sm">{text.arithmetic}</p>
      </div>

      <Segmented
        legend={text.sourceGroup}
        name="resep-sumber"
        value={hppSource}
        disabled={saving}
        onChange={(next) => {
          setHppSource(next);
          setStatus(null);
          setFormError(null);
        }}
        options={[
          {
            value: 'manual' as const,
            label: formatMessage(text.sourceManual, {
              amount: money(recipe.product.hppAmount),
            }),
          },
          {
            value: 'recipe' as const,
            label: formatMessage(text.sourceRecipe, { amount: money(derived) }),
          },
        ]}
      />
      <p className="text-sm">{hppSource === 'recipe' ? text.inForceRecipe : text.inForceManual}</p>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : text.save}
      </button>
    </form>
  );
}
