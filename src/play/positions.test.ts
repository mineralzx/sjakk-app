import { Chess } from 'chess.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { startNodeEngine } from '../../scripts/node-engine.ts';
import type { Engine } from '../engine/engine.ts';
import { flip, winChance } from '../engine/uci.ts';
import { AFTER_OPENINGS, choosePosition, CHOSEN, type Goal } from './positions.ts';

let engine: Engine;
beforeAll(async () => {
  engine = await startNodeEngine();
});
afterAll(() => engine.close());

/** The player's winning chance in percent. */
const RANGE: Record<Goal, [min: number, max: number]> = { win: [75, 100], even: [40, 65], hold: [35, 52] };

it('has unique ids and texts', () => {
  const all = [...CHOSEN, ...AFTER_OPENINGS];
  expect(new Set(all.map(({ id }) => id)).size).toBe(all.length);
  for (const { title, text } of all) expect(Math.min(title.length, text.length)).toBeGreaterThan(5);
});

describe.each([...CHOSEN, ...AFTER_OPENINGS].map((position) => [position.id, position] as const))('%s', (_, { fen, color, goal }) => {
  it('is as good for the player as it says', async () => {
    const game = new Chess(fen);
    expect(game.isGameOver()).toBe(false);
    const { lines } = await engine.search(fen, { depth: 14, movetime: 1500 });
    const chance = winChance(game.turn() === color ? lines[0]!.score : flip(lines[0]!.score));
    expect(chance).toBeGreaterThanOrEqual(RANGE[goal][0]);
    expect(chance).toBeLessThanOrEqual(RANGE[goal][1]);
  });
});

describe('choosePosition', () => {
  const levels = (rating: number) => Array.from({ length: 12 }, (_, turn) => choosePosition(rating, turn));

  it('takes turns, without repeating itself for a while', () => {
    expect(new Set(levels(1000).map(({ id }) => id)).size).toBe(12);
    expect(levels(1000).filter((position) => AFTER_OPENINGS.includes(position))).toHaveLength(6);
  });

  it('follows the level', () => {
    const mean = (rating: number) => levels(rating).reduce((sum, { level }) => sum + level, 0) / 12;
    expect(mean(500)).toBeLessThan(mean(1000));
    expect(mean(1000)).toBeLessThan(mean(1600));
  });
});
