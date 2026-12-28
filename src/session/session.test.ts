import { describe, expect, it } from 'vitest';
import { newRating } from '../adaptive/glicko2.ts';
import type { Review } from '../adaptive/repetition.ts';
import type { Course, Lesson } from '../lessons/types.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { EMPTY_DATA, type AppData } from '../storage/index.ts';
import { dueTomorrow, planSession, sessionMinutes, type SessionStep } from './plan.ts';
import { streak } from './streak.ts';

const NOW = new Date(2026, 2, 12, 18).getTime();
const DAY = 24 * 60 * 60 * 1000;

const lesson = (id: string, level = 400) => ({ id, level }) as Lesson;
const CONTENT = {
  courses: [
    { id: 'regler', lessons: ['brikkene', 'sjakk', 'matt', 'rokade'].map((id) => lesson(id)) },
    { id: 'taktikk', lessons: [lesson('gaffel', 700), lesson('binding', 1000)] },
  ] as Course[],
  hasLine: (opening: string) => opening === 'italiensk',
};

const puzzleReview = (id: string, due = NOW - 1): Review => ({ id: `puzzle:${id}`, kind: 'puzzle', puzzle: { id } as Puzzle, step: 0, due });
const lineReview = (opening: string, due = NOW - 1): Review => ({ id: `line:${opening}/hoved`, kind: 'line', opening, line: 'hoved', step: 0, due });
const finished = (...ids: string[]) => ids.map((id) => ({ id, time: 1, firstTry: 3, tasks: 3 }));

function player(more: Partial<AppData> = {}, experience: 'none' | 'sometimes' = 'sometimes'): AppData {
  const ratings = { ...EMPTY_DATA.ratings, puzzles: newRating(1000), themes: { pin: newRating(800), fork: newRating(1100) } };
  return { ...EMPTY_DATA, ratings, settings: { ...EMPTY_DATA.settings, profile: { experience, test: null } }, ...more };
}

function seeded(seed: number) {
  let state = seed;
  return () => (state = (state * 1664525 + 1013904223) % 4294967296) / 4294967296;
}

const plan = (data: AppData, seed = 1) => planSession(data, NOW, seeded(seed), CONTENT);
const kinds = (steps: SessionStep[]) => steps.map(({ kind }) => kind);
const count = (steps: SessionStep[], kind: SessionStep['kind']) => kinds(steps).filter((k) => k === kind).length;

