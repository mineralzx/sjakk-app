import { useEffect, useMemo, useState } from 'react';
import { BulbIcon, RepeatIcon } from '../app/icons.tsx';
import { play as playSound } from '../app/sound.ts';
import { BoardLayout, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { getEngine } from '../engine/browser.ts';
import { defend, movesLeft, outOfReachEnd, playEnd, startGame, turnOf, type Defence } from './task.ts';
import { TaskPrompt, type TaskStepProps } from './TaskPrompt.tsx';
import type { PlayTask } from './types.ts';

/** So the opponent does not answer before the player has seen their own move. */
const MIN_THINKING_MS = 600;

/** Use with a `key` for each task. */
export function PlayTaskStep({ task, label, frame, onFinish, onNext, nextLabel }: TaskStepProps<PlayTask>) {
  const [moves, setMoves] = useState<string[]>([]);
  const [refutation, setRefutation] = useState<string | null>(null);
  /** The number of moves played when the player asked for the hint. */
  const [hintAt, setHintAt] = useState<number | null>(null);
  const [suggestion, setSuggestion] = useState<{ fen: string; move: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [restarted, setRestarted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const player = turnOf(task.fen);
  const game = useMemo(() => startGame(task.fen, moves), [task, moves]);
  const end = playEnd(task, game) ?? (refutation ? outOfReachEnd(task, game, refutation) : null);
  const thinking = !end && game.turn() !== player;
  const last = game.history({ verbose: true }).at(-1);
  const suggested = suggestion?.fen === game.fen() ? suggestion.move : null;

  const result = end && (end.won ? 'solved' : 'wrong');
  useEffect(() => {
    if (result) playSound(result);
  }, [result]);

  // Have the engine ready before the first move. If it fails, the search below says so.
  useEffect(() => {
    getEngine().catch(() => {});
  }, []);

  function play(uci: string) {
    const next = [...moves, uci];
    setMoves(next);
    if (playEnd(task, startGame(task.fen, next))?.won) onFinish(hintAt === null && !restarted);
  }

  function answer({ move, outOfReach }: Defence) {
    if (outOfReach) setRefutation(move);
    else play(move);
  }

  useEffect(() => {
    if (!thinking) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const [defence] = await Promise.all([
          getEngine().then((engine) => defend(engine, task, game.fen())),
          new Promise((resolve) => setTimeout(resolve, MIN_THINKING_MS)),
        ]);
        if (!cancelled) answer(defence);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [game, thinking, attempt]);

  function restart() {
    setMoves([]);
    setRefutation(null);
    setHintAt(null);
    setRestarted(true);
  }

  async function showMove() {
    setSearching(true);
    try {
      const { best } = await (await getEngine()).search(game.fen(), { depth: 16, movetime: 1500 });
      if (best) setSuggestion({ fen: game.fen(), move: best });
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setSearching(false);
    }
  }

  function skip() {
    onFinish(false);
    onNext();
  }

  const left = `${movesLeft(task, game)} trekk`;
  const showHint = hintAt === moves.length && !suggested;
  const refuted = refutation && { from: refutation.slice(0, 2), to: refutation.slice(2, 4), tone: 'bad' as const };

  return (
    <BoardLayout
      {...frame}
      board={
        <Board
          fen={game.fen()} orientation={player} lastMove={last} arrows={refuted ? [refuted] : []}
          marked={suggested ? [suggested.slice(0, 2), suggested.slice(2, 4)] : moves.length ? [] : task.marked}
          onMove={end || thinking ? undefined : play}
        />
      }
      actions={
        end?.won ? (
          <button type="button" className="button primary" onClick={onNext}>{nextLabel}</button>
        ) : failed ? (
          <>
            <button type="button" className="button" onClick={skip}>Hopp over</button>
            <button type="button" className="button primary" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Prøv igjen</button>
          </>
        ) : end ? (
          <>
            <button type="button" className="button" onClick={skip}>Hopp over</button>
            <button type="button" className="button primary" onClick={restart}>Prøv igjen</button>
          </>
        ) : (
          <>
            <button
              type="button" className="button" disabled={thinking || searching || Boolean(suggested)}
              onClick={() => { if (hintAt === null) setHintAt(moves.length); else void showMove(); }}
            >
              <BulbIcon /> {searching ? 'Tenker …' : hintAt === null ? 'Hint' : 'Vis et trekk'}
            </button>
            <button type="button" className="button" onClick={restart} disabled={!moves.length}>
              <RepeatIcon /> Start på nytt
            </button>
          </>
        )
      }
    >
      {failed ? (
        <Status tone="bad" title="Sjakkmotoren startet ikke">
          <p>Du trenger den som motstander her. Sjekk at du har nett.</p>
        </Status>
      ) : end ? (
        <Status tone={end.won ? 'good' : 'bad'} title={end.title}>
          <p>{end.text} {end.won && task.explanation}</p>
        </Status>
      ) : !moves.length && !showHint && !suggested ? (
        <TaskPrompt task={task} label={label}>
          <p className="note">{task.goal === 'draw' ? `Hold stillingen i ${left}.` : `Du får ${left}.`}</p>
        </TaskPrompt>
      ) : (
        <>
          <Status
            icon={showHint || suggested ? <BulbIcon /> : <span className={`turn turn-${game.turn()}`} />}
            title={
              thinking ? 'Motstanderen tenker …' : (
                <>
                  {suggested ? 'Trekket er markert' : showHint ? 'Hint' : 'Din tur'}{' '}
                  <span className="task-side">{task.goal === 'draw' ? `Hold i ${left}` : `${left} igjen`}</span>
                </>
              )
            }
          >
            <p>
              {showHint ? task.hint : last && `${last.color === player ? 'Du' : 'Motstanderen'} spilte ${norwegianSan(last.san)}.`}
              {game.isCheck() && !thinking && ' Du står i sjakk.'}
            </p>
          </Status>
          {hintAt !== null && !showHint && <p>{task.hint}</p>}
          <p className="note">{task.prompt}</p>
        </>
      )}
    </BoardLayout>
  );
}
