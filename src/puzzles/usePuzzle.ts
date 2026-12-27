import { useCallback, useEffect, useMemo, useState } from 'react';
import { norwegianSan } from '../board/notation.ts';
import { storage } from '../storage/index.ts';
import { nextPuzzle } from './load.ts';
import type { LevelId, ThemeChoice } from './pick.ts';
import { expectedMove, isPlayersTurn, playOpponentMove, solutionLine, startPuzzle, tryMove, type SolverState } from './solver.ts';

/** Time to look at the position before the opponent moves. */
const OPPONENT_DELAY_MS = 600;

/** How it went. `solved` means the first try, without help. */
export type Outcome = 'solved' | 'solvedWithHint' | 'solvedWithMistakes' | 'shown';

export type PuzzleStatus = 'loading' | 'error' | 'empty' | 'playing' | 'done';

export function usePuzzle(level: LevelId, theme: ThemeChoice) {
  const [status, setStatus] = useState<PuzzleStatus>('loading');
  const [solver, setSolver] = useState<SolverState | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [usedHint, setUsedHint] = useState(false);
  const [wrongMove, setWrongMove] = useState<string | null>(null);
  const [madeMistake, setMadeMistake] = useState(false);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  /** Position in the solution while looking through it. Null: where the player ended. */
  const [reviewStep, setReviewStep] = useState<number | null>(null);
  const [round, setRound] = useState(0);

  const next = useCallback(() => setRound((n) => n + 1), []);

  useEffect(() => {
    let cancelled = false;
    setStatus('loading');
    (async () => {
      try {
        const puzzle = await nextPuzzle(level, theme, await storage.getRecentPuzzleIds());
        if (cancelled) return;
        setSolver(puzzle && startPuzzle(puzzle));
        setHintLevel(0);
        setUsedHint(false);
        setWrongMove(null);
        setMadeMistake(false);
        setOutcome(null);
        setReviewStep(null);
        setStatus(puzzle ? 'playing' : 'empty');
      } catch (error) {
        console.error(error);
        if (!cancelled) setStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [level, theme, round]);

  // The opponent's moves come by themselves.
  useEffect(() => {
    if (status !== 'playing' || !solver || solver.solved || isPlayersTurn(solver)) return;
    const timer = setTimeout(() => setSolver(playOpponentMove(solver)), OPPONENT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [status, solver]);

  const finish = useCallback((id: string, result: Outcome) => {
    setOutcome(result);
    setStatus('done');
    void storage.addRecentPuzzleId(id);
  }, []);

  const move = useCallback(
    (uci: string) => {
      if (!solver) return;
      const attempt = tryMove(solver, uci);
      if (attempt.result === 'illegal') return;
      if (attempt.result === 'wrong') {
        setMadeMistake(true);
        setWrongMove(norwegianSan(attempt.move.san));
        return;
      }
      setSolver(attempt.state);
      setWrongMove(null);
      setHintLevel(0);
      if (attempt.state.solved) {
        finish(solver.puzzle.id, madeMistake ? 'solvedWithMistakes' : usedHint ? 'solvedWithHint' : 'solved');
      }
    },
    [solver, madeMistake, usedHint, finish],
  );

  const hint = useCallback(() => {
    setHintLevel((current) => (current === 0 ? 1 : 2));
    setUsedHint(true);
    setWrongMove(null);
  }, []);

  const showSolution = useCallback(() => {
    if (!solver) return;
    // Start with the move the player was looking for.
    setReviewStep(solver.played.length);
    finish(solver.puzzle.id, 'shown');
  }, [solver, finish]);

  const line = useMemo(() => (solver ? solutionLine(solver.puzzle) : []), [solver?.puzzle]);

  const expected = solver && isPlayersTurn(solver) ? expectedMove(solver) : null;
  const hintSquares = !expected || hintLevel === 0 ? [] : [expected.slice(0, 2), expected.slice(2, 4)].slice(0, hintLevel);

  return {
    status, solver, outcome, wrongMove, line, reviewStep, setReviewStep,
    hintLevel, hintSquares, playersTurn: expected !== null,
    move, hint, showSolution, next,
  };
}
