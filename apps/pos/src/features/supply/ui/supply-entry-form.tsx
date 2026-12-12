'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField } from '@/components/form-field';
import { quantity as formatQuantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import {
  ADJUSTMENT_REASONS,
  MAX_STOCK_ENTRY_QUANTITY,
  stockDelta,
  type AdjustmentReason,
  type StockEntry,
} from '@/domain/stock';
import { CENTRAL_LOCATION } from '@/domain/supply';
import { formatMessage } from '@/messages';
import type { SupplyEntryResponse, SupplyStockEntryRequest } from '../schema';

type EntryType = StockEntry['type'];

/**
 * A stock-in or an adjustment for one supply item at one location (FR-25). The same shape as
 * the product entry form, with a `location` instead of a branch: the central store is not a
 * branch (ADR 0008). No confirmation step — the preview states the result.
 */
export function SupplyEntryForm({
  item,
  stockLocation,
  locationName,
}: {
  item: { id: string; name: string; quantityOnHand: number };
  /** `'central'` or the branch id. */
  stockLocation: string;
  locationName: string;
}) {
  const messages = useMessages();
  const text = messages.supplyStock;
  const router = useRouter();
  const quantityRef = useRef<HTMLInputElement>(null);
  const entryId = useRef<string | null>(null);
  const [type, setType] = useState<EntryType>('stock_in');
  const [direction, setDirection] = useState<'increase' | 'decrease'>('increase');
  const [digits, setDigits] = useState('');
  const [reason, setReason] = useState<AdjustmentReason | null>(null);
  const [saving, setSaving] = useState(false);
  const [quantityError, setQuantityError] = useState<string | null>(null);
  const [reasonError, setReasonError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const amount = digits === '' ? null : Number(digits);
  const isValidAmount = amount !== null && amount >= 1 && amount <= MAX_STOCK_ENTRY_QUANTITY;
  const entry: StockEntry | null = !isValidAmount
    ? null
    : type === 'stock_in'
      ? { type, quantity: amount }
      : { type, direction, quantity: amount };
  const after = entry ? item.quantityOnHand + stockDelta(entry) : null;

  function focusQuantity() {
    window.requestAnimationFrame(() => quantityRef.current?.focus());
  }

  /** A changed entry is a new entry: it must not reuse the id of a failed one. */
  function touch() {
    entryId.current = null;
    setQuantityError(null);
    setReasonError(null);
    setFormError(null);
    setSaved(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setQuantityError(null);
    setReasonError(null);
    setFormError(null);
    if (!entry || after === null) {
      setQuantityError(text.errorQuantity);
      focusQuantity();
      return;
    }
    if (after < 0) {
      setQuantityError(
        formatMessage(text.errorNegative, { n: formatQuantity(item.quantityOnHand) }),
      );
      focusQuantity();
      return;
    }
    if (type === 'adjustment' && reason === null) {
      setReasonError(messages.stock.errorReason);
      return;
    }
    entryId.current ??= crypto.randomUUID();
    const location =
      stockLocation === CENTRAL_LOCATION
        ? ({ kind: 'central' } as const)
        : ({ kind: 'branch', branchId: stockLocation } as const);
    const body: SupplyStockEntryRequest =
      entry.type === 'stock_in'
        ? {
            id: entryId.current,
            location,
            supplyItemId: item.id,
            type: 'stock_in',
            quantity: entry.quantity,
          }
        : {
            id: entryId.current,
            location,
            supplyItemId: item.id,
            type: 'adjustment',
            direction: entry.direction,
            quantity: entry.quantity,
            reason: reason as AdjustmentReason,
          };
    setSaving(true);
    const result = await callApi<SupplyEntryResponse>(
      'POST',
      '/api/v1/supply-stock-movements',
      body,
    );
    setSaving(false);
    if (result.ok) {
      entryId.current = null;
      setDigits('');
      setReason(null);
      setSaved(
        formatMessage(text.saved, {
          name: item.name,
          place: locationName,
          n: formatQuantity(result.data.quantityOnHand),
        }),
      );
      router.refresh();
      return;
    }
    if (result.error.code === 'insufficient_stock' || result.error.fields?.quantity) {
      setQuantityError(result.error.message || text.errorQuantity);
      focusQuantity();
      // The figure on screen was stale: show the current one.
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  const quantityId = 'bahan-jumlah';
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <Segmented
        legend={messages.stock.entryType}
        name="jenis-stok-bahan"
        value={type}
        disabled={saving}
        onChange={(next) => {
          setType(next);
          touch();
        }}
        options={[
          { value: 'stock_in', label: messages.stock.stockIn },
          { value: 'adjustment', label: messages.stock.adjustment },
        ]}
      />

      {type === 'adjustment' ? (
        <FieldGroup legend={messages.stock.direction}>
          <div className="flex flex-wrap gap-x-6">
            {(['increase', 'decrease'] as const).map((option) => (
              <Choice
                key={option}
                type="radio"
                name="arah-stok-bahan"
                checked={direction === option}
                disabled={saving}
                onChange={() => {
                  setDirection(option);
                  touch();
                }}
              >
                {messages.stock[option]}
              </Choice>
            ))}
          </div>
        </FieldGroup>
      ) : null}

      <FormField
        id={quantityId}
        label={type === 'stock_in' ? messages.stock.quantityIn : messages.stock.quantity}
        help={messages.stock.quantityHelp}
        error={quantityError}
      >
        <input
          ref={quantityRef}
          id={quantityId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          className="field-input pos-num max-w-40"
          value={digits}
          disabled={saving}
          aria-invalid={quantityError ? true : undefined}
          aria-describedby={describedBy(quantityId, true, quantityError !== null)}
          onChange={(event) => {
            setDigits(event.target.value.replace(/\D/g, '').slice(0, 5));
            touch();
          }}
        />
      </FormField>

      {type === 'adjustment' ? (
        <FieldGroup legend={messages.stock.reason} error={reasonError}>
          <div className="grid grid-cols-2 gap-x-6">
            {ADJUSTMENT_REASONS.map((option) => (
              <Choice
                key={option}
                type="radio"
                name="alasan-stok-bahan"
                checked={reason === option}
                disabled={saving}
                onChange={() => {
                  setReason(option);
                  touch();
                }}
              >
                {messages.adjustmentReasons[option]}
              </Choice>
            ))}
          </div>
        </FieldGroup>
      ) : null}

      <p aria-live="polite" className="pos-num min-h-6">
        {after !== null && after >= 0
          ? formatMessage(text.preview, { n: formatQuantity(after) })
          : ''}
      </p>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving
          ? messages.common.saving
          : type === 'stock_in'
            ? messages.stock.saveStockIn
            : messages.stock.saveAdjustment}
      </button>
    </form>
  );
}
