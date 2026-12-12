'use client';

import { useMessages } from './locale-provider';

/** "Terjadi gangguan": what happened and what to do, with no internal detail. */
export function ErrorContent({ onRetry }: { onRetry: () => void }) {
  const messages = useMessages();
  return (
    <div className="pos-sheet m-4 max-w-xl p-5 md:m-6 md:p-6">
      <h1 className="pos-heading">{messages.pages.errorTitle}</h1>
      <p role="alert" className="mt-2">
        {messages.pages.errorBody}
      </p>
      <button type="button" className="btn btn-primary mt-6" onClick={onRetry}>
        {messages.common.reload}
      </button>
    </div>
  );
}
