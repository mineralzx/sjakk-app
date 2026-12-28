import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { bucketsByDistance, pickPuzzle, type ThemeChoice } from '../puzzles/pick.ts';
import type { ThemeId } from '../puzzles/themes.ts';
import type { Puzzle, PuzzleIndex } from '../puzzles/types.ts';
import { expectedScore, newRating, updateRating } from './glicko2.ts';
import {
  PLACEMENT_LENGTH, placementEstimate, placementNext, placementResult, placementStart, ratingsAfterPlacement,
  type Experience, type PlacementAnswer,
} from './placement.ts';
import { applyPuzzleResult, START_RATINGS, themeRating, weakestThemes, type Ratings } from './ratings.ts';
import { dueReviews, firstReview, INTERVALS, nextLastingReview, nextReview, type Review } from './repetition.ts';
import { chooseNext, targetPuzzleRating } from './selection.ts';

/** Same numbers every run. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const DIR = path.resolve(import.meta.dirname, '../../public/puzzles');
const read = <T>(file: string): T => JSON.parse(readFileSync(path.join(DIR, file), 'utf8'));
const { buckets } = read<PuzzleIndex>('index.json');
const files = new Map(buckets.map(({ file }) => [file, read<Puzzle[]>(file)]));

function find(target: number, theme: ThemeChoice, recent: Set<string>, random: () => number): Puzzle {
  for (const { file } of bucketsByDistance(buckets, target, theme)) {
    const puzzle = pickPuzzle(files.get(file)!, target, theme, recent, random);
    if (puzzle) return puzzle;
  }
  throw new Error('no puzzle');
}

/** A player with a real strength, and possibly a theme they are bad at. */
function simulatedPlayer(strength: number, random: () => number, weak?: ThemeId) {
  return ({ rating, themes }: Puzzle) =>
    random() < expectedScore({ rating: weak && themes.includes(weak) ? strength - 500 : strength }, { rating, deviation: 0 });
}

function takePlacement(experience: Experience, solves: (puzzle: Puzzle) => boolean, random: () => number) {
  const start = placementStart(experience);
  let rating = start;
  const answers: PlacementAnswer[] = [];
  while (answers.length < PLACEMENT_LENGTH) {
    const { theme, target } = placementNext(rating, answers.length);
    const puzzle = find(target, theme, new Set(answers.map((a) => a.puzzle.id)), random);
    answers.push({ puzzle, correct: solves(puzzle) });
    rating = placementEstimate(start, answers);
  }
  return { result: placementResult(start, answers), ratings: ratingsAfterPlacement(start, answers), answers };
}

describe('Glicko-2', () => {
  it('matches the example in the paper', () => {
    const updated = updateRating({ rating: 1500, deviation: 200, volatility: 0.06 }, [
      { opponent: { rating: 1400, deviation: 30 }, score: 1 },
      { opponent: { rating: 1550, deviation: 100 }, score: 0 },
      { opponent: { rating: 1700, deviation: 300 }, score: 0 },
    ]);
    expect(updated.rating).toBeCloseTo(1464.06, 1);
    expect(updated.deviation).toBeCloseTo(151.52, 1);
    expect(updated.volatility).toBeCloseTo(0.05999, 4);
  });
});

describe('ratings', () => {
  const puzzle: Puzzle = { id: 'x', fen: '', moves: [], rating: 900, themes: ['fork', 'pin'] };

  it('updates the total and every theme of the puzzle', () => {
    const after = applyPuzzleResult(START_RATINGS, puzzle, 'solved');
    expect(after.puzzles.rating).toBeGreaterThan(START_RATINGS.puzzles.rating);
    expect(Object.keys(after.themes)).toEqual(['fork', 'pin']);
    expect(after.bots).toEqual(START_RATINGS.bots);
    expect(applyPuzzleResult(START_RATINGS, puzzle, 'failed').puzzles.rating).toBeLessThan(START_RATINGS.puzzles.rating);
  });

  it('gives no gain after a hint', () => {
    expect(applyPuzzleResult(START_RATINGS, puzzle, 'solvedWithHint')).toEqual(START_RATINGS);
  });

  it('starts a new theme at the overall level', () => {
    expect(themeRating(START_RATINGS, 'skewer').rating).toBe(START_RATINGS.puzzles.rating);
  });
});

describe('placement test', () => {
  it('gets harder after a correct answer and easier after a wrong one', () => {
    const start = placementStart('sometimes');
    const puzzle: Puzzle = { id: 'x', fen: '', moves: [], rating: 1050, themes: ['fork'] };
    const better = placementEstimate(start, [{ puzzle, correct: true }]);
    const worse = placementEstimate(start, [{ puzzle, correct: false }]);
    expect(placementNext(better, 3).target).toBeGreaterThan(placementNext(start, 3).target);
    expect(placementNext(worse, 3).target).toBeLessThan(placementNext(start, 3).target);
  });

  it('uses a known rating as the starting point', () => {
    expect(placementStart('rules', 1600).rating).toBe(1800);
  });

  it.each([
    [600, 'rules'], [1000, 'sometimes'], [1500, 'often'], [2000, 'often'],
  ] as const)('lands near a player of strength %i', (strength, experience) => {
    const errors: number[] = [];
    let inside = 0;
    for (let seed = 1; seed <= 60; seed++) {
      const random = seeded(seed * 7919);
      const { result } = takePlacement(experience, simulatedPlayer(strength, random), random);
      errors.push(result.rating - strength);
      if (Math.abs(result.rating - strength) <= result.uncertainty) inside++;
      expect(result.strengths).toHaveLength(2);
      expect(result.weaknesses).toHaveLength(2);
      expect(new Set([...result.strengths, ...result.weaknesses]).size).toBe(4);
    }
    const average = errors.reduce((a, b) => a + b, 0) / errors.length;
    expect(Math.abs(average)).toBeLessThan(75);
    expect(inside / errors.length).toBeGreaterThan(0.7);
  });
});

