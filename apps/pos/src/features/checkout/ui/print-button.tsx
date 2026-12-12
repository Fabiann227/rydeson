'use client';

import { useMessages } from '@/components/locale-provider';

/** Calls the browser's print; the print stylesheet reduces the page to the receipt. */
export function PrintButton() {
  const messages = useMessages();
  return (
    <button type="button" className="btn btn-outline" onClick={() => window.print()}>
      {messages.receipt.print}
    </button>
  );
}
