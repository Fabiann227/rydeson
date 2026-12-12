import { processSingleton } from './globals';

/** Every function that needs "now" receives it; server code obtains it here. */
export type Clock = { now(): Date };

export const systemClock: Clock = { now: () => new Date() };

const clockOverride = processSingleton<Clock>('clock');

export function getClock(): Clock {
  return clockOverride.get() ?? systemClock;
}

/** Tests replace the clock with a fixed one; `undefined` restores the system clock. */
export function setClockForTests(clock: Clock | undefined): void {
  clockOverride.set(clock);
}