describe('choosing puzzles', () => {
  it('gives two players at different levels clearly different puzzles', () => {
    const served = [600, 1700].map((strength) => {
      const random = seeded(42);
      const { ratings } = takePlacement(strength < 1000 ? 'rules' : 'often', simulatedPlayer(strength, random), random);
      return Array.from({ length: 30 }, () => {
        const next = chooseNext(ratings, [], 0, random);
        if (next.kind === 'review') throw new Error('nothing to review');
        return find(next.target, next.theme, new Set(), random);
      });
    });
    const [beginner, strong] = served as [Puzzle[], Puzzle[]];
    expect(Math.max(...beginner.map((p) => p.rating))).toBeLessThan(Math.min(...strong.map((p) => p.rating)));
    expect(beginner.filter((p) => strong.includes(p))).toEqual([]);
  });

  it.each([700, 1200, 1800])('lets a player of strength %i solve 70–80 %%', (strength) => {
    let solved = 0;
    let total = 0;
    let finalRating = 0;
    for (let seed = 1; seed <= 8; seed++) {
      const random = seeded(seed * 104729);
      const solves = simulatedPlayer(strength, random);
      let { ratings } = takePlacement('sometimes', solves, random);
      const seen = new Set<string>();
      for (let i = 0; i < 150; i++) {
        const next = chooseNext(ratings, [], 0, random);
        if (next.kind === 'review') continue;
        const puzzle = find(next.target, next.theme, seen, random);
        seen.add(puzzle.id);
        const ok = solves(puzzle);
        ratings = applyPuzzleResult(ratings, puzzle, ok ? 'solved' : 'failed');
        solved += Number(ok);
        total++;
      }
      finalRating += ratings.puzzles.rating / 8;
    }
    expect(solved / total).toBeGreaterThan(0.7);
    expect(solved / total).toBeLessThan(0.8);
    expect(Math.abs(finalRating - strength)).toBeLessThan(80);
  });

  it('finds a weak theme and serves it more often', () => {
    const random = seeded(99);
    const solves = simulatedPlayer(1300, random, 'pin');
    let ratings: Ratings = { ...START_RATINGS, puzzles: newRating(1300, 100) };
    const seen = new Set<string>();
    for (let i = 0; i < 250; i++) {
      const next = chooseNext(ratings, [], 0, random);
      if (next.kind === 'review') continue;
      const puzzle = find(next.target, next.theme, seen, random);
      seen.add(puzzle.id);
      ratings = applyPuzzleResult(ratings, puzzle, solves(puzzle) ? 'solved' : 'failed');
    }
    expect(weakestThemes(ratings)[0]).toBe('pin');
  });

  it('mixes about 50 % level, 30 % weak themes and 20 % earlier mistakes', () => {
    const random = seeded(5);
    const ratings: Ratings = { ...START_RATINGS, themes: { fork: newRating(700), pin: newRating(900) } };
    const review = { id: 'puzzle:x', kind: 'puzzle', step: 0, due: 0, puzzle: {} } as unknown as Review;
    const counts = { level: 0, weak: 0, review: 0 };
    for (let i = 0; i < 5000; i++) counts[chooseNext(ratings, [review], 1, random).kind]++;
    expect(counts.level / 5000).toBeCloseTo(0.5, 1);
    expect(counts.weak / 5000).toBeCloseTo(0.3, 1);
    expect(counts.review / 5000).toBeCloseTo(0.2, 1);
  });

  it('aims for an even chance when asked to', () => {
    expect(targetPuzzleRating({ rating: 1000 }, 0.5)).toBe(1000);
    expect(targetPuzzleRating({ rating: 1000 })).toBeCloseTo(809, 0);
  });
});

describe('repetition', () => {
  const evening = new Date(2026, 11, 27, 22, 30).getTime();
  const days = (schedule: { due: number } | null) =>
    Math.round((schedule!.due - new Date(2026, 11, 27).getTime()) / 86_400_000);

  it('comes back after 1, 3, 7 and 21 days, and then stops', () => {
    let schedule: ReturnType<typeof nextReview> = firstReview(evening);
    const waits = [days(schedule)];
    while ((schedule = nextReview(schedule!, true, evening))) waits.push(days(schedule));
    expect(waits).toEqual([...INTERVALS]);
  });

  it('keeps opening lines coming every 21 days', () => {
    let schedule = firstReview(evening);
    const waits = Array.from({ length: 6 }, () => days((schedule = nextLastingReview(schedule, true, evening))));
    expect(waits).toEqual([3, 7, 21, 21, 21, 21]);
    expect(nextLastingReview(schedule, false, evening)).toEqual(firstReview(evening));
  });

  it('starts over after a mistake', () => {
    expect(nextReview({ step: 2, due: 0 }, false, evening)).toEqual(firstReview(evening));
  });

  it('is ready the next morning', () => {
    const review = { id: 'a', ...firstReview(evening) };
    expect(dueReviews([review], evening)).toEqual([]);
    expect(dueReviews([review], new Date(2026, 11, 28, 7).getTime())).toEqual([review]);
  });
});
