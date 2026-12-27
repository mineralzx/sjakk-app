import { Chess } from 'chess.js';
import type { ThemeId } from '../puzzles/themes.ts';
import type { Engine } from './engine.ts';
import { findMotifs } from './motifs.ts';
import { flip, winChance, type Score } from './uci.ts';

export interface Mistake {
  /** Index in the list of moves. */
  ply: number;
  fen: string;
  played: string;
  better: string;
  /** What should have happened, starting with `better`. */
  betterLine: string[];
  /** The player's chance of winning in percent, before and after the move. */
  chanceBefore: number;
  chanceAfter: number;
  /** What the mistake was about, if we can tell. */
  theme: ThemeId | null;
}

interface Evaluation {
  score: Score;
  line: string[];
}

const DEPTH = 12;
const MAX_MS_PER_MOVE = 350;
/** Smaller slips are not worth bothering the player with. */
const MIN_LOSS = 8;
export const MISTAKES_SHOWN = 3;

/** Finds the player's most important mistakes in a finished game, in the order they were played. */
export async function analyseGame(
  engine: Engine, moves: string[], color: 'w' | 'b', onProgress: (share: number) => void = () => {}, isCancelled = () => false,
): Promise<Mistake[]> {
  const game = new Chess();
  const fens = [game.fen()];
  for (const move of moves) {
    game.move(move);
    fens.push(game.fen());
  }

  const evaluations: Evaluation[] = [];
  for (const [ply, fen] of fens.entries()) {
    if (isCancelled()) return [];
    evaluations.push(await evaluate(engine, fen, moves.slice(0, ply)));
    onProgress((ply + 1) / fens.length);
  }

  const mistakes: Mistake[] = [];
  for (let ply = color === 'w' ? 0 : 1; ply < moves.length; ply += 2) {
    const before = evaluations[ply]!;
    const after = evaluations[ply + 1]!;
    const chanceBefore = winChance(before.score);
    const chanceAfter = winChance(flip(after.score));
    const better = before.line[0];
    if (!better || better === moves[ply] || chanceBefore - chanceAfter < MIN_LOSS) continue;
    mistakes.push({
      ply, fen: fens[ply]!, played: moves[ply]!, better, betterLine: before.line, chanceBefore, chanceAfter,
      theme: themeOf(fens[ply]!, before.line, fens[ply + 1]!, after.line, chanceAfter),
    });
  }
  return mistakes
    .sort((a, b) => b.chanceBefore - b.chanceAfter - (a.chanceBefore - a.chanceAfter))
    .slice(0, MISTAKES_SHOWN)
    .sort((a, b) => a.ply - b.ply);
}

async function evaluate(engine: Engine, fen: string, moves: string[]): Promise<Evaluation> {
  const game = new Chess(fen);
  if (game.isCheckmate()) return { score: { type: 'mate', value: -1 }, line: [] };
  if (game.isDraw()) return { score: { type: 'cp', value: 0 }, line: [] };
  const { lines } = await engine.search(moves, { depth: DEPTH, movetime: MAX_MS_PER_MOVE });
  const best = lines[0];
  return best ? { score: best.score, line: best.moves } : { score: { type: 'cp', value: 0 }, line: [] };
}

/** Either the player allowed something (then their position got bad), or they missed something. */
function themeOf(before: string, bestLine: string[], after: string, reply: string[], chanceAfter: number): ThemeId | null {
  const missed = findMotifs(before, bestLine);
  const allowed = findMotifs(after, reply);
  const [first, second] = chanceAfter < 45 ? [allowed, missed] : [missed, allowed];
  return first[0] ?? second[0] ?? null;
}