describe('planSession', () => {
  it('takes what is due first, then new puzzles, and ends with something to play and a lesson', () => {
    const steps = plan(player({ reviews: [puzzleReview('a'), lineReview('italiensk'), puzzleReview('b')] }));
    expect(kinds(steps)).toEqual(['review', 'review', 'line', ...Array(4).fill('new'), 'position', 'lesson']);
    expect(sessionMinutes(steps)).toBe(15);
  });

  it('has a whole game every other time, and new positions the times between', () => {
    const days = (count: number) => Array.from({ length: count }, (_, i) => `2026-03-0${i + 1}`);
    const last = Array.from({ length: 8 }, (_, i) => plan(player({ sessionDays: days(i) })).find(({ kind }) => kind === 'position' || kind === 'game')!);
    expect(kinds(last)).toEqual(['position', 'game', 'position', 'game', 'position', 'game', 'position', 'game']);
    expect(new Set(last.flatMap((step) => (step.kind === 'position' ? [step.position.id] : []))).size).toBe(4);
    const steps = plan(player({ sessionDays: days(1) }));
    expect(kinds(steps)).toEqual([...Array(6).fill('new'), 'game']);
    expect(sessionMinutes(steps)).toBe(15);
  });

  it('takes at most three puzzles and one line to repeat, the oldest first', () => {
    const reviews = [puzzleReview('new', NOW - 1), ...['a', 'b', 'c'].map((id) => puzzleReview(id, NOW - DAY)), lineReview('italiensk'), lineReview('italiensk')];
    const steps = plan(player({ reviews }));
    expect(steps.flatMap((step) => (step.kind === 'review' ? [step.puzzle.id] : []))).toEqual(['a', 'b', 'c']);
    expect([count(steps, 'line'), count(steps, 'new')]).toEqual([1, 3]);
  });

  it('has an endgame that is due instead of a position', () => {
    const endgame = (id: string, due = NOW - 1): Review => ({ id: `endgame:${id}`, kind: 'endgame', endgame: id, step: 0, due });
    const steps = plan(player({ reviews: [endgame('borte'), endgame('lucena')] }));
    expect(kinds(steps)).toEqual([...Array(6).fill('new'), 'endgame', 'lesson']);
    expect(steps.find(({ kind }) => kind === 'endgame')).toEqual({ kind: 'endgame', endgame: 'lucena' });
    expect(count(plan(player({ reviews: [endgame('lucena', NOW + DAY)] })), 'endgame')).toBe(0);
  });

  it('leaves out what is not due, and lines that no longer exist', () => {
    const steps = plan(player({ reviews: [puzzleReview('a', NOW + DAY), lineReview('italiensk', NOW + DAY), lineReview('borte')] }));
    expect(kinds(steps)).toEqual([...Array(6).fill('new'), 'position', 'lesson']);
  });

  it('is about 50 % level, 30 % weak themes and 20 % repetition', () => {
    const data = player({ reviews: [puzzleReview('a'), puzzleReview('b')] });
    let weak = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const steps = plan(data, seed);
      const inThis = steps.filter((step) => step.kind === 'new' && step.weak).length;
      expect(inThis).toBeGreaterThanOrEqual(1);
      expect(inThis).toBeLessThanOrEqual(3);
      weak += inThis;
    }
    // Out of 6 puzzles, where 2 are repetition.
    expect(weak / 200 / 6).toBeGreaterThan(0.2);
    expect(weak / 200 / 6).toBeLessThan(0.35);
  });

  it('leaves out the lesson when all are done', () => {
    const lessons = finished('brikkene', 'sjakk', 'matt', 'rokade', 'gaffel', 'binding');
    expect(kinds(plan(player({ lessons })))).toEqual([...Array(6).fill('new'), 'position']);
  });

  it('gives lessons and no puzzles to those who are learning the rules', () => {
    const lessonsIn = (steps: SessionStep[]) => steps.map((step) => step.kind === 'lesson' && step.lesson.id);
    expect(lessonsIn(plan(player({}, 'none')))).toEqual(['brikkene', 'sjakk', 'matt']);
    expect(lessonsIn(plan(player({ lessons: finished('brikkene', 'sjakk', 'matt') }, 'none')))).toEqual(['rokade', 'binding', 'gaffel']);
    const done = plan(player({ lessons: finished('brikkene', 'sjakk', 'matt', 'rokade') }, 'none'));
    expect(count(done, 'new')).toBe(6);
  });

  it('gives the same plan for the same numbers', () => {
    expect(plan(player(), 5)).toEqual(plan(player(), 5));
  });
});

it('counts what is due by tomorrow', () => {
  const midnight = (days: number) => new Date(2026, 2, 12 + days).getTime();
  const reviews = [puzzleReview('late', midnight(-2)), puzzleReview('tomorrow', midnight(1)), puzzleReview('later', midnight(2))];
  expect(dueTomorrow(reviews, NOW)).toHaveLength(2);
});

describe('streak', () => {
  it('counts days in a row, also before today is done', () => {
    expect(streak(['2026-03-10', '2026-03-11', '2026-03-12'], NOW)).toBe(3);
    expect(streak(['2026-03-10', '2026-03-11'], NOW)).toBe(2);
    expect(streak(['2026-03-08', '2026-03-10', '2026-03-12'], NOW)).toBe(1);
  });

  it('is zero after a missed day, and without sessions', () => {
    expect(streak(['2026-03-09', '2026-03-10'], NOW)).toBe(0);
    expect(streak([], NOW)).toBe(0);
  });

  it('works across months and daylight saving time', () => {
    const april = new Date(2026, 3, 1, 0, 30).getTime();
    expect(streak(['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31'], april)).toBe(4);
  });
});
