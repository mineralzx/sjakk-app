import { useEffect, useState } from 'react';
import { getData, recordMistakes, useData } from '../app/store.ts';
import { getEngine } from '../engine/browser.ts';
import type { Review } from './analyse.ts';
import { isFromGame, mistakePuzzles } from './mistakes.ts';

/** Makes puzzles from the mistakes in a saved game the first time it is reviewed. */
export function useMistakes(review: Review | undefined, gameId: string | undefined, color: 'w' | 'b', opponent: string) {
  const { games, imports, reviews } = useData();
  const [failed, setFailed] = useState(false);
  const saved = [...games, ...imports].find(({ id }) => id === gameId)?.mistakesSaved;

  useEffect(() => {
    if (!review || !gameId || saved) return;
    let cancelled = false;
    (async () => {
      try {
        const { rating } = getData().ratings.puzzles;
        const puzzles = await mistakePuzzles(await getEngine(), review, { id: gameId, color, opponent, rating }, () => cancelled);
        if (puzzles) recordMistakes(gameId, puzzles);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [review, gameId, saved]);

  if (!gameId || failed) return { working: false, count: 0 };
  return { working: !saved, count: reviews.filter((r) => r.kind === 'puzzle' && isFromGame(r.puzzle, gameId)).length };
}
