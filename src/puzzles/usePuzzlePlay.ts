import { useEffect, useMemo, useRef, useState } from 'react';
import type { PuzzleResult } from '../adaptive/ratings.ts';
import { play } from '../app/sound.ts';
import { norwegianSan } from '../board/notation.ts';
import { expectedMove, isPlayersTurn, playOpponentMove, solutionLine, startPuzzle, tryMove } from './solver.ts';
import type { Puzzle } from './types.ts';

/** Time to look at the position before the opponent moves. */
const OPPONENT_DELAY_MS = 600;

/** How it ended. `solved` means the first try, without help. */
export type Outcome = 'solved' | 'solvedWithHint' | 'solvedWithMistakes' | 'shown';

/**
 * One puzzle from start to end. `onResult` is called once, as soon as the
 * result is clear: at the first mistake, not when the player is finished.
 * Use `key={puzzle.id}` on the component to start on a new puzzle.
 */
export function usePuzzlePlay(puzzle: Puzzle, onResult: (result: PuzzleResult) => void) {
  const [solver, setSolver] = useState(() => startPuzzle(puzzle));
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [usedHint, setUsedHint] = useState(false);
  const [wrongMove, setWrongMove] = useState<string | null>(null);
  const [madeMistake, setMadeMistake] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** Position in the solution while looking through it. Null: where the player ended. */
  const [reviewStep, setReviewStep] = useState<number | null>(null);
  const reported = useRef(false);

  function report(result: PuzzleResult) {
    if (reported.current) return;
    reported.current = true;
    onResult(result);
  }

  // The opponent's moves come by themselves.
  useEffect(() => {
    if (outcome || solver.solved || isPlayersTurn(solver)) return;
    const timer = setTimeout(() => setSolver(playOpponentMove(solver)), OPPONENT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [outcome, solver]);

  function move(uci: string) {
    const attempt = tryMove(solver, uci);
    if (attempt.result === 'illegal') return;
    if (attempt.result === 'wrong') {
      play('wrong');
      setMadeMistake(true);
      setWrongMove(norwegianSan(attempt.move.san));
      report('failed');
      return;
    }
    play(attempt.state.solved ? 'solved' : 'right');
    setSolver(attempt.state);
    setWrongMove(null);
    setHintLevel(0);
    if (attempt.state.solved) {
      setOutcome(madeMistake ? 'solvedWithMistakes' : usedHint ? 'solvedWithHint' : 'solved');
      report(usedHint ? 'solvedWithHint' : 'solved');
    }
  }

  function hint() {
    setHintLevel((current) => (current === 0 ? 1 : 2));
    setUsedHint(true);
    setWrongMove(null);
  }

  function showSolution() {
    setReviewStep(solver.played.length); // Start with the move the player was looking for.
    setOutcome('shown');
    report('failed');
  }

  // A solved puzzle shows the player's own moves: another mate, for example, is just as right.
  const line = useMemo(() => solutionLine(solver.solved ? { ...puzzle, moves: solver.played } : puzzle), [puzzle, solver.solved]);
  const expected = !outcome && isPlayersTurn(solver) ? expectedMove(solver) : null;

  return {
    puzzle, solver, outcome, wrongMove, madeMistake, line, reviewStep, setReviewStep, hintLevel,
    hintSquares: expected ? [expected.slice(0, 2), expected.slice(2, 4)].slice(0, hintLevel) : [],
    playersTurn: expected !== null,
    move, hint, showSolution,
  };
}
