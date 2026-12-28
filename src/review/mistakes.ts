import type { Engine } from '../engine/engine.ts';
import { findMotifs } from '../engine/motifs.ts';
import { winChance } from '../engine/uci.ts';
import type { Puzzle } from '../puzzles/types.ts';
import { biggestMistakes, type Review } from './analyse.ts';

/** Lost winning chance in percent. Smaller mistakes are too subtle for a puzzle. */
const MIN_LOSS = 10;
/** Moves this close to the best one, in percent, are right too. Generous, so that no good answer is called wrong. */
const GOOD_ENOUGH = 8;
/** With this many good moves there is nothing to find. Not fewer: several moves often stop the same threat. */
const CANDIDATES = 8;

const ID_START = (gameId: string) => `own-${gameId}-`;

/** The puzzles made from a game that still come back. */
export const isFromGame = (puzzle: Puzzle, gameId: string) => puzzle.id.startsWith(ID_START(gameId));

/**
 * The player's worst mistakes as puzzles: the position again, and the move they should have found.
 * The engine looks deeper than in the review, so that every good answer is accepted.
 */
export async function mistakePuzzles(
  engine: Engine, review: Review, { id, color, opponent, rating }: { id: string; color: 'w' | 'b'; opponent: string; rating: number },
  isCancelled = () => false,
): Promise<Puzzle[] | null> {
  const puzzles: Puzzle[] = [];
  for (const mistake of biggestMistakes(review, color)) {
    const previous = review.moves[mistake.ply - 1];
    // A puzzle starts with the opponent's move.
    if (!previous || mistake.chanceBefore - mistake.chanceAfter < MIN_LOSS) continue;
    if (isCancelled()) return null;
    const { lines } = await engine.search(mistake.fen, { depth: 15, movetime: 2000, lines: CANDIDATES });
    const best = lines[0];
    if (!best) continue;
    const good = lines.filter(({ score }) => winChance(best.score) - winChance(score) < GOOD_ENOUGH).map(({ moves }) => moves[0]!);
    if (good.length === CANDIDATES || good.includes(mistake.move)) continue;
    puzzles.push({
      id: `${ID_START(id)}${mistake.ply}`, fen: previous.fen, moves: [previous.move, good[0]!], also: good.slice(1),
      rating: Math.round(rating), themes: findMotifs(mistake.fen, best.moves), own: { opponent, played: mistake.san },
    });
  }
  return isCancelled() ? null : puzzles;
}
