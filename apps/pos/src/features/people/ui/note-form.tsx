'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';
import { callApi } from '@/components/client-api';
import { describedBy, FormField } from '@/components/form-field';
import { quantity } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import { MAX_NOTE_BODY_LENGTH, MIN_NOTE_BODY_LENGTH } from '@/domain/people';
import { formatMessage } from '@/messages';
import type { StaffNoteResponse } from '../schema';

/** FR-23, repeated here so the field refuses before the request: the same allow-list. */
const NOTE_CHARACTERS = /^[\p{L}\p{Nd} .,\-()/&'%]*$/u;

/**
 * Write a note to the owner (FR-52; 04-ui-plan.md 20 assumption 4 — the form sits in the
 * footer of the branch's own Pengeluaran screen, because FR-52 gives staff the action while
 * the owner's six staff menus have no "Catatan" entry).
 *
 * The length is checked after the spaces are collapsed, exactly as the server's schema and
 * the column's CHECK do, so the counter and the refusal cannot disagree with them.
 */
export function NoteForm({ branchId }: { branchId: string }) {
  const messages = useMessages();
  const text = messages.staffNotes;
  const router = useRouter();
  const noteId = useRef<string | null>(null);
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);

  const collapsed = body.trim().replace(/\s+/g, ' ');
  const remaining = MAX_NOTE_BODY_LENGTH - collapsed.length;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (collapsed.length < MIN_NOTE_BODY_LENGTH || collapsed.length > MAX_NOTE_BODY_LENGTH) {
      setFieldError(text.errorBody);
      return;
    }
    if (!NOTE_CHARACTERS.test(collapsed)) {
      setFieldError(text.errorCharacters);
      return;
    }
    setFieldError(null);

    noteId.current ??= crypto.randomUUID();
    setSaving(true);
    const result = await callApi<StaffNoteResponse>('POST', '/api/v1/staff-notes', {
      id: noteId.current,
      branchId,
      body: collapsed,
    });
    setSaving(false);
    if (result.ok) {
      noteId.current = null;
      setBody('');
      setSaved(text.saved);
      router.refresh();
      return;
    }
    setFormError(result.error.message || messages.common.saveFailed);
  }

  return (
    <form onSubmit={submit} noValidate className="max-w-xl space-y-4">
      <p role="status" className={saved ? 'notice notice-success' : 'sr-only'}>
        {saved ?? ''}
      </p>
      {formError ? (
        <p role="alert" className="notice notice-error">
          {formError}
        </p>
      ) : null}

      <FormField id="catatan-isi" label={text.bodyLabel} help={text.bodyHelp} error={fieldError}>
        <textarea
          id="catatan-isi"
          rows={4}
          className="field-input"
          maxLength={MAX_NOTE_BODY_LENGTH}
          value={body}
          disabled={saving}
          aria-invalid={fieldError ? true : undefined}
          aria-describedby={describedBy('catatan-isi', true, Boolean(fieldError))}
          onChange={(event) => {
            setBody(event.target.value);
            setFieldError(null);
            setFormError(null);
            setSaved(null);
            // A changed note is a new note: it must not reuse a failed attempt's id.
            noteId.current = null;
          }}
        />
      </FormField>

      <p className="text-ink-muted text-sm" aria-live="polite">
        {formatMessage(text.remaining, { n: quantity(Math.max(0, remaining)) })}
      </p>

      <button type="submit" className="btn btn-primary" disabled={saving}>
        {saving ? messages.common.saving : text.submit}
      </button>
    </form>
  );
}
