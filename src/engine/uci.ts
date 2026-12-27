/** Reads the engine's answers. See the UCI protocol. */

/** Seen from the side to move. */
export type Score = { type: 'cp'; value: number } | { type: 'mate'; value: number };

export interface EngineLine {
  /** 1 is the best line. */
  rank: number;
  depth: number;
  score: Score;
  moves: string[];
}

export function parseInfo(text: string): EngineLine | null {
  const match = /^info .*?\bdepth (\d+).*? score (cp|mate) (-?\d+)( lowerbound| upperbound)?.*? pv (.+)$/.exec(text);
  if (!match || match[4]) return null;
  return {
    rank: Number(/ multipv (\d+)/.exec(text)?.[1] ?? 1),
    depth: Number(match[1]),
    score: { type: match[2] as Score['type'], value: Number(match[3]) },
    moves: match[5]!.trim().split(/\s+/),
  };
}

/** 'bestmove e2e4 ponder e7e5' -> 'e2e4'. Null when there is no legal move. */
export function parseBestMove(text: string): string | null | undefined {
  const move = /^bestmove (\S+)/.exec(text)?.[1];
  return move === undefined ? undefined : move === '(none)' ? null : move;
}

/** 'option name UCI_Elo type spin default 1320 min 1320 max 3190' -> { min, max } */
export function parseEloRange(text: string): { min: number; max: number } | null {
  const match = /^option name UCI_Elo type spin .*?min (\d+) max (\d+)/.exec(text);
  return match && { min: Number(match[1]), max: Number(match[2]) };
}

const MATE_CENTIPAWNS = 3000;

/** One number for sorting. A quick mate is better than a slow one. */
export function centipawns({ type, value }: Score): number {
  if (type === 'cp') return Math.max(-2000, Math.min(2000, value));
  return value > 0 ? MATE_CENTIPAWNS - 20 * value : -MATE_CENTIPAWNS - 20 * value;
}

/** Chance of winning in percent, seen from the side to move. The curve Lichess fitted to real games. */
export function winChance(score: Score): number {
  if (score.type === 'mate') return score.value > 0 ? 100 : 0;
  return 100 / (1 + Math.exp(-0.00368208 * score.value));
}

/** The same score from the other side. */
export function flip({ type, value }: Score): Score {
  return { type, value: -value };
}
