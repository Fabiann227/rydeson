'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useSyncExternalStore } from 'react';
import { formatMessage } from '@/messages';
import { time } from './format';
import { useMessages } from './locale-provider';
import {
  dismissResetNotice,
  getServerResetSnapshot,
  getUnannouncedReset,
  noteResetAt,
  subscribeReset,
} from './reset-store';

function subscribeOnline(listener: () => void): () => void {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/**
 * Global states under the app bar (04-ui-plan.md, 10.10): the one-time "data was reset"
 * notice and the offline line. Neither is timed; the reset notice stays until closed.
 */
export function ShellNotices({ renderedResetAt }: { renderedResetAt: string }) {
  const messages = useMessages();
  const isCheckout = usePathname() === '/kasir';
  const unannounced = useSyncExternalStore(
    subscribeReset,
    getUnannouncedReset,
    getServerResetSnapshot,
  );
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );

  useEffect(() => {
    noteResetAt(renderedResetAt);
  }, [renderedResetAt]);

  return (
    <div className="shrink-0 print:hidden">
      {unannounced ? (
        <div
          role="status"
          className="border-line bg-surface flex items-center gap-3 border-b px-4 py-1"
        >
          <p className="notice notice-sim flex-1">
            {formatMessage(messages.demo.resetHappened, { time: time(unannounced) })}
            {isCheckout ? ` ${messages.shell.resetKeepsOrder}` : ''}
          </p>
          <button type="button" className="btn btn-outline" onClick={dismissResetNotice}>
            {messages.common.close}
          </button>
        </div>
      ) : null}
      {online ? null : (
        <p role="status" className="border-line bg-surface border-b px-4 py-1">
          <span className="notice notice-warning block">
            {isCheckout ? messages.shell.offlineCheckout : messages.shell.offline}
          </span>
        </p>
      )}
    </div>
  );
}
