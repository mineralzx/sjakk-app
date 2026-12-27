import { dayKey } from '../app/store.ts';

/** Days in a row with a session. Today counts when it is done, but is not missed until it is over. */
export function streak(days: string[], now = Date.now()): number {
  const done = new Set(days);
  const date = new Date(now);
  const daysAgo = (n: number) => dayKey(new Date(date.getFullYear(), date.getMonth(), date.getDate() - n, 12).getTime());
  const start = done.has(daysAgo(0)) ? 0 : 1;
  let length = 0;
  while (done.has(daysAgo(start + length))) length++;
  return length;
}
