'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { Choice, describedBy, FieldGroup, FormField, MoneyInput } from '@/components/form-field';
import { useMessages } from '@/components/locale-provider';
import { Segmented } from '@/components/segmented';
import { formatMessage } from '@/messages';
import type {
  CategoryWithCount,
  CreateProductRequest,
  Product,
  UpdateProductRequest,
} from '../schema';
import {
  fieldMessage,
  FIELD_IDS,
  FIELD_ORDER,
  type Field,
  type FieldErrors,
} from './product-form-fields';
import { ProductPhotoPanel } from './product-photo-panel';

type Values = {
  name: string;
  sku: string;
  categoryId: string;
  price: string;
  hpp: string;
  trackStock: boolean;
  threshold: string;
  isActive: boolean;
};

function initialValues(product: Product | null, categories: CategoryWithCount[]): Values {
  return {
    name: product?.name ?? '',
    sku: product?.sku ?? '',
    categoryId: product?.categoryId ?? categories[0]?.id ?? '',
    price: product ? String(product.priceAmount) : '',
    hpp: product ? String(product.hppAmount) : '',
    trackStock: product?.trackStock ?? false,
    threshold: product?.lowStockThreshold != null ? String(product.lowStockThreshold) : '',
    isActive: product?.isActive ?? true,
  };
}

/**
 * Add or edit a product (FR-21, FR-42). The server validates and is the authority; reason
 * codes come back per field and are shown in words beside the field, with everything typed
 * kept. The unit cost sits beside the price and reads the same way, with the one sentence
 * that says who can ever see it.
 */
