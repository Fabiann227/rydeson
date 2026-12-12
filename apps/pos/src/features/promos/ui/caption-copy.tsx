'use client';

import { useRef, useState } from 'react';
import { useMessages } from '@/components/locale-provider';

/**
 * FR-57: the copy-ready caption, with a copy action that works in an ordinary browser.
 *
 * Three levels, each weaker than the last and all present at once:
 *
 * 1. The textarea is always a real, selectable textarea. Select-all and Ctrl+C work with no
 *    JavaScript at all, so the feature never depends on this component having loaded.
 * 2. The button writes to the clipboard through `navigator.clipboard.writeText`.
 * 3. A clipboard write can be **refused** — an insecure context, a denied permission, a
 *    browser that has no Clipboard API — so the failure path selects the text and says
 *    "press Ctrl+C". Nothing is lost and nothing is claimed that did not happen.
 *
 * The textarea is read-only: the caption is derived from the promo at read time and is not
 * stored, so editing it here would edit nothing.
 */
export function CaptionCopy({ caption }: { caption: string }) {
  const messages = useMessages();
  const text = messages.promos;
  const area = useRef<HTMLTextAreaElement>(null);
  const [state, setState] = useState<'idle' | 'copied' | 'selected'>('idle');

  function selectInstead() {
    const element = area.current;
    if (element) {
      element.focus();
      element.select();
    }
    setState('selected');
  }

  async function copy() {
    try {
      if (!navigator.clipboard?.writeText) {
        selectInstead();
        return;
      }
      await navigator.clipboard.writeText(caption);
      setState('copied');
    } catch {
      // A refused or unavailable clipboard is an expected outcome, not a fault to report.
      selectInstead();
    }
  }

  return (
    <div className="max-w-prose space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-outline" onClick={() => void copy()}>
          {text.captionCopy}
        </button>
        <p role="status" className="text-ink-muted text-sm">
          {state === 'copied'
            ? text.captionCopied
            : state === 'selected'
              ? text.captionSelected
              : ''}
        </p>
      </div>
      <label htmlFor="promo-caption" className="sr-only">
        {text.captionLabel}
      </label>
      <textarea
        ref={area}
        id="promo-caption"
        rows={8}
        readOnly
        className="field-input bg-surface-muted w-full"
        value={caption}
      />
    </div>
  );
}
