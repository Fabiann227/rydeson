'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField, MoneyInput } from '@/components/form-field';
import { useMessages } from '@/components/locale-provider';
import { MAX_PRICE_AMOUNT } from '@/domain/money';
import { MAX_LOW_STOCK_THRESHOLD } from '@/domain/stock';
import { SUPPLY_UNITS, type SupplyUnit } from '@/domain/supply';
import { formatMessage } from '@/messages';
import type { SupplyItem } from '../schema';

const IDS = {
  name: 'bahan-nama',
  unit: 'bahan-satuan',
  cost: 'bahan-biaya',
  threshold: 'bahan-batas',
};

/**
 * FR-45: an ingredient or packaging item. One form for both creating and editing, as the
 * product form does. The cost per unit is what a recipe multiplies, so the help text says
 * where it is used rather than leaving the owner to guess.
 */
export function SupplyItemForm({
  item,
  justSaved,
}: {
  item: SupplyItem | null;
  /** True right after this item was created, so the confirmation survives the navigation. */
  justSaved: boolean;
}) {
  const messages = useMessages();
  const text = messages.supplyItems;
  const router = useRouter();
  const [name, setName] = useState(item?.name ?? '');
  const [unit, setUnit] = useState<SupplyUnit>(item?.unit ?? 'gram');
  const [costDigits, setCostDigits] = useState(item ? String(item.costPerUnitAmount) : '');
  const [thresholdDigits, setThresholdDigits] = useState(
    item ? String(item.lowStockThreshold) : '0',
  );
  const [isActive, setIsActive] = useState(item?.isActive ?? true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(
    justSaved && item ? formatMessage(text.created, { name: item.name }) : null,
  );
  const newId = useState(() => crypto.randomUUID())[0];

  function validate(): Record<string, string> {
    const problems: Record<string, string> = {};
    if (name.trim().length < 2 || name.trim().length > 60) {
      problems.name = text.errorName;
    }
    const cost = costDigits === '' ? -1 : Number(costDigits);
    if (cost < 0 || cost > MAX_PRICE_AMOUNT) {
      problems.cost = text.errorCost;
    }
    const threshold = thresholdDigits === '' ? -1 : Number(thresholdDigits);
    if (threshold < 0 || threshold > MAX_LOW_STOCK_THRESHOLD) {
      problems.threshold = text.errorThreshold;
    }
    return problems;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setStatus(null);
    const problems = validate();
    setErrors(problems);
    if (Object.keys(problems).length > 0) {
      return;
    }
    setSaving(true);
    const body = {
      name: name.trim(),
      unit,
      costPerUnitAmount: Number(costDigits),
      lowStockThreshold: Number(thresholdDigits),
      isActive,
    };
    const result = await callApi<{ item: SupplyItem; rewrittenProductCount?: number }>(
      item ? 'PATCH' : 'POST',
      item ? `/api/v1/supply-items/${item.id}` : '/api/v1/supply-items',
      item ? body : { id: newId, ...body },
    );
    setSaving(false);
    if (!result.ok) {
      if (result.error.fields?.name) {
        setErrors({ name: text.errorName });
        return;
      }
      setFormError(
        result.error.code === 'supply_items_cap_reached'
          ? text.capReached
          : result.error.message || messages.common.saveFailed,
      );
      return;
    }
    const rewritten = result.data.rewrittenProductCount ?? 0;
    setStatus(
      [
        formatMessage(item ? text.saved : text.created, { name: result.data.item.name }),
        rewritten > 0 ? formatMessage(text.recipeHppRewritten, { n: rewritten }) : '',
      ]
        .filter(Boolean)
        .join(' '),
    );
    if (item) {
      router.refresh();
    } else {
      router.push(`/bahan/${result.data.item.id}?disimpan=1`);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4">
      <p role="status" className={status ? 'notice notice-success' : 'sr-only'}>
        {status ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField id={IDS.name} label={text.name} help={text.nameHelp} error={errors.name}>
        <input
          id={IDS.name}
          type="text"
          className="field-input"
          value={name}
          disabled={saving}
          aria-invalid={errors.name ? true : undefined}
          aria-describedby={describedBy(IDS.name, true, Boolean(errors.name))}
          onChange={(event) => setName(event.target.value)}
        />
      </FormField>

      <FormField id={IDS.unit} label={text.unit} help={text.unitHelp}>
        <select
          id={IDS.unit}
          className="field-input"
          value={unit}
          disabled={saving}
          aria-describedby={describedBy(IDS.unit, true, false)}
          onChange={(event) => setUnit(event.target.value as SupplyUnit)}
        >
          {SUPPLY_UNITS.map((option) => (
            <option key={option} value={option}>
              {messages.supplyUnits[option]}
            </option>
          ))}
        </select>
      </FormField>

      <FormField id={IDS.cost} label={text.cost} help={text.costHelp} error={errors.cost}>
        <MoneyInput
          id={IDS.cost}
          digits={costDigits}
          onDigits={setCostDigits}
          disabled={saving}
          invalid={Boolean(errors.cost)}
          describedBy={describedBy(IDS.cost, true, Boolean(errors.cost))}
        />
      </FormField>

      <FormField
        id={IDS.threshold}
        label={text.threshold}
        help={text.thresholdHelp}
        error={errors.threshold}
      >
        <input
          id={IDS.threshold}
          type="text"
          inputMode="numeric"
          className="field-input pos-num max-w-40"
          value={thresholdDigits}
          disabled={saving}
          aria-invalid={errors.threshold ? true : undefined}
          aria-describedby={describedBy(IDS.threshold, true, Boolean(errors.threshold))}
          onChange={(event) =>
            setThresholdDigits(event.target.value.replace(/\D/g, '').slice(0, 4))
          }
        />
      </FormField>

      <FieldGroup legend={text.activeGroup}>
        <Choice
          type="checkbox"
          name="bahan-aktif"
          checked={isActive}
          disabled={saving}
          onChange={() => setIsActive((current) => !current)}
        >
          {text.activeCheckbox}
        </Choice>
      </FieldGroup>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : messages.common.save}
      </button>
    </form>
  );
}