export function ProductForm({
  product,
  categories,
  listHref,
  justSaved,
}: {
  /** `null` adds a new product. */
  product: Product | null;
  categories: CategoryWithCount[];
  /** Where "Batal" returns to, with the list's filters. */
  listHref: string;
  /** True right after this product was created, to confirm it once. */
  justSaved: boolean;
}) {
  const messages = useMessages();
  const text = messages.products;
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [values, setValues] = useState(() => initialValues(product, categories));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(
    justSaved && product
      ? `${formatMessage(text.saved, { name: product.name })} ${
          product.trackStock ? formatMessage(text.savedNewTracked, { name: product.name }) : ''
        }`.trim()
      : null,
  );
  const [confirmLeave, setConfirmLeave] = useState(false);

  // A reload or closing the tab with unsaved changes asks first.
  useEffect(() => {
    if (!dirty) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setDirty(true);
    setSaved(null);
  }

  function showErrors(next: FieldErrors) {
    setErrors(next);
    const first = FIELD_ORDER.find((field) => next[field]);
    if (first) {
      // After the commit: the fields are disabled while a save is in flight.
      window.requestAnimationFrame(() =>
        formRef.current?.querySelector<HTMLElement>(`#${FIELD_IDS[first]}`)?.focus(),
      );
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setConfirmLeave(false);
    const local: FieldErrors = {};
    if (values.categoryId === '') {
      local.categoryId = text.errorCategory;
    }
    if (values.price === '') {
      local.priceAmount = text.errorPrice;
    }
    if (values.hpp === '') {
      local.hppAmount = text.errorHpp;
    }
    if (values.trackStock && values.threshold === '') {
      local.lowStockThreshold = text.errorThreshold;
    }
    if (Object.keys(local).length > 0) {
      showErrors(local);
      return;
    }
    const shared = {
      name: values.name,
      sku: values.sku,
      categoryId: values.categoryId,
      priceAmount: Number(values.price),
      hppAmount: Number(values.hpp),
      lowStockThreshold: values.trackStock ? Number(values.threshold) : null,
      isActive: values.isActive,
    };
    setSaving(true);
    const result = product
      ? await callApi<{ product: Product }>(
          'PATCH',
          `/api/v1/products/${product.id}`,
          shared satisfies UpdateProductRequest,
        )
      : await callApi<{ product: Product }>('POST', '/api/v1/products', {
          ...shared,
          trackStock: values.trackStock,
        } satisfies CreateProductRequest);
    setSaving(false);

    if (result.ok) {
      setDirty(false);
      setErrors({});
      const name = result.data.product.name;
      if (product) {
        setSaved(
          values.isActive
            ? formatMessage(text.saved, { name })
            : formatMessage(text.deactivated, { name }),
        );
        router.refresh();
      } else {
        router.push(`/produk/${result.data.product.id}?disimpan=1`);
      }
      return;
    }
    if (result.error.code === 'validation_failed' && result.error.fields) {
      const next: FieldErrors = {};
      for (const [path, reason] of Object.entries(result.error.fields)) {
        if (FIELD_ORDER.includes(path as Field)) {
          next[path as Field] = fieldMessage(path as Field, reason, messages);
        }
      }
      if (Object.keys(next).length > 0) {
        showErrors(next);
        return;
      }
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  const input = (field: Field, hasHelp: boolean) => ({
    id: FIELD_IDS[field],
    disabled: saving,
    'aria-invalid': errors[field] ? (true as const) : undefined,
    'aria-describedby': describedBy(FIELD_IDS[field], hasHelp, Boolean(errors[field])),
  });
  const moneyProps = (field: Field) => ({
    id: FIELD_IDS[field],
    disabled: saving,
    invalid: Boolean(errors[field]),
    describedBy: describedBy(FIELD_IDS[field], true, Boolean(errors[field])),
  });
  const hppAbovePrice =
    values.price !== '' && values.hpp !== '' && Number(values.hpp) > Number(values.price);

  return (
    <form ref={formRef} onSubmit={submit} noValidate className="space-y-4">
      <h2 className="text-xl font-semibold">{product ? text.editHeading : text.addHeading}</h2>
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <ProductPhotoPanel sku={values.sku} />

      <FormField id={FIELD_IDS.name} label={text.name} help={text.nameHelp} error={errors.name}>
        <input
          {...input('name', true)}
          type="text"
          autoComplete="off"
          maxLength={80}
          className="field-input"
          value={values.name}
          onChange={(event) => change('name', event.target.value)}
        />
      </FormField>

      <FormField id={FIELD_IDS.sku} label={text.sku} help={text.skuHelp} error={errors.sku}>
        <input
          {...input('sku', true)}
          type="text"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={30}
          className="field-input font-mono"
          value={values.sku}
          onChange={(event) => change('sku', event.target.value)}
        />
      </FormField>

      {categories.length === 0 ? (
        <div>
          <p className="text-sm font-semibold">{text.category}</p>
          <p>
            {text.noCategories}{' '}
            <Link href="/produk?tampilan=kategori" className="pos-link">
              {text.createCategory}
            </Link>
          </p>
        </div>
      ) : (
        <FormField id={FIELD_IDS.categoryId} label={text.category} error={errors.categoryId}>
          <select
            {...input('categoryId', false)}
            className="field-input"
            value={values.categoryId}
            onChange={(event) => change('categoryId', event.target.value)}
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </FormField>
      )}

      <FormField
        id={FIELD_IDS.priceAmount}
        label={text.price}
        help={text.priceHelp}
        error={errors.priceAmount}
      >
        <MoneyInput
          {...moneyProps('priceAmount')}
          digits={values.price}
          onDigits={(digits) => change('price', digits)}
        />
      </FormField>

      <FormField
        id={FIELD_IDS.hppAmount}
        label={text.hpp}
        help={text.hppHelp}
        error={errors.hppAmount}
      >
        <MoneyInput
          {...moneyProps('hppAmount')}
          digits={values.hpp}
          onDigits={(digits) => change('hpp', digits)}
        />
      </FormField>
      {hppAbovePrice ? <p className="notice notice-warning">{text.hppAbovePrice}</p> : null}

      <FieldGroup legend={text.hppSource} help={text.hppSourceRecipeLater}>
        <Segmented
          legend={text.hppSource}
          name="sumber-hpp"
          value="manual"
          onChange={() => undefined}
          options={[
            { value: 'manual', label: text.hppSourceManual },
            { value: 'recipe', label: text.hppSourceRecipe },
          ]}
          disabledValues={['recipe']}
        />
      </FieldGroup>

      {product ? (
        <div>
          <p className="text-sm font-semibold">{text.trackStock}</p>
          <p>{product.trackStock ? text.trackYes : text.trackNo}</p>
        </div>
      ) : (
        <FieldGroup legend={text.trackStock} help={text.trackHelp}>
          <Choice
            type="radio"
            name="lacak-stok"
            checked={values.trackStock}
            disabled={saving}
            onChange={() => change('trackStock', true)}
          >
            {text.trackYes}
          </Choice>
          <Choice
            type="radio"
            name="lacak-stok"
            checked={!values.trackStock}
            disabled={saving}
            onChange={() => change('trackStock', false)}
          >
            {text.trackNo}
          </Choice>
        </FieldGroup>
      )}

      {values.trackStock ? (
        <FormField
          id={FIELD_IDS.lowStockThreshold}
          label={text.threshold}
          help={text.thresholdHelp}
          error={errors.lowStockThreshold}
        >
          <input
            {...input('lowStockThreshold', true)}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            className="field-input pos-num max-w-40"
            value={values.threshold}
            onChange={(event) =>
              change('threshold', event.target.value.replace(/\D/g, '').slice(0, 5))
            }
          />
        </FormField>
      ) : null}

      <FieldGroup legend={text.activeGroup} help={text.activeHelp}>
        <Choice
          type="checkbox"
          name="aktif"
          checked={values.isActive}
          disabled={saving}
          onChange={() => change('isActive', !values.isActive)}
        >
          {text.activeCheckbox}
        </Choice>
      </FieldGroup>

      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? messages.common.saving : messages.common.save}
        </button>
        <button
          type="button"
          className="btn btn-outline"
          disabled={saving}
          onClick={() => (dirty ? setConfirmLeave(true) : router.push(listHref))}
        >
          {messages.common.cancel}
        </button>
        {product?.trackStock ? (
          <Link href="/monitor-stok" className="pos-link inline-flex min-h-11 items-center">
            {text.stockCardLink}
          </Link>
        ) : null}
      </div>

      {confirmLeave ? (
        <div role="alert" className="notice notice-warning flex flex-wrap items-center gap-3">
          <p className="font-bold">{text.unsaved}</p>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {messages.common.save}
          </button>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => {
              setDirty(false);
              router.push(listHref);
            }}
          >
            {text.discard}
          </button>
        </div>
      ) : null}

      <p className="text-ink-muted text-sm">{text.noDelete}</p>
    </form>
  );
}
