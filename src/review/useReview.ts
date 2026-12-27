import { useEffect, useState } from 'react';
import { getEngine } from '../engine/browser.ts';
import type { PlayedMoves } from '../engine/engine.ts';
import { analyseGame, type Review } from './analyse.ts';

/** Kept while the app is open, so going back and forth is instant. */
const reviews = new Map<string, Review>();

/** Analyses a game in the background. */
export function useReview({ fen, moves }: PlayedMoves) {
  const key = [fen, ...moves].join(' ');
  const [review, setReview] = useState(reviews.get(key));
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (reviews.has(key)) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const found = await analyseGame(await getEngine(), { fen, moves }, (share) => !cancelled && setProgress(share), () => cancelled);
        if (cancelled || !found) return;
        reviews.set(key, found);
        setReview(found);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [key, attempt]);

  return { review, progress, failed, retry: () => setAttempt((n) => n + 1) };
}
