'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { callApi } from '@/components/client-api';
import { date as formatDate } from '@/components/format';
import { useMessages } from '@/components/locale-provider';
import type { Locale } from '@/domain/format';
import { formatMessage } from '@/messages';
import type { StaffNoteResponse, StaffNoteView } from '../schema';

/**
 * "Tandai sudah dibaca" for one note (FR-52; 04-ui-plan.md 13.21).
 *
 * Marking read is a **guarded transition**, not an idempotent write: a second attempt — from
 * another session, or from this one after a lost answer — answers `409 note_already_read`,
 * changes nothing, and is reported as what it is. The button is therefore disabled while the
 * request is in flight and disappears once the page is refreshed with the note read.
 *
 * No confirmation step: nothing is destroyed and the action is explicit already (plan 12.4
 * reserves `InlineConfirm` for irreversible loss).
 */
export function NoteReadButton({ note, locale }: { note: StaffNoteView; locale: Locale }) {
  const messages = useMessages();
  const text = messages.staffNotes;
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function markRead() {
    setSaving(true);
    setError(null);
    const result = await callApi<StaffNoteResponse>('POST', `/api/v1/staff-notes/${note.id}/read`);
    setSaving(false);
    if (result.ok) {
      setDone(text.marked);
      router.refresh();
      return;
    }
    setError(
      result.error.code === 'note_already_read'
        ? text.alreadyRead
        : result.error.message || messages.common.saveFailed,
    );
    // Whatever the reason, the page's view of this note is out of date.
    router.refresh();
  }

  if (done !== null) {
    return (
      <p role="status" className="text-success text-sm font-bold">
        {done}
      </p>
    );
  }

  return (
    <div>
      <button
        type="button"
        className="btn btn-outline"
        disabled={saving}
        aria-label={formatMessage(text.markReadNamed, {
          branch: note.branchName,
          date: formatDate(note.businessDate, locale),
        })}
        onClick={() => void markRead()}
      >
        {saving ? messages.common.saving : text.markRead}
      </button>
      {error ? (
        <p role="alert" className="notice notice-warning mt-2">
          {error}
        </p>
      ) : null}
    </div>
  );
}
