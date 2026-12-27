import { Chess, type Move } from 'chess.js';
import { norwegianSan } from '../board/notation.ts';
import type { Engine } from '../engine/engine.ts';
import { flip, winChance, type Score } from '../engine/uci.ts';
import { gameEnd } from '../play/result.ts';
import type { FindTask, PlayTask } from './types.ts';

export type Color = 'w' | 'b';

export const turnOf = (fen: string) => fen.split(' ')[1] as Color;

export interface PlayedMove {
  move: Move;
  /** The position after the move. */
  fen: string;
}

export function playMoves(fen: string, moves: string[]): PlayedMove[] {
  const game = new Chess(fen);
  return moves.map((uci) => {
    const move = game.move(uci);
    return { move, fen: game.fen() };
  });
}

/* ---------- Find a move ---------- */

/** Where the player is in a task. Immutable: every change returns a new state. */
export interface FindState {
  task: FindTask;
  played: PlayedMove[];
  solved: boolean;
}

export interface WrongMove {
  san: string;
  text: string;
  /** Nothing wrong with the move, it is just not what the task is about. */
  neutral: boolean;
}

export const startFind = (task: FindTask): FindState => ({ task, played: [], solved: false });
export const fenOf = ({ task, played }: FindState) => played.at(-1)?.fen ?? task.fen;
export const isPlayersTurn = ({ played, solved }: FindState) => !solved && played.length % 2 === 0;
export const expectedMove = ({ task, played }: FindState) => task.moves[played.length]!;

/** Plays a legal move for the player. */
export function tryMove(state: FindState, uci: string): { right: FindState } | { wrong: WrongMove } {
  const { task, played } = state;
  const game = new Chess(fenOf(state));
  const move = game.move(uci);
  const isFirst = played.length === 0;

  // No move is better than mate, also when the task had another one in mind.
  const endsHere = (isFirst && task.also?.includes(move.lan)) || (task.check !== 'rule' && game.isCheckmate());
  if (endsHere || move.lan === expectedMove(state)) {
    const next = [...played, { move, fen: game.fen() }];
    return { right: { task, played: next, solved: endsHere || next.length === task.moves.length } };
  }

  const known = isFirst ? task.wrong?.[move.lan] : undefined;
  const neutral = !known && (task.check === 'rule' || task.check === 'good');
  const text = known ?? (neutral ? 'Trekket er lovlig, men oppgaven er ute etter noe annet.' : 'Det finnes et bedre trekk.');
  return { wrong: { san: norwegianSan(move.san), text, neutral } };
}

/** The opponent answers with the next move in the solution. */
export function playReply(state: FindState): FindState {
  return { ...state, played: [...state.played, ...playMoves(fenOf(state), [expectedMove(state)])] };
}

/* ---------- Play it out ---------- */

export interface PlayEnd {
  won: boolean;
  title: string;
  text: string;
}

const won = (title: string, text = ''): PlayEnd => ({ won: true, title, text });
const lost = (title: string, text: string): PlayEnd => ({ won: false, title, text });

/** With the moves in its history, so that repetition counts. */
export function startGame(fen: string, moves: string[]): Chess {
  const game = new Chess(fen);
  for (const move of moves) game.move(move);
  return game;
}

export const movesLeft = ({ maxMoves }: PlayTask, game: Chess) => maxMoves - Math.ceil(game.history().length / 2);

/** How the task ended, or null while it is still going. */
export function playEnd(task: PlayTask, game: Chess): PlayEnd | null {
  const { goal, maxMoves } = task;
  const player = turnOf(task.fen);
  const end = gameEnd(game);
  if (end?.winner) return end.winner === player ? won('Matt!') : lost('Du ble matt', 'Kongen din har ingen steder å gå.');
  if (end && goal === 'draw') return won('Du holdt remis', `${end.reason}.`);
  if (game.isStalemate()) return lost('Patt', 'Ingen lovlige trekk, men heller ingen sjakk. Da blir det remis.');
  if (end) return lost('Remis', `${end.reason}.`);

  if (goal === 'promote') {
    const last = game.history({ verbose: true }).at(-1);
    const promotion = last?.color === player ? last.promotion : undefined;
    const safe = !game.moves({ verbose: true }).some(({ to }) => to === last?.to);
    if (promotion && safe && 'qr'.includes(promotion)) return won('Bonden kom i mål');
    if (!game.findPiece({ type: 'p', color: player }).length) {
      if (!promotion) return lost('Du mistet bonden', 'Uten den kan du ikke vinne.');
      return safe
        ? lost('Feil brikke', 'Her trenger du en dronning eller et tårn for å vinne.')
        : lost('Den nye brikken går tapt', 'Motstanderen kan slå den med en gang.');
    }
  }

  if (movesLeft(task, game) > 0) return null;
  if (goal !== 'draw') return lost('Ingen trekk igjen', `Målet var å klare det på ${maxMoves} trekk.`);
  // The opponent gets to answer the last move too.
  return game.turn() === player ? won('Du holdt remis', `Du sto imot i ${maxMoves} trekk.`) : null;
}

/**
 * The player's winning chance, in percent, where the goal is out of reach. Set
 * between what the engine gives won endgames (84 and up) and drawn ones (around 50).
 */
const OUT_OF_REACH = { mate: 65, promote: 65, draw: 30 };

/** `score` is seen from the opponent, who is to move. */
export const isOutOfReach = (goal: PlayTask['goal'], score: Score) => winChance(flip(score)) < OUT_OF_REACH[goal];

export interface Defence {
  move: string;
  /** The player's last move gave away the win or the draw. */
  outOfReach: boolean;
}

/** The engine's answer to the player's move. */
export async function defend(engine: Engine, { goal }: PlayTask, fen: string): Promise<Defence> {
  // The time limit is for slow phones: with a queen on the board, a search by depth alone can take many seconds.
  let { best, lines } = await engine.search(fen, { depth: 12, movetime: 1500 });
  let outOfReach = isOutOfReach(goal, lines[0]!.score);
  if (outOfReach) {
    // Look deeper before telling the player that it is over.
    ({ best, lines } = await engine.search(fen, { depth: 18, movetime: 2500 }));
    outOfReach = isOutOfReach(goal, lines[0]!.score);
  }
  return { move: best!, outOfReach };
}

/** Says what went wrong when the goal is out of reach. `game` ends with the player's move. */
export function outOfReachEnd({ goal }: PlayTask, game: Chess, reply: string): PlayEnd {
  const last = norwegianSan(game.history().at(-1)!);
  const answer = norwegianSan(new Chess(game.fen()).move(reply).san);
  const text = `Etter ${last} kan motstanderen svare ${answer}.`;
  return goal === 'draw'
    ? lost('Remisen glapp', `${text} Da kan du ikke lenger holde stillingen.`)
    : lost('Gevinsten glapp', `${text} Da kan du ikke lenger vinne mot godt spill.`);
}
