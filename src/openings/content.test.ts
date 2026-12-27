import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bestScore, chanceLoss, replay, scoreAfter } from '../../scripts/content-checks.ts';
import { startNodeEngine } from '../../scripts/node-engine.ts';
import type { Engine } from '../engine/engine.ts';
import { flip, winChance } from '../engine/uci.ts';
import { OPENINGS } from './openings.ts';

// Checks one opening: npx vitest run src/openings/content.test.ts -t "Italiensk"

const hasText = (text: string | undefined) => expect(text?.trim().length ?? 0, 'missing text').toBeGreaterThan(5);

let engine: Engine;
beforeAll(async () => {
  engine = await startNodeEngine();
});
afterAll(() => engine.close());

it('has unique ids', () => {
  expect(new Set(OPENINGS.map(({ id }) => id)).size).toBe(OPENINGS.length);
});

describe.each(OPENINGS.map((opening) => [opening.name, opening] as const))('%s', (_, opening) => {
  const { color, lines, traps, plans } = opening;
  const playerPly = color === 'w' ? 0 : 1;

  it('is complete', () => {
    [opening.summary, opening.idea, ...plans].forEach(hasText);
    expect(plans.length).toBeGreaterThanOrEqual(2);
    expect(lines.length).toBeGreaterThanOrEqual(3);
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(traps.length).toBeGreaterThanOrEqual(1);
    const ids = [...lines, ...traps].map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(id).toMatch(/^[a-z0-9-]+$/));
  });

  it('always has the same move in the same position', () => {
    const answers = new Map<string, string>();
    for (const { id, moves } of lines) {
      const { fens } = replay(undefined, moves.map(({ move }) => move));
      moves.forEach(({ move }, ply) => {
        if (ply % 2 !== playerPly) return;
        const position = fens[ply]!.split(' ').slice(0, 4).join(' ');
        expect(answers.get(position) ?? move, `${id}, ply ${ply + 1}`).toBe(move);
        answers.set(position, move);
      });
    }
  });

  it.each(lines.map((line, i) => [line.id, line, i] as const))('line %s is sound', async (_, { name, text, moves }, i) => {
    [name, text].forEach(hasText);
    expect(moves.length).toBeGreaterThanOrEqual(i === 0 ? 11 : 9);
    expect((moves.length - 1) % 2, 'must end with the player').toBe(playerPly);
    const { fens } = replay(undefined, moves.map(({ move }) => move));
    for (const [ply, { move, why }] of moves.entries()) {
      const own = ply % 2 === playerPly;
      if (own) hasText(why);
      const best = await bestScore(engine, fens[ply]!);
      const loss = chanceLoss(best.score, await scoreAfter(engine, fens[ply]!, move));
      expect(loss, `ply ${ply + 1}: ${move}, best is ${best.move}`).toBeLessThanOrEqual(own ? 7 : 14);
    }
  }, 120_000);

  it.each(traps.map((trap) => [trap.id, trap] as const))('trap %s works', async (_, { name, text, winner, moves }) => {
    [name, text].forEach(hasText);
    const { end } = replay(undefined, moves.map(({ move }) => move));
    moves.forEach(({ why }, ply) => (ply % 2 === 0) === (winner === 'w') && ply > 5 && hasText(why));
    if (end.isCheckmate()) {
      expect(end.turn()).not.toBe(winner);
      return;
    }
    const { score } = await bestScore(engine, end.fen(), 16);
    expect(winChance(end.turn() === winner ? score : flip(score)), 'the trap must win').toBeGreaterThanOrEqual(72);
  }, 60_000);
});
