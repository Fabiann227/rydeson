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
import { formatMessage } from '@/messages';
import type { ProductStockEntryRequest, StockEntryResponse } from '../schema';

type EntryType = StockEntry['type'];
type Direction = 'increase' | 'decrease';

/**
 * Stock-in or adjustment for one tracked product (FR-25). No confirmation step: the preview
 * states the result, and a wrong entry is corrected by another movement. The entry carries
 * a client-made id, so a retry after a lost answer records it once.
 */
export function StockEntryForm({
  product,
  branchId,
}: {
  product: { id: string; name: string; quantityOnHand: number };
  /** Which branch's balance moves. The owner is the only caller (FR-25). */
  branchId: string;
}) {
  const messages = useMessages();
  const text = messages.stock;
  const router = useRouter();
  const quantityRef = useRef<HTMLInputElement>(null);
  const entryId = useRef<string | null>(null);
  const [type, setType] = useState<EntryType>('stock_in');
  const [direction, setDirection] = useState<Direction>('increase');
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
  const after = entry ? product.quantityOnHand + stockDelta(entry) : null;

  function quantityErrorText(error: {
    code: string;
    message: string;
    fields?: Record<string, string>;
  }): string {
    if (error.code === 'insufficient_stock') {
      return error.message;
    }
    return error.fields?.quantity === 'stock_above_maximum'
      ? messages.validation.stock_above_maximum
      : text.errorQuantity;
  }

  /** After the commit: the field is disabled while a save is in flight. */
  function focusQuantity() {
    window.requestAnimationFrame(() => quantityRef.current?.focus());
  }

  function clearErrors() {
    setQuantityError(null);
    setReasonError(null);
    setFormError(null);
  }

  /** A changed entry is a new entry: it must not reuse the id of a failed one. */
  function touch() {
    entryId.current = null;
    clearErrors();
    setSaved(null);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    clearErrors();
    if (!entry || after === null) {
      setQuantityError(text.errorQuantity);
      focusQuantity();
      return;
    }
    if (after < 0) {
      setQuantityError(
        formatMessage(text.errorNegative, { n: formatQuantity(product.quantityOnHand) }),
      );
      focusQuantity();
      return;
    }
    if (type === 'adjustment' && reason === null) {
      setReasonError(text.errorReason);
      return;
    }
    entryId.current ??= crypto.randomUUID();
    const body: ProductStockEntryRequest =
      entry.type === 'stock_in'
        ? {
            id: entryId.current,
            branchId,
            productId: product.id,
            type: 'stock_in',
            quantity: entry.quantity,
          }
        : {
            id: entryId.current,
            branchId,
            productId: product.id,
            type: 'adjustment',
            direction: entry.direction,
            quantity: entry.quantity,
            reason: reason as AdjustmentReason,
          };
    setSaving(true);
    const result = await callApi<StockEntryResponse>(
      'POST',
      '/api/v1/product-stock-movements',
      body,
    );
    setSaving(false);
    if (result.ok) {
      entryId.current = null;
      setDigits('');
      setReason(null);
      setSaved(
        formatMessage(text.saved, {
          name: product.name,
          n: formatQuantity(result.data.quantityOnHand),
        }),
      );
      router.refresh();
      return;
    }
    if (result.error.code === 'insufficient_stock' || result.error.fields?.quantity) {
      setQuantityError(quantityErrorText(result.error));
      focusQuantity();
      // The stock on screen was stale: show the current figure.
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  const quantityId = 'stok-jumlah';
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
        legend={text.entryType}
        name="jenis-stok"
        value={type}
        disabled={saving}
        onChange={(next) => {
          setType(next);
          touch();
        }}
        options={[
          { value: 'stock_in', label: text.stockIn },
          { value: 'adjustment', label: text.adjustment },
        ]}
      />

      {type === 'adjustment' ? (
        <FieldGroup legend={text.direction}>
          <div className="flex flex-wrap gap-x-6">
            {(['increase', 'decrease'] as const).map((option) => (
              <Choice
                key={option}
                type="radio"
                name="arah-stok"
                checked={direction === option}
                disabled={saving}
                onChange={() => {
                  setDirection(option);
                  touch();
                }}
              >
                {text[option]}
              </Choice>
            ))}
          </div>
        </FieldGroup>
      ) : null}

      <FormField
        id={quantityId}
        label={type === 'stock_in' ? text.quantityIn : text.quantity}
        help={text.quantityHelp}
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
        <FieldGroup legend={text.reason} error={reasonError}>
          <div className="grid grid-cols-2 gap-x-6">
            {ADJUSTMENT_REASONS.map((option) => (
              <Choice
                key={option}
                type="radio"
                name="alasan-stok"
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
            ? text.saveStockIn
            : text.saveAdjustment}
      </button>
    </form>
  );
}
