'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField } from '@/components/form-field';
import { quantity } from '@/components/format';
import { InlineConfirm } from '@/components/inline-confirm';
import { useMessages } from '@/components/locale-provider';
import type { ApiResult } from '@/lib/api-client';
import { formatMessage, type Messages } from '@/messages';
import type { Category, CategoryWithCount } from '../schema';

type RowMode = { id: string; kind: 'rename' | 'delete' } | null;

/** The plan's wording for a category name's reason code. */
function nameMessage(result: Extract<ApiResult<unknown>, { ok: false }>, messages: Messages) {
  const reason = result.error.fields?.name;
  if (reason === 'name_taken') {
    return messages.products.errorCategoryTaken;
  }
  if (reason === 'invalid_characters') {
    return messages.products.errorNameCharacters;
  }
  if (reason) {
    return messages.products.errorCategoryLength;
  }
  return result.error.message || messages.common.saveFailed;
}

/**
 * Categories (FR-22): add in one row, rename in place, and delete only when empty — with
 * one inline confirmation, never a dialog.
 */
export function CategoryManager({ categories }: { categories: CategoryWithCount[] }) {
  const messages = useMessages();
  const text = messages.products;
  const router = useRouter();
  const [newName, setNewName] = useState('');
  const [addError, setAddError] = useState<string | null>(null);
  const [rowMode, setRowMode] = useState<RowMode>(null);
  const [rename, setRename] = useState('');
  const [rowError, setRowError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<string | null>(null);

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setAddError(null);
    setStatus(null);
    setSaving(true);
    const result = await callApi<{ category: Category }>('POST', '/api/v1/categories', {
      name: newName,
    });
    setSaving(false);
    if (result.ok) {
      setNewName('');
      setStatus(formatMessage(text.categorySaved, { name: result.data.category.name }));
      router.refresh();
    } else {
      setAddError(nameMessage(result, messages));
    }
  }

  async function saveRename(event: FormEvent<HTMLFormElement>, category: CategoryWithCount) {
    event.preventDefault();
    setRowError(null);
    setStatus(null);
    setSaving(true);
    const result = await callApi<{ category: Category }>(
      'PATCH',
      `/api/v1/categories/${category.id}`,
      { name: rename },
    );
    setSaving(false);
    if (result.ok) {
      setRowMode(null);
      setStatus(formatMessage(text.categorySaved, { name: result.data.category.name }));
      router.refresh();
    } else {
      setRowError(nameMessage(result, messages));
    }
  }

  async function remove(category: CategoryWithCount) {
    setRowError(null);
    setStatus(null);
    setSaving(true);
    const result = await callApi('DELETE', `/api/v1/categories/${category.id}`);
    setSaving(false);
    if (result.ok) {
      setRowMode(null);
      setStatus(formatMessage(text.categoryDeleted, { name: category.name }));
      router.refresh();
    } else {
      setRowError(result.error.message || messages.common.saveFailed);
      if (result.error.code === 'category_not_empty') {
        router.refresh();
      }
    }
  }

  const newId = 'kategori-baru';
  return (
    <div className="max-w-3xl">
      <form onSubmit={add} noValidate className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 basis-56">
          <FormField
            id={newId}
            label={text.newCategoryLabel}
            help={text.categoryHelp}
            error={addError}
          >
            <input
              id={newId}
              type="text"
              autoComplete="off"
              maxLength={40}
              className="field-input"
              value={newName}
              disabled={saving}
              aria-invalid={addError ? true : undefined}
              aria-describedby={describedBy(newId, true, addError !== null)}
              onChange={(event) => setNewName(event.target.value)}
            />
          </FormField>
        </div>
        <button type="submit" className="btn btn-primary mt-6" disabled={saving}>
          {text.addCategory}
        </button>
      </form>

      <p role="status" className={status ? 'notice notice-success mt-4' : 'sr-only'}>
        {status ?? ''}
      </p>

      {categories.length === 0 ? (
        <p className="border-line mt-6 border-t py-4">{text.noCategories}</p>
      ) : (
        <ul aria-label={text.categoryList} className="border-line mt-6 border-t">
          {categories.map((category) => {
            const mode = rowMode?.id === category.id ? rowMode.kind : null;
            const renameId = `kategori-${category.id}`;
            return (
              <li key={category.id} className="border-line border-b py-2">
                {mode === 'rename' ? (
                  <form
                    onSubmit={(event) => saveRename(event, category)}
                    noValidate
                    className="flex flex-wrap items-center gap-3"
                  >
                    <label htmlFor={renameId} className="sr-only">
                      {text.categoryNameLabel}
                    </label>
                    <input
                      id={renameId}
                      type="text"
                      autoComplete="off"
                      autoFocus
                      maxLength={40}
                      className="field-input min-w-0 flex-1 basis-48"
                      value={rename}
                      disabled={saving}
                      aria-invalid={rowError ? true : undefined}
                      aria-describedby={rowError ? `${renameId}-galat` : undefined}
                      onChange={(event) => setRename(event.target.value)}
                    />
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {messages.common.save}
                    </button>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={saving}
                      onClick={() => setRowMode(null)}
                    >
                      {messages.common.cancel}
                    </button>
                    {rowError ? (
                      <p id={`${renameId}-galat`} className="text-danger w-full text-sm font-bold">
                        {rowError}
                      </p>
                    ) : null}
                  </form>
                ) : mode === 'delete' ? (
                  <InlineConfirm
                    heading={formatMessage(text.confirmDelete, { name: category.name })}
                    consequence={text.confirmDeleteConsequence}
                    confirmLabel={text.yesDelete}
                    busyLabel={messages.common.saving}
                    destructive
                    busy={saving}
                    error={rowError}
                    onConfirm={() => remove(category)}
                    onCancel={() => setRowMode(null)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center gap-x-3">
                    <p className="min-w-0 flex-1 basis-48">
                      <span className="font-semibold">{category.name}</span>
                      <span className="text-ink-muted text-sm">
                        {' · '}
                        {category.productCount === 0
                          ? text.categoryEmpty
                          : formatMessage(text.count, { n: quantity(category.productCount) })}
                      </span>
                    </p>
                    <button
                      type="button"
                      className="btn btn-text"
                      aria-label={formatMessage(text.renameNamed, { name: category.name })}
                      onClick={() => {
                        setRowMode({ id: category.id, kind: 'rename' });
                        setRename(category.name);
                        setRowError(null);
                      }}
                    >
                      {text.rename}
                    </button>
                    {category.productCount === 0 ? (
                      <button
                        type="button"
                        className="btn btn-text"
                        aria-label={formatMessage(text.deleteNamed, { name: category.name })}
                        onClick={() => {
                          setRowMode({ id: category.id, kind: 'delete' });
                          setRowError(null);
                        }}
                      >
                        {messages.common.delete}
                      </button>
                    ) : (
                      <p className="text-ink-subtle text-sm">{text.cannotDelete}</p>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
