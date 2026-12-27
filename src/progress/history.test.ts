import { describe, expect, it } from 'vitest';
import { ratingChange, ratingHistory, ratingTicks } from './history.ts';

const DAY = 24 * 60 * 60 * 1000;
const at = (day: number, hour: number, ratingAfter: number) => ({ time: new Date(2026, 0, day, hour).getTime(), ratingAfter });
const ratings = (records: { time: number; ratingAfter: number }[]) => ratingHistory(records).map(({ rating }) => rating);

describe('ratingHistory', () => {
  it('shows the rating at the end of each day', () => {
    expect(ratings([at(1, 9, 800), at(1, 20, 850), at(3, 12, 840), at(4, 8, 900), at(4, 9, 910)])).toEqual([850, 840, 910]);
  });

  it('shows every change while there is only one day', () => {
    expect(ratings([at(1, 9, 800), at(1, 9, 820), at(1, 10, 820), at(1, 11, 805)])).toEqual([820, 805]);
  });

  it('thins out a long history, but keeps the latest rating', () => {
    const records = Array.from({ length: 2000 }, (_, i) => at(1 + i, 12, 800 + i));
    const history = ratings(records);
    expect(history.length).toBeLessThanOrEqual(90);
    expect(history.length).toBeGreaterThan(60);
    expect(history.at(-1)).toBe(2799);
  });

  it('is empty without puzzles', () => expect(ratingHistory([])).toEqual([]));
});

describe('ratingTicks', () => {
  it('uses round numbers around the ratings', () => {
    expect(ratingTicks([1174])).toEqual([1100, 1150, 1200, 1250]);
    expect(ratingTicks([870, 1220])).toEqual([800, 900, 1000, 1100, 1200, 1300]);
  });

  it('does not make a small change look big', () => {
    const ticks = ratingTicks([1000, 1008]);
    expect(ticks.at(-1)! - ticks[0]!).toBeGreaterThanOrEqual(100);
  });

  it('never gives too many', () => {
    for (const high of [900, 1300, 1900, 2800]) expect(ratingTicks([400, high]).length).toBeLessThanOrEqual(6);
  });
});

describe('ratingChange', () => {
  const records = [{ time: 0, ratingAfter: 800 }, { time: 10 * DAY, ratingAfter: 900 }, { time: 40 * DAY, ratingAfter: 870 }];
  it('compares with the rating at the start of the period', () => {
    expect(ratingChange(records, 30, 41 * DAY)).toBe(-30);
    expect(ratingChange(records, 30, 35 * DAY)).toBe(70);
  });
  it('is unknown when the history is shorter', () => {
    expect(ratingChange(records, 30, 20 * DAY)).toBeNull();
    expect(ratingChange([], 30, 0)).toBeNull();
  });
});
