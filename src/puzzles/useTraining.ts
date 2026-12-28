import { useCallback, useEffect, useRef, useState } from 'react';
import type { PuzzleResult } from '../adaptive/ratings.ts';
import { themeRating } from '../adaptive/ratings.ts';
import { dueReviews } from '../adaptive/repetition.ts';
import { chooseNext, targetPuzzleRating } from '../adaptive/selection.ts';
import { getData, recordPuzzle } from '../app/store.ts';
import { findPuzzle } from './load.ts';
import type { ThemeId } from './themes.ts';
import type { Puzzle } from './types.ts';

export type TrainingMode = { kind: 'recommended' } | { kind: 'theme'; theme: ThemeId } | { kind: 'mistakes' };

interface Task {
  puzzle: Puzzle;
  /** Why the player gets this one. */
  reason: string;
  number: number;
}

const RECENT = 1000;

/** Those the player has had lately, and those that come back by themselves. */
export function seenPuzzles(): string[] {
  const { attempts, reviews } = getData();
  return [...attempts.slice(-RECENT).map(({ puzzleId }) => puzzleId), ...reviews.flatMap((r) => (r.kind === 'puzzle' ? [r.puzzle.id] : []))];
}

export const repeatReason = ({ own }: Puzzle) => (own ? 'Fra partiet ditt' : 'Repetisjon');

/** Null when there is nothing left to repeat. */
async function nextTask(mode: TrainingMode): Promise<Omit<Task, 'number'> | null> {
  const { ratings, reviews } = getData();
  if (mode.kind === 'mistakes') {
    const review = dueReviews(reviews, Date.now()).find((r) => r.kind === 'puzzle');
    return review?.kind === 'puzzle' ? { puzzle: review.puzzle, reason: repeatReason(review.puzzle) } : null;
  }
  const next = mode.kind === 'recommended'
    ? chooseNext(ratings, reviews, Date.now())
    : { kind: 'level' as const, theme: mode.theme, target: targetPuzzleRating(themeRating(ratings, mode.theme)) };
  if (next.kind === 'review') return { puzzle: next.review.puzzle, reason: repeatReason(next.review.puzzle) };
  return {
    puzzle: await findPuzzle(next.target, next.theme, seenPuzzles()),
    reason: next.kind === 'weak' ? 'Noe du bør øve på' : 'På ditt nivå',
  };
}

/** Serves puzzles one by one and saves the results. */
export function useTraining(mode: TrainingMode) {
  const [task, setTask] = useState<Task | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [change, setChange] = useState<{ rating: number; difference: number } | null>(null);
  const count = useRef(0);
  const request = useRef(0);
  const modeKey = mode.kind === 'theme' ? mode.theme : mode.kind;

  const next = useCallback(async () => {
    const current = ++request.current;
    try {
      const found = await nextTask(mode);
      if (current !== request.current) return;
      setChange(null);
      setTask(found && { ...found, number: ++count.current });
      setStatus(found ? 'ready' : 'empty');
    } catch (error) {
      console.error(error);
      if (current === request.current) setStatus('error');
    }
    // `modeKey` stands for `mode`, which is a new object on every render.
  }, [modeKey]);

  useEffect(() => {
    setStatus('loading');
    void next();
    return () => {
      request.current++;
    };
  }, [next]);

  const record = useCallback((result: PuzzleResult) => {
    if (!task) return;
    const before = Math.round(getData().ratings.puzzles.rating);
    recordPuzzle(task.puzzle, result);
    const rating = Math.round(getData().ratings.puzzles.rating);
    setChange({ rating, difference: rating - before });
  }, [task]);

  return { task, status, change, next, record };
}

export function ratingNote(change: { rating: number; difference: number } | null): string | null {
  if (!change) return null;
  const { rating, difference } = change;
  return `Rating ${rating} (${difference > 0 ? '+' : difference < 0 ? '−' : '±'}${Math.abs(difference)})`;
}
