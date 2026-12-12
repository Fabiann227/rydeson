'use client';

import { useEffect, useState } from 'react';
import { nextResetAt } from '@/domain/time';
import { formatMessage } from '@/messages';
import { time } from './format';
import { useMessages } from './locale-provider';

const TICK_MS = 20_000;
const SOON_MINUTES = 5;

/**
 * FR-32: the simulation marker and the next reset time, on every page. Not interactive.
 * In the last five minutes before a reset it counts down instead.
 */
export function DemoStrip({ nowIso }: { nowIso: string }) {
  const messages = useMessages();
  const [now, setNow] = useState(() => new Date(nowIso));

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const resetAt = nextResetAt(now);
  const minutesLeft = Math.max(1, Math.ceil((resetAt.getTime() - now.getTime()) / 60_000));
  const isSoon = minutesLeft <= SOON_MINUTES;

  return (
    <p className="pos-demo-strip bg-ground text-ink-muted flex h-6 shrink-0 items-center gap-1 px-4 text-xs whitespace-nowrap md:h-8 print:hidden">
      <strong className="text-sim font-bold">{messages.demo.marker}</strong>
      <span aria-hidden="true">·</span>
      {isSoon ? (
        <strong className="font-bold">
          {formatMessage(messages.demo.resetSoon, { minutes: minutesLeft })}
        </strong>
      ) : (
        <>
          <span className="md:hidden">
            {formatMessage(messages.demo.nextResetCompact, { time: time(resetAt) })}
          </span>
          <span className="max-md:hidden">
            {formatMessage(messages.demo.nextReset, { time: time(resetAt) })}
          </span>
        </>
      )}
    </p>
  );
}
