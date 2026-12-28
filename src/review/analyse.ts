import { Chess } from 'chess.js';
import type { Engine, PlayedMoves } from '../engine/engine.ts';
import { findMotifs } from '../engine/motifs.ts';
import type { EngineLine, Score } from '../engine/uci.ts';
import type { ThemeId } from '../puzzles/themes.ts';
import { openingAt } from './book.ts';
import { gameAccuracy, isError, judge, type Judgement } from './verdict.ts';

export interface ReviewedMove extends Judgement {
  /** Index in the list of moves. */
  ply: number;
  color: 'w' | 'b';
  /** Before and after the move. */
  fen: string;
  fenAfter: string;
  /** In UCI. */
  move: string;
  san: string;
  /** The best moves from the position before, in UCI. */
  best: string[];
  /** For opening moves. Null when it can still become several openings. */
  opening?: string | null;
  /** What a mistake was about, if we can tell. */
  theme: ThemeId | null;
}

export interface Review {
  moves: ReviewedMove[];
  /** Null for a side that has not moved. */
  accuracy: { w: number | null; b: number | null };
}

interface Evaluation {
  score: Score;
  lines: EngineLine[];
}

const DEPTH = 12;
const MAX_MS_PER_MOVE = 400;

/** Goes through a game and judges every move. Null when it is cancelled. */
export async function analyseGame(
  engine: Engine, { fen, moves }: PlayedMoves, onProgress: (share: number) => void = () => {}, isCancelled = () => false,
): Promise<Review | null> {
  const game = new Chess(fen);
  const reviewed: ReviewedMove[] = [];
  let now = await evaluate(engine, game, { fen, moves: [] });
  for (const [ply, move] of moves.entries()) {
    if (isCancelled()) return null;
    const { san, color, before, after } = game.move(move);
    const next = await evaluate(engine, game, { fen, moves: moves.slice(0, ply + 1) });
    const opening = fen ? undefined : openingAt(after);
    const judgement = judge({ fen: before, move, previous: moves[ply - 1], lines: now.lines, after: next.score, book: Boolean(opening) });
    const best = now.lines[0]?.moves ?? [];
    reviewed.push({
      ...judgement, ply, color, san, fen: before, fenAfter: after, move, best, opening: opening?.name,
      theme: isError(judgement.verdict) ? themeOf(before, best, after, next.lines[0]?.moves ?? [], judgement.chanceAfter) : null,
    });
    onProgress((ply + 1) / moves.length);
    now = next;
  }
  const accuracy = (side: 'w' | 'b') => gameAccuracy(reviewed.filter((move) => move.color === side));
  return { moves: reviewed, accuracy: { w: accuracy('w'), b: accuracy('b') } };
}

async function evaluate(engine: Engine, game: Chess, position: PlayedMoves): Promise<Evaluation> {
  if (game.isCheckmate()) return { score: { type: 'mate', value: -1 }, lines: [] };
  if (game.isDraw()) return { score: { type: 'cp', value: 0 }, lines: [] };
  const { lines } = await engine.search(position, { depth: DEPTH, movetime: MAX_MS_PER_MOVE, lines: 2 });
  return { score: lines[0]?.score ?? { type: 'cp', value: 0 }, lines };
}

/** Either the player allowed something (then their position got bad), or they missed something. */
function themeOf(before: string, bestLine: string[], after: string, reply: string[], chanceAfter: number): ThemeId | null {
  const missed = findMotifs(before, bestLine);
  const allowed = findMotifs(after, reply);
  const [first, second] = chanceAfter < 45 ? [allowed, missed] : [missed, allowed];
  return first[0] ?? second[0] ?? null;
}

const MISTAKES_SHOWN = 3;
/** Smaller slips are not worth bothering the player with. */
const MIN_LOSS = 8;

/** The mistakes that cost a player the most, in the order they were played. */
export function biggestMistakes({ moves }: Review, color: 'w' | 'b'): ReviewedMove[] {
  const loss = ({ chanceBefore, chanceAfter }: ReviewedMove) => chanceBefore - chanceAfter;
  return moves
    .filter((move) => move.color === color && loss(move) >= MIN_LOSS)
    .sort((a, b) => loss(b) - loss(a))
    .slice(0, MISTAKES_SHOWN)
    .sort((a, b) => a.ply - b.ply);
}
