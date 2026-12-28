import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { checkPlay } from '../../scripts/content-checks.ts';
import { withEngine } from '../../scripts/node-engine.ts';
import { ENDGAMES, endgameTask, mirror } from './endgames.ts';

// Checks one endgame: npx vitest run src/endgames/content.test.ts -t "lucena"

it('has unique ids', () => {
  expect(new Set(ENDGAMES.map(({ id }) => id)).size).toBe(ENDGAMES.length);
});

describe.concurrent.each(ENDGAMES.map((endgame) => [endgame.id, endgame] as const))('%s', (id, endgame) => {
  it('is complete', () => {
    expect(id).toMatch(/^[a-z-]+$/);
    for (const text of [endgame.name, endgame.prompt, endgame.hint, endgame.explanation]) expect(text.length).toBeGreaterThan(5);
    expect(endgame.positions.length).toBeGreaterThanOrEqual(3);
    expect(new Set(endgame.positions).size).toBe(endgame.positions.length);
  });

  it.each(endgame.positions)('can be done from %s', async (fen) => {
    expect(new Chess(fen).isGameOver()).toBe(false);
    await withEngine((engine) => checkPlay(engine, { ...endgameTask(endgame), fen }));
  }, 180_000);
});

describe('endgameTask', () => {
  it('mirrors the board left to right', () => {
    expect(mirror('5K2/2k2P2/8/8/3R4/8/8/6r1 w - - 0 1')).toBe('2K5/2P2k2/8/8/4R3/8/8/1r6 w - - 0 1');
  });

  it('gives different positions, all legal', () => {
    for (const endgame of ENDGAMES) {
      const fens = new Set(Array.from({ length: 100 }, () => endgameTask(endgame).fen));
      expect(fens.size).toBeGreaterThan(endgame.positions.length);
      fens.forEach((fen) => new Chess(fen));
    }
  });
});
