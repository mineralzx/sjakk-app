import { describe, expect, it } from 'vitest';
import { EMPTY_DATA, type AppData, type GameRecord, type PuzzleAttempt } from '../storage/index.ts';
import { hasNewReport, sessionDaysIn, suggestedGoal, weekReport, weekStart } from './week.ts';

/** A Thursday. The week starts on Monday 9 March. */
const NOW = new Date(2026, 2, 12, 18).getTime();
const MONDAY = new Date(2026, 2, 9).getTime();
const day = (date: number) => new Date(2026, 2, date, 12).getTime();

const attempt = (date: number, more: Partial<PuzzleAttempt> = {}): PuzzleAttempt => ({
  id: String(Math.random()), time: day(date), puzzleId: 'x', puzzleRating: 900, themes: [], result: 'solved', source: 'training', ratingAfter: 1000, ...more,
});
const game = (date: number, score: 0 | 0.5 | 1) => ({ time: day(date), score }) as GameRecord;
const data = (more: Partial<AppData>): AppData => ({ ...EMPTY_DATA, ...more });

describe('weeks', () => {
  it('start on Monday', () => {
    expect(weekStart(NOW)).toBe(MONDAY);
    expect(weekStart(MONDAY)).toBe(MONDAY);
    expect(weekStart(new Date(2026, 2, 15, 23, 59).getTime())).toBe(MONDAY);
    expect(weekStart(NOW, -1)).toBe(new Date(2026, 2, 2).getTime());
  });

  it('work when the clocks change', () => {
    // Summer time starts on Sunday 29 March in Norway.
    const start = new Date(2026, 2, 23).getTime();
    expect(weekStart(start, 1)).toBe(new Date(2026, 2, 30).getTime());
    expect(sessionDaysIn(['2026-03-23', '2026-03-29', '2026-03-30'], start)).toEqual([true, false, false, false, false, false, true]);
  });
});

describe('weekReport', () => {
  it('counts only what happened in the week', () => {
    const report = weekReport(data({
      attempts: [attempt(8, { ratingAfter: 990 }), attempt(9, { ratingAfter: 1010 }), attempt(10, { result: 'failed', ratingAfter: 1004 }), attempt(16, { ratingAfter: 1200 })],
      games: [game(8, 1), game(9, 1), game(10, 0.5), game(15, 0)],
      lessons: [{ id: 'a', time: day(11), firstTry: 3, tasks: 3 }, { id: 'b', time: day(1), firstTry: 3, tasks: 3 }],
      sessionDays: ['2026-03-08', '2026-03-09', '2026-03-12'],
    }), MONDAY);
    expect(report).toMatchObject({
      solved: 1, tried: 2, change: 14, games: { won: 1, drawn: 1, lost: 1 }, lessons: 1, days: [true, false, false, true, false, false, false],
    });
  });

  it('finds the best and the weakest theme, when there is enough to go by', () => {
    const tries = (theme: 'fork' | 'pin' | 'skewer', results: string) =>
      [...results].map((r) => attempt(10, { themes: [theme], result: r === '+' ? 'solved' : 'failed' }));
    const report = weekReport(data({ attempts: [...tries('fork', '++++-'), ...tries('pin', '+--'), ...tries('skewer', '--')] }), MONDAY);
    expect(report.best).toEqual({ theme: 'fork', solved: 4, tried: 5 });
    expect(report.weakest).toEqual({ theme: 'pin', solved: 1, tried: 3 });
    const good = weekReport(data({ attempts: tries('fork', '+++') }), MONDAY);
    expect(good.weakest).toBeNull();
    expect(weekReport(data({ attempts: tries('fork', '+--') }), MONDAY).best).toBeNull();
  });

  it('leaves the level test and the streak out of the count', () => {
    const attempts = [attempt(10, { source: 'streak', result: 'failed' }), attempt(10, { source: 'test', result: 'failed' }), attempt(10)];
    expect(weekReport(data({ attempts }), MONDAY)).toMatchObject({ solved: 1, tried: 1 });
  });
});

it('shows a new report once, and only when something happened', () => {
  const used = data({ sessionDays: ['2026-03-04'] });
  expect(hasNewReport(used, NOW)).toBe(true);
  expect(hasNewReport({ ...used, settings: { ...used.settings, reportSeen: '2026-03-02' } }, NOW)).toBe(false);
  expect(hasNewReport(data({ sessionDays: ['2026-03-10'] }), NOW)).toBe(false);
});

it('suggests a goal within reach', () => {
  expect([suggestedGoal(4, 4), suggestedGoal(7, 7), suggestedGoal(4, 3), suggestedGoal(5, 1), suggestedGoal(4, 0)]).toEqual([5, 7, 4, 2, 2]);
});
