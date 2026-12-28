import { Chess } from 'chess.js';
import { describe, expect, it } from 'vitest';
import { bestScore, chanceLoss, clearLoss, replay, scoreAfter, selfPlay } from '../../scripts/content-checks.ts';
import { withEngine } from '../../scripts/node-engine.ts';
import type { Engine } from '../engine/engine.ts';
import { winChance } from '../engine/uci.ts';
import { THEMES } from '../puzzles/themes.ts';
import { COURSES, LESSONS } from './courses.ts';
import type { FindTask, Lesson, PlayTask } from './types.ts';

// Checks one course: npx vitest run src/lessons/content.test.ts -t "Taktikk"

const SQUARE = /^[a-h][1-8]$/;
const hasText = (text: string | undefined) => expect(text?.trim().length ?? 0, 'missing text').toBeGreaterThan(5);

it('has unique lesson ids', () => {
  expect(new Set(LESSONS.map(({ id }) => id)).size).toBe(LESSONS.length);
});

describe.concurrent.each(COURSES.map((course) => [course.title, course] as const))('%s', (_, course) => {
  it('has lessons', () => expect(course.lessons.length).toBeGreaterThan(0));

  describe.each(course.lessons.map((lesson) => [lesson.id, lesson] as const))('%s', (id, lesson: Lesson) => {
    it('is complete', () => {
      expect(id).toMatch(/^[a-z0-9-]+$/);
      expect(lesson.title).not.toBe('');
      [lesson.summary, lesson.example.text, ...lesson.recap].forEach(hasText);
      expect(lesson.level).toBeGreaterThanOrEqual(300);
      if (lesson.theme) expect(THEMES.map((theme) => theme.id)).toContain(lesson.theme);
      expect(lesson.intro.length).toBeGreaterThan(0);
      expect(lesson.tasks.length).toBeGreaterThanOrEqual(3);
      expect(lesson.tasks.length).toBeLessThanOrEqual(5);
      expect(lesson.recap.length).toBeGreaterThanOrEqual(2);
      for (const step of lesson.intro) {
        hasText(step.text);
        new Chess(step.fen);
        step.marked?.forEach((square) => expect(square).toMatch(SQUARE));
        step.arrows?.forEach((arrow) => expect(arrow).toMatch(/^[a-h][1-8][a-h][1-8]$/));
      }
    });

    it('has a sound example', async () => {
      const { fen, moves, check } = lesson.example;
      const { fens } = replay(fen, moves.map(({ move }) => move));
      expect(moves.length).toBeGreaterThan(0);
      moves.forEach(({ text }) => hasText(text));
      if (check === 'rule') return;
      await withEngine(async (engine) => {
        for (const [ply, { move, mistake }] of moves.entries()) {
          if (ply % 2 === 1 || mistake) continue;
          const best = await bestScore(engine, fens[ply]!);
          const loss = chanceLoss(best.score, await scoreAfter(engine, fens[ply]!, move));
          expect(loss, `${move} in ${fens[ply]}, best is ${best.move}`).toBeLessThanOrEqual(7);
        }
      });
    }, 60_000);

    it.each(lesson.tasks.map((task, i) => [i + 1, task] as const))('task %i is sound', async (_, task) => {
      [task.prompt, task.hint, task.explanation].forEach(hasText);
      task.marked?.forEach((square) => expect(square).toMatch(SQUARE));
      expect(new Chess(task.fen).isGameOver()).toBe(false);
      await withEngine((engine) => (task.kind === 'find' ? checkFind(engine, task) : checkPlay(engine, task)));
    }, 180_000);
  });
});

async function checkFind(engine: Engine, { fen, moves, also = [], check, wrong = {} }: FindTask) {
  expect(moves.length % 2, 'must end with the player').toBe(1);
  const { fens, end } = replay(fen, moves);
  for (const move of [...also, ...Object.keys(wrong)]) replay(fen, [move]);
  for (const [move, text] of Object.entries(wrong)) {
    hasText(text);
    expect([moves[0], ...also], 'listed as both right and wrong').not.toContain(move);
  }
  if (check === 'rule') return;

  if (check === 'mate') {
    expect(end.isCheckmate(), 'must end with mate').toBe(true);
    const inMoves = (moves.length + 1) / 2;
    if (inMoves === 1) return; // The app accepts every mate in one.
    const { lines } = await engine.search(fen, { depth: 16, lines: 6 });
    const mates = lines.filter(({ score }) => score.type === 'mate' && score.value > 0);
    expect(mates[0]?.score.value, 'the fastest mate').toBe(inMoves);
    const fastest = mates.filter(({ score }) => score.value === inMoves).map((line) => line.moves[0]);
    expect(fastest).toContain(moves[0]);
    expect([moves[0], ...also], 'list every move that mates as fast').toEqual(expect.arrayContaining(fastest));
    return;
  }

  for (let ply = 0; ply < moves.length; ply += 2) {
    const position = fens[ply]!;
    const right = ply === 0 ? [moves[0]!, ...also] : [moves[ply]!];
    const best = await bestScore(engine, position);
    for (const move of right) {
      const loss = chanceLoss(best.score, await scoreAfter(engine, position, move));
      expect(loss, `${move} in ${position}, best is ${best.move}`).toBeLessThanOrEqual(6);
    }
    if (check === 'good') continue;
    const { lines } = await engine.search(position, { depth: 13, lines: 5 });
    for (const { moves: [move], score } of lines) {
      if (right.includes(move!)) continue;
      expect(clearLoss(best.score, score), `${move} is also good in ${position}`).toBeGreaterThanOrEqual(7);
    }
  }
}

async function checkPlay(engine: Engine, { fen, goal, maxMoves }: PlayTask) {
  const player = fen.split(' ')[1];
  const { score } = await bestScore(engine, fen, 18);
  if (goal === 'draw') {
    expect(Math.abs(winChance(score) - 50), 'must be a draw').toBeLessThanOrEqual(15);
    const end = await selfPlay(engine, fen, maxMoves, () => false);
    expect(end.isCheckmate(), 'the player must be able to hold').toBe(false);
    return;
  }
  expect(winChance(score), 'must be won').toBeGreaterThanOrEqual(85);
  if (goal === 'mate') {
    const end = await selfPlay(engine, fen, maxMoves, () => false);
    expect(end.isCheckmate() && end.turn() !== player, `the engine must mate within ${maxMoves} moves`).toBe(true);
    return;
  }
  let promoted = false;
  await selfPlay(engine, fen, maxMoves, (game, move) => {
    if (move.color !== player || !move.promotion) return false;
    promoted = !game.moves({ verbose: true }).some(({ to }) => to === move.to);
    return promoted;
  });
  expect(promoted, `the engine must promote within ${maxMoves} moves`).toBe(true);
}
