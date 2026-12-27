import { describe, expect, it } from 'vitest';
import { firstReview, lineReviewId, type Review } from '../adaptive/repetition.ts';
import { OPENINGS } from './openings.ts';
import { countPractised, daysUntil, dueLines, inDays, lineStatus } from './schedule.ts';
import {
  exchanges, expectedStep, fenAt, isFinished, lineSteps, playMove, playOpponentMove, shownHelp, startFromMemory, startTraining, takeHint,
  type Training,
} from './training.ts';
import type { OpeningLine } from './types.ts';

const line: OpeningLine = {
  id: 'test', name: 'Test', text: 'Test',
  moves: [{ move: 'e2e4', why: 'Sentrum' }, { move: 'e7e5' }, { move: 'g1f3', why: 'Angriper e5' }, { move: 'b8c6', why: 'Dekker e5' }, { move: 'f1c4', why: 'Mot f7' }],
};
const blackLine: OpeningLine = { ...line, moves: line.moves.slice(0, 4) };

/** Plays the right moves until the line is over. */
function playOut(training: Training): Training {
  while (!isFinished(training)) {
    const expected = expectedStep(training);
    training = expected ? playMove(training, expected.uci) : playOpponentMove(training);
  }
  return training;
}

describe('a round through a line', () => {
  it('describes every move', () => {
    const steps = lineSteps(line.moves);
    expect(steps.map(({ number, color, san }) => `${number}${color} ${san}`)).toEqual(['1w e4', '1b e5', '2w Sf3', '2b Sc6', '3w Lc4']);
    expect(steps[2]).toMatchObject({ from: 'g1', to: 'f3', why: 'Angriper e5' });
    expect(fenAt(steps, 0)).toContain(' w KQkq - 0 1');
    expect(fenAt(steps, 1)).toBe(steps[0]!.fen);
  });

  it('shows every move the first time, and none when the line is practised', () => {
    expect(shownHelp(startTraining('w', line, false))).toBe('move');
    expect(shownHelp(startTraining('w', line, true))).toBe('none');
    const learnt = playOut(startTraining('w', line, false));
    expect(startFromMemory(learnt)).toEqual(startTraining('w', line, true));
  });

  it('takes turns, also when the player has black', () => {
    let training = startTraining('w', line, true);
    expect(playOpponentMove(training)).toBe(training);
    training = playMove(training, 'e2e4');
    expect(expectedStep(training)).toBeNull();
    expect(playMove(training, 'e7e5')).toBe(training);
    expect(expectedStep(playOpponentMove(training))?.san).toBe('Sf3');

    const black = startTraining('b', blackLine, true);
    expect(expectedStep(black)).toBeNull();
    expect(expectedStep(playOpponentMove(black))?.san).toBe('e5');
  });

  it('is clean only without mistakes and hints from memory', () => {
    const fresh = startTraining('w', line, true);
    expect(playOut(fresh)).toMatchObject({ ply: 5, clean: true });
    expect(playOut(takeHint(fresh)).clean).toBe(false);
    expect(playOut(playMove(fresh, 'd2d4')).clean).toBe(false);
    // Mistakes while learning are forgotten.
    expect(startFromMemory(playMove(startTraining('w', line, false), 'd2d4')).clean).toBe(true);
  });

  it('keeps the position after a wrong move, and shows the move after two', () => {
    const once = playMove(startTraining('w', line, true), 'b1c3');
    expect(once).toMatchObject({ ply: 0, wrong: 'Sc3', misses: 1 });
    expect(shownHelp(once)).toBe('none');
    const twice = playMove(once, 'd2d4');
    expect(shownHelp(twice)).toBe('move');
    expect(playMove(twice, 'e2e4')).toMatchObject({ ply: 1, wrong: null, misses: 0 });
  });

  it('hints at the piece first and then the move', () => {
    const first = takeHint(startTraining('w', line, true));
    expect(shownHelp(first)).toBe('piece');
    const second = takeHint(first);
    expect(shownHelp(second)).toBe('move');
    expect(takeHint(second)).toBe(second);
    expect(shownHelp(playOpponentMove(playMove(second, 'e2e4')))).toBe('none');
  });

  it('groups each of the player\'s moves with the answer', () => {
    const san = (training: Training) => exchanges(training).map((pair) => pair.map((step) => step.san));
    expect(san(startTraining('w', line, true))).toEqual([]);
    expect(san(playOut(startTraining('w', line, true)))).toEqual([['e4', 'e5'], ['Sf3', 'Sc6'], ['Lc4']]);
    expect(san(playOut(startTraining('b', blackLine, true)))).toEqual([['e4'], ['e5', 'Sf3'], ['Sc6']]);
  });
});

describe('when lines come back', () => {
  const evening = new Date(2026, 9, 24, 22).getTime();
  const review = (opening: string, id: string, due: number): Review => ({ id: lineReviewId(opening, id), kind: 'line', opening, line: id, step: 0, due });

  it('says if a line is new, waiting or due', () => {
    const reviews = [review('a', 'x', firstReview(evening).due)];
    expect(lineStatus(reviews, 'a', 'y', evening)).toEqual({ kind: 'new' });
    expect(lineStatus(reviews, 'a', 'x', evening)).toEqual({ kind: 'waiting', days: 1 });
    expect(lineStatus(reviews, 'a', 'x', firstReview(evening).due)).toEqual({ kind: 'due' });
  });

  it('counts days on the calendar, also when the clocks change', () => {
    expect(daysUntil(new Date(2026, 9, 26).getTime(), evening)).toBe(2);
    expect([0, 1, 3].map(inDays)).toEqual(['i dag', 'i morgen', 'om 3 dager']);
  });

  it('finds the due lines that still exist, oldest first', () => {
    const [first, second] = OPENINGS.flatMap((opening) => opening.lines.map((l) => [opening.id, l.id] as const));
    const reviews = [review(...first!, 200), review(...second!, 100), review('borte', 'x', 1), review(first![0], 'borte', 1)];
    expect(dueLines(reviews, 300).map(({ opening, line: l }) => [opening.id, l.id])).toEqual([second, first]);
    expect(dueLines(reviews, 150)).toHaveLength(1);
    expect(countPractised(reviews, OPENINGS).practised).toBe(2);
  });
});
