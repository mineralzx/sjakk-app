import { dayKey } from '../app/store.ts';

interface Rated {
  time: number;
  ratingAfter: number;
}

export interface RatingPoint {
  time: number;
  rating: number;
}

const DAY = 24 * 60 * 60 * 1000;
/** More points than this are only noise on a phone. */
const MAX_POINTS = 90;

/** The rating at the end of each day, or after each puzzle or game while there is only one day. Oldest first. */
export function ratingHistory(records: Rated[]): RatingPoint[] {
  const all = records.map(({ time, ratingAfter }) => ({ time, rating: ratingAfter })).sort((a, b) => a.time - b.time);
  const days = lastInEach(all, ({ time }) => dayKey(time));
  if (days.length > 1) {
    const start = days[0]!.time;
    const step = Math.max(DAY, (days.at(-1)!.time - start) / (MAX_POINTS - 1));
    return days.length <= MAX_POINTS ? days : lastInEach(days, ({ time }) => Math.floor((time - start) / step));
  }
  // Repetitions and hints do not change the rating. The level test is saved as many answers at the same moment.
  return lastInEach(all, ({ time }) => Math.floor(time / 1000)).filter((point, i, list) => point.rating !== list[i - 1]?.rating);
}

function lastInEach<K>(points: RatingPoint[], group: (point: RatingPoint) => K): RatingPoint[] {
  return [...new Map(points.map((point) => [group(point), point])).values()];
}

/** Round numbers for the axis, with the lowest and highest rating between them. */
export function ratingTicks(ratings: number[]): number[] {
  // Always some height, so that a small change does not look like a big one.
  const middle = (Math.min(...ratings) + Math.max(...ratings)) / 2;
  const low = Math.min(...ratings, middle - 50);
  const high = Math.max(...ratings, middle + 50);
  const step = [50, 100, 200, 250, 500].find((size) => (high - low) / size <= 4) ?? 1000;
  const first = Math.floor(low / step);
  const last = Math.ceil(high / step);
  return Array.from({ length: last - first + 1 }, (_, i) => (first + i) * step);
}

/** How much the rating has changed in the last days. Null if the history is shorter. `records` are oldest first. */
export function ratingChange(records: Rated[], days: number, now: number): number | null {
  const before = records.findLast(({ time }) => time <= now - days * DAY);
  return before ? records.at(-1)!.ratingAfter - before.ratingAfter : null;
}
