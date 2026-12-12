import { EmptyState } from '@/components/data-views';
import type { Locale } from '@/domain/format';
import type { Messages } from '@/messages';
import type { BranchNotes } from '../schema';
import { NoteForm } from './note-form';
import { StaffNoteRow } from './people-views';

/**
 * The branch's own notes and the form that writes one (FR-52), at the foot of
 * `/pengeluaran`.
 *
 * **Why here.** FR-52 gives staff the write and the read, but the owner's list of six staff
 * menus has no "Catatan" entry and architecture 7.3 declares no staff note route, so
 * 04-ui-plan.md 20 assumption 4 puts the form in this screen's footer. The contradiction is
 * recorded in `apps/pos/docs/api.md` rather than resolved by inventing a seventh staff page.
 *
 * Read-only beyond writing: no row carries a mark-read action, because no staff session
 * holds that permission (FR-52), and the screen says so instead of hiding a refusal.
 */
export function BranchNotesSection({
  notes,
  messages,
  locale,
}: {
  notes: BranchNotes;
  messages: Messages;
  locale: Locale;
}) {
  const text = messages.staffNotes;
  return (
    <section aria-labelledby="catatan-cabang" className="mx-4 mb-8">
      <h2 id="catatan-cabang" className="pos-label border-line border-b pb-2">
        {text.writeHeading}
      </h2>
      <div className="mt-3">
        <NoteForm branchId={notes.branch.id} />
      </div>

      <h3 className="pos-label border-line mt-8 border-b pb-2">{text.branchListHeading}</h3>
      {notes.rows.length === 0 ? (
        <EmptyState message={text.branchEmpty} />
      ) : (
        <ul className="border-line mt-3 border-t">
          {notes.rows.map((note) => (
            <StaffNoteRow key={note.id} note={note} messages={messages} locale={locale} />
          ))}
        </ul>
      )}
      <p className="text-ink-muted mt-3 max-w-prose text-sm">{text.branchReadOnly}</p>
    </section>
  );
}
