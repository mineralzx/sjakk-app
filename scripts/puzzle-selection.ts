import { Chess, type Square } from 'chess.js';
import type { ThemeId } from '../src/puzzles/themes.ts';
import type { Puzzle } from '../src/puzzles/types.ts';

export const MIN_RATING = 400;
export const MAX_RATING = 2400;
export const BUCKET_SIZE = 100;

/** Lichess tag -> our theme. Tags that are not listed are ignored. */
const LICHESS_THEMES: Record<string, ThemeId> = {
  fork: 'fork',
  pin: 'pin',
  skewer: 'skewer',
  discoveredAttack: 'discoveredAttack',
  discoveredCheck: 'discoveredAttack',
  doubleCheck: 'doubleCheck',
  capturingDefender: 'capturingDefender',
  mateIn1: 'mateIn1',
  mateIn2: 'mateIn2',
  mateIn3: 'mateIn3',
  backRankMate: 'backRankMate',
  endgame: 'endgame',
};

export interface Candidate extends Puzzle {
  quality: number;
}

const REQUIRED_COLUMNS = [
  'PuzzleId',
  'FEN',
  'Moves',
  'Rating',
  'RatingDeviation',
  'Popularity',
  'NbPlays',
  'Themes',
] as const;

type Column = (typeof REQUIRED_COLUMNS)[number];

/** Finds columns by name, so a new or moved column in the dump does not break us silently. */
export function parseHeader(line: string): Record<Column, number> {
  const names = line.trim().split(',');
  const columns = {} as Record<Column, number>;
  for (const column of REQUIRED_COLUMNS) {
    const index = names.indexOf(column);
    if (index === -1) throw new Error(`Column "${column}" is missing. Found: ${names.join(', ')}`);
    columns[column] = index;
  }
  return columns;
}

/** Returns null for puzzles we do not want. */
export function parseCandidate(line: string, columns: Record<Column, number>): Candidate | null {
  const fields = line.split(',');
  const rating = Number(fields[columns.Rating]);
  if (!(rating >= MIN_RATING && rating < MAX_RATING)) return null;

  const deviation = Number(fields[columns.RatingDeviation]);
  const popularity = Number(fields[columns.Popularity]);
  const plays = Number(fields[columns.NbPlays]);
  if (!(deviation <= 90 && popularity >= 85 && plays >= 500)) return null;

  const themes = new Set<ThemeId>();
  for (const tag of (fields[columns.Themes] ?? '').split(' ')) {
    const theme = LICHESS_THEMES[tag];
    if (theme) themes.add(theme);
  }
  if (themes.size === 0) return null;

  return {
    id: fields[columns.PuzzleId]!,
    fen: fields[columns.FEN]!,
    moves: fields[columns.Moves]!.split(' '),
    rating,
    themes: [...themes],
    quality: popularity + 4 * Math.log10(plays) - deviation / 10,
  };
}

/** Cheap test that rules out most puzzles before we replay them with chess.js. */
export function mayBeLadderMate({ fen, moves, themes }: Candidate): boolean {
  if (!themes.some((theme) => theme.startsWith('mateIn') || theme === 'backRankMate')) return false;
  const [board = '', turn] = fen.split(' ');
  // The side to move in the FEN is the opponent, so the player has the other colour.
  const heavyPieces = board.match(turn === 'w' ? /[rq]/g : /[RQ]/g)?.length ?? 0;
  const target = moves.at(-1)!.slice(2, 4);
  return heavyPieces >= 2 && /^[ah]|[18]$/.test(target);
}

/**
 * Ladder mate: a rook or queen mates along the edge, while another rook or
 * queen on the line next to it guards at least two of the king's flight squares.
 */
export function isLadderMate(game: Chess): boolean {
  if (!game.isCheckmate()) return false;
  const loser = game.turn();
  const winner = loser === 'w' ? 'b' : 'w';
  const king = game.findPiece({ type: 'k', color: loser })[0]!;
  const checkers = game.attackers(king, winner);
  const checker = checkers[0];
  if (checkers.length !== 1 || !checker || !isHeavy(game, checker)) return false;

  const file = king.charCodeAt(0) - 97;
  const rank = Number(king[1]) - 1;
  const square = (f: number, r: number) => `${String.fromCharCode(97 + f)}${r + 1}` as Square;
  const onBoard = (n: number) => n >= 0 && n <= 7;
  const guardsTwo = (flightSquares: Square[], isOnLine: (sq: Square) => boolean) => {
    const free = flightSquares.filter((sq) => game.get(sq)?.color !== loser);
    const guards = new Map<Square, number>();
    for (const sq of free) {
      for (const guard of game.attackers(sq, winner)) {
        if (guard !== checker && isHeavy(game, guard) && isOnLine(guard)) {
          guards.set(guard, (guards.get(guard) ?? 0) + 1);
        }
      }
    }
    return [...guards.values()].some((count) => count >= 2);
  };

  const steps = [-1, 0, 1];
  if ((rank === 0 || rank === 7) && checker[1] === king[1]) {
    const next = rank === 0 ? 1 : 6;
    const squares = steps.map((s) => file + s).filter(onBoard).map((f) => square(f, next));
    if (guardsTwo(squares, (sq) => sq[1] === String(next + 1))) return true;
  }
  if ((file === 0 || file === 7) && checker[0] === king[0]) {
    const next = file === 0 ? 1 : 6;
    const squares = steps.map((s) => rank + s).filter(onBoard).map((r) => square(next, r));
    if (guardsTwo(squares, (sq) => sq[0] === String.fromCharCode(97 + next))) return true;
  }
  return false;
}

function isHeavy(game: Chess, square: Square): boolean {
  const type = game.get(square)?.type;
  return type === 'r' || type === 'q';
}

/** Plays every move. Throws if one is illegal. */
export function replay({ fen, moves }: Pick<Puzzle, 'fen' | 'moves'>): Chess {
  const game = new Chess(fen);
  // The object form is more than twice as fast as passing the string.
  for (const uci of moves) game.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] });
  return game;
}

/**
 * Picks up to `limit` puzzles with an even spread of themes: the themes take
 * turns, and each time take their best puzzle that is not already chosen.
 */
export function selectBalanced(candidates: Candidate[], limit: number): Candidate[] {
  const queues = new Map<ThemeId, Candidate[]>();
  for (const candidate of [...candidates].sort((a, b) => a.quality - b.quality)) {
    for (const theme of candidate.themes) {
      const queue = queues.get(theme);
      if (queue) queue.push(candidate);
      else queues.set(theme, [candidate]);
    }
  }
  // Rare themes first, so common themes do not use up their puzzles.
  const order = [...queues.values()].sort((a, b) => a.length - b.length);
  const chosen = new Set<Candidate>();
  let progress = true;
  while (progress && chosen.size < limit) {
    progress = false;
    for (const queue of order) {
      let next = queue.pop();
      while (next && chosen.has(next)) next = queue.pop();
      if (!next) continue;
      chosen.add(next);
      progress = true;
      if (chosen.size === limit) break;
    }
  }
  return [...chosen];
}
