import data from '../content/bots.json';

/** `engine` bots use Stockfish's own strength limit. The others choose moves with chooseHumanMove. */
export type BotStyle = 'wild' | 'attacker' | 'solid' | 'trader' | 'engine';

export interface Bot {
  id: string;
  name: string;
  /** Approximate. */
  rating: number;
  description: string;
  style: BotStyle;
  piece: string;
  color: string;
  /** Move orders the bot likes, in UCI. */
  openings: string[][];
}

export const BOTS = data as Bot[];

export const getBot = (id: string): Bot => BOTS.find((bot) => bot.id === id) ?? BOTS[0]!;

/** The strongest bot the player should have a fair chance against. */
export function suggestBot(rating: number): Bot {
  return BOTS.reduce((best, bot) => (Math.abs(bot.rating - rating) < Math.abs(best.rating - rating) ? bot : best));
}
