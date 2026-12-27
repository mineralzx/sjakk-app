import { Chess, type Move, type PieceSymbol } from 'chess.js';
import { flip, winChance, type EngineLine, type Score } from '../engine/uci.ts';

/** How good a move was, best first. */
export const VERDICTS = [
  { id: 'brilliant', name: 'Briljant' },
  { id: 'great', name: 'Sterkt' },
  { id: 'best', name: 'Best' },
  { id: 'good', name: 'Godt' },
  { id: 'book', name: 'Teori' },
  { id: 'inaccuracy', name: 'Unøyaktig' },
  { id: 'mistake', name: 'Feil' },
  { id: 'blunder', name: 'Stor feil' },
] as const;

export type Verdict = (typeof VERDICTS)[number]['id'];

export const isError = (verdict: Verdict) => verdict === 'inaccuracy' || verdict === 'mistake' || verdict === 'blunder';

/** Lost winning chance in percent. */
const INACCURACY = 5;
const MISTAKE = 10;
const BLUNDER = 20;

/** How much worse the second best move must be before the best one is a find. */
const ONLY_MOVE = 12;
/** A sacrifice gives up at least this much, in pawns. */
const SACRIFICE = 2;
/** Nobody needs to be brilliant when any sensible move wins. */
const WON_ANYWAY = 96;

export interface MoveToJudge {
  fen: string;
  /** In UCI. */
  move: string;
  /** The move before, to know a recapture. */
  previous?: string;
  /** The engine's two best moves in the position, seen from the player to move. */
  lines: EngineLine[];
  /** After the move, seen from the opponent, who is then to move. */
  after: Score;
  /** Part of an opening the app teaches. */
  book: boolean;
}

export interface Judgement {
  verdict: Verdict;
  /** The winning chance in percent of the player who moved. */
  chanceBefore: number;
  chanceAfter: number;
}

export function judge({ fen, move, previous, lines, after, book }: MoveToJudge): Judgement {
  const isBest = lines[0]?.moves[0] === move;
  const chanceAfter = winChance(flip(after));
  // Two searches never agree completely. The engine's own choice loses nothing.
  const chanceBefore = isBest || !lines[0] ? chanceAfter : Math.max(winChance(lines[0].score), chanceAfter);
  const loss = chanceBefore - chanceAfter;
  const verdict = ((): Verdict => {
    if (book && loss < INACCURACY) return 'book';
    if (loss >= BLUNDER) return 'blunder';
    if (loss >= MISTAKE) return 'mistake';
    if (loss >= INACCURACY) return 'inaccuracy';

    const game = new Chess(fen);
    const legal = game.moves({ verbose: true });
    const played = legal.find(({ lan }) => lan === move)!;
    // The best thing the player could have done instead.
    const other = lines.find(({ moves }) => moves[0] !== move);
    const otherChance = other ? winChance(other.score) : 0;
    if (loss < 2 && chanceAfter >= 45 && otherChance < WON_ANYWAY && isSacrifice(played, legal)) return 'brilliant';
    if (!isBest) return 'good';

    const recapture = played.captured && previous?.slice(2, 4) === played.to;
    const isFind = legal.length > 3 && chanceAfter >= 30 && chanceAfter - otherChance >= ONLY_MOVE;
    const isObvious = recapture || played.san.endsWith('#') || (played.captured && cost(played) <= -SACRIFICE);
    return isFind && !isObvious ? 'great' : 'best';
  })();
  return { verdict, chanceBefore, chanceAfter };
}

const VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };

/** Gives away a piece on purpose: the opponent can win material, and there was a safe move. */
function isSacrifice(move: Move, legal: Move[]): boolean {
  const price = cost(move);
  return price >= SACRIFICE && legal.some((other) => cost(other) <= price - SACRIFICE);
}

/** What the opponent can win at once, minus what the move takes and what can be taken back. In pawns. */
function cost(move: Move): number {
  const game = new Chess(move.after);
  let threat = 0;
  for (const capture of captures(game)) {
    if (VALUE[capture.captured!] <= threat) continue;
    game.move(capture);
    threat = Math.max(threat, VALUE[capture.captured!] - bestExchange(game));
    game.undo();
  }
  return threat - (move.captured ? VALUE[move.captured] : 0) - (move.promotion ? VALUE[move.promotion] - 1 : 0);
}

const captures = (game: Chess) => game.moves({ verbose: true }).filter(({ captured }) => captured);

const bestExchange = (game: Chess): number =>
  Math.max(0, ...[...new Set(captures(game).map(({ to }) => to))].map((square) => exchange(game, square)));

/** What the side to move wins by capturing on a square, when both sides take with the cheapest piece and stop in time. */
function exchange(game: Chess, square: string): number {
  const [capture] = captures(game).filter(({ to }) => to === square).sort((a, b) => VALUE[a.piece] - VALUE[b.piece]);
  if (!capture) return 0;
  game.move(capture);
  const won = VALUE[capture.captured!] - exchange(game, square);
  game.undo();
  return Math.max(0, won);
}

/** How precise a move was, from 0 to 100. The curve Lichess fitted. */
export const moveAccuracy = ({ chanceBefore, chanceAfter }: Judgement): number =>
  Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * (chanceBefore - chanceAfter)) - 3.1669));

/**
 * One number for a whole game. The harmonic mean pulls it down when there are
 * serious mistakes, which many quiet moves would otherwise hide.
 */
export function gameAccuracy(moves: Judgement[]): number | null {
  if (!moves.length) return null;
  const values = moves.map(moveAccuracy);
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const harmonic = values.length / values.reduce((sum, value) => sum + 1 / Math.max(value, 5), 0);
  return (mean + harmonic) / 2;
}
