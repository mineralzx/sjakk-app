import { Chess } from 'chess.js';
import type { Engine, PlayedMoves } from '../engine/engine.ts';
import { centipawns, winChance, type EngineLine } from '../engine/uci.ts';
import type { Bot, BotStyle } from './bots.ts';

/** How a weak bot plays: how far it looks, how often it errs, and the worst mistakes it makes. */
interface Weakness {
  depth: number;
  /** Higher means more random. In percent winning chance. */
  spread: number;
  /** Moves worse than this, in percent winning chance, are never played. */
  limit: number;
}

/** Tuned by letting the bots play each other and Stockfish at its lowest level (1320). */
const WEAKNESS: [rating: number, weakness: Weakness][] = [
  [400, { depth: 3, spread: 33, limit: 82 }],
  [600, { depth: 4, spread: 23, limit: 62 }],
  [800, { depth: 4, spread: 13, limit: 46 }],
  [1000, { depth: 5, spread: 12, limit: 42 }],
  [1200, { depth: 6, spread: 9, limit: 35 }],
];

function weaknessFor(rating: number): Weakness {
  return WEAKNESS.reduce((best, entry) => (Math.abs(entry[0] - rating) < Math.abs(best[0] - rating) ? entry : best))[1];
}

/** How many moves the weak bots choose between. */
const CANDIDATES = 14;
const ENGINE_MOVETIME_MS = 400;

export async function chooseBotMove(
  engine: Engine, bot: Bot, game: PlayedMoves, random: () => number = Math.random,
): Promise<string> {
  const book = game.fen ? null : openingMove(bot, game.moves, random);
  if (book) return book;

  if (bot.rating >= engine.eloRange.min) {
    const elo = Math.min(bot.rating, engine.eloRange.max);
    const { best } = await engine.search(game, { movetime: ENGINE_MOVETIME_MS, elo });
    if (best) return best;
  } else {
    // Stockfish cannot play this weakly, so we choose among its candidates ourselves.
    const weakness = weaknessFor(bot.rating);
    const { lines } = await engine.search(game, { depth: weakness.depth, lines: CANDIDATES });
    if (lines.length) return chooseHumanMove(replay(game).fen(), lines, weakness, bot.style, random);
  }
  throw new Error('No legal move');
}

/** Follows one of the bot's favourite openings as long as the game fits. */
export function openingMove(bot: Bot, moves: string[], random: () => number): string | null {
  const next = bot.openings
    .filter((line) => line.length > moves.length && moves.every((move, i) => line[i] === move))
    .map((line) => line[moves.length]!);
  return next[Math.floor(random() * next.length)] ?? null;
}

/**
 * A weighted random choice: good moves are likely, small mistakes are common,
 * large ones are rare, and pointless ones never happen.
 */
export function chooseHumanMove(
  fen: string, lines: EngineLine[], { spread, limit }: Weakness, style: BotStyle, random: () => number,
): string {
  const best = lines[0]!.score;
  const options = lines.map(({ score, moves }) => {
    const chanceLoss = Math.max(0, winChance(best) - winChance(score));
    // When the game is already won or lost, the winning chance hardly moves. Then material still counts.
    const materialLoss = Math.max(0, centipawns(best) - centipawns(score)) / 120;
    const move = moves[0]!;
    return { move, loss: chanceLoss + materialLoss, allowed: chanceLoss <= limit, weight: 0 };
  });
  const allowed = options.filter((option) => option.allowed);
  for (const option of allowed) option.weight = Math.exp(-option.loss / spread) * styleFactor(fen, option.move, style);

  let roll = random() * allowed.reduce((sum, { weight }) => sum + weight, 0);
  for (const { move, weight } of allowed) {
    roll -= weight;
    if (roll <= 0) return move;
  }
  return allowed[0]!.move;
}

/** Makes some kinds of moves more likely, so the bots feel different. */
function styleFactor(fen: string, uci: string, style: BotStyle): number {
  if (style === 'wild' || style === 'engine') return 1;
  const move = new Chess(fen).move(uci);
  const check = move.san.includes('+');
  if (style === 'attacker') return check ? 3 : move.captured || 'qr'.includes(move.piece) ? 1.4 : 1;
  if (style === 'trader') return move.captured ? 2.5 : 1;
  return move.piece === 'p' ? 1.6 : check || move.captured ? 0.8 : 1;
}

export function replay({ fen, moves }: PlayedMoves): Chess {
  const game = new Chess(fen);
  for (const move of moves) game.move(move);
  return game;
}
