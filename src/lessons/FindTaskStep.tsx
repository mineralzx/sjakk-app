import { useEffect, useState } from 'react';
import { BulbIcon, EyeIcon } from '../app/icons.tsx';
import { play } from '../app/sound.ts';
import { BoardLayout, MoveStepper, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import {
  expectedMove, isPlayersTurn, playMoves, playReply, startFind, tryMove, turnOf, type FindState, type WrongMove,
} from './task.ts';
import { TaskPrompt, type TaskStepProps } from './TaskPrompt.tsx';
import type { FindTask } from './types.ts';

/** Time to look at the position before the opponent moves. */
const REPLY_DELAY_MS = 600;

/** Use with a `key` for each task. */
export function FindTaskStep({ task, label, frame, onFinish, onNext, nextLabel }: TaskStepProps<FindTask>) {
  const [state, setState] = useState(() => startFind(task));
  const [wrong, setWrong] = useState<WrongMove | null>(null);
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [madeMistake, setMadeMistake] = useState(false);
  const [usedHint, setUsedHint] = useState(false);
  const [shown, setShown] = useState(false);
  /** Position in the line while looking through it afterwards. Null: the end. */
  const [reviewStep, setReviewStep] = useState<number | null>(null);

  const { played, solved } = state;
  const over = solved || shown;
  const playersTurn = !over && isPlayersTurn(state);

  useEffect(() => {
    if (over || isPlayersTurn(state)) return;
    const timer = setTimeout(() => setState(playReply(state)), REPLY_DELAY_MS);
    return () => clearTimeout(timer);
  }, [over, state]);

  function move(uci: string) {
    const attempt = tryMove(state, uci);
    if ('wrong' in attempt) {
      play('wrong');
      setWrong(attempt.wrong);
      setMadeMistake(true);
      return;
    }
    play(attempt.right.solved ? 'solved' : 'right');
    setState(attempt.right);
    setWrong(null);
    setHintLevel(0);
    if (attempt.right.solved) onFinish(!madeMistake && !usedHint);
  }

  function hint() {
    setHintLevel(hintLevel === 0 ? 1 : 2);
    setUsedHint(true);
    setWrong(null);
  }

  function showSolution() {
    setReviewStep(played.length); // Start with the move the player was looking for.
    setShown(true);
    onFinish(false);
  }

  const line = shown ? playMoves(task.fen, task.moves) : played;
  const visible = over ? line[reviewStep ?? line.length - 1] : played.at(-1);
  const next = playersTurn && hintLevel === 2 ? expectedMove(state) : null;
  const marked = next ? [next.slice(0, 2), next.slice(2, 4)] : played.length || over ? [] : task.marked;

  return (
    <BoardLayout
      {...frame}
      board={
        <Board
          fen={visible?.fen ?? task.fen} orientation={turnOf(task.fen)} lastMove={visible?.move} marked={marked}
          onMove={playersTurn ? move : undefined}
        />
      }
      actions={
        over ? (
          <button type="button" className="button primary" onClick={onNext}>{nextLabel}</button>
        ) : (
          <>
            <button type="button" className="button" onClick={hint} disabled={!playersTurn || hintLevel === 2}>
              <BulbIcon /> {hintLevel === 0 ? 'Hint' : 'Mer hint'}
            </button>
            <button type="button" className="button" onClick={showSolution} disabled={!playersTurn}>
              <EyeIcon /> Vis løsning
            </button>
          </>
        )
      }
    >
      {over ? (
        <>
          {line.length > 1 && (
            <MoveStepper
              moves={line.map(({ move }) => norwegianSan(move.san))}
              step={reviewStep ?? line.length - 1} onStep={setReviewStep}
            />
          )}
          <Status
            tone={shown ? 'neutral' : 'good'} icon={shown ? <EyeIcon /> : undefined}
            title={shown ? 'Her er løsningen' : madeMistake ? 'Løst etter flere forsøk' : usedHint ? 'Løst med hint' : 'Riktig!'}
          >
            <p>{!shown && otherMove(state)}{task.explanation}</p>
          </Status>
        </>
      ) : wrong ? (
        <>
          <Status tone={wrong.neutral ? 'neutral' : 'bad'} title={wrong.neutral ? `Ikke ${wrong.san} her` : `${wrong.san} er ikke løsningen`}>
            <p>{wrong.text} Prøv igjen.</p>
          </Status>
          <p className="note">{task.prompt}</p>
        </>
      ) : hintLevel > 0 ? (
        <>
          <Status icon={<BulbIcon />} title={hintLevel === 1 ? 'Hint' : 'Trekket er markert'}>
            <p>{task.hint}</p>
          </Status>
          <p className="note">{task.prompt}</p>
        </>
      ) : played.length ? (
        <>
          <Status tone="good" title="Riktig, fortsett">
            <p>{playersTurn ? `Motstanderen svarte ${norwegianSan(played.at(-1)!.move.san)}. Hva nå?` : 'Motstanderen flytter …'}</p>
          </Status>
          <p className="note">{task.prompt}</p>
        </>
      ) : (
        <TaskPrompt task={task} label={label} />
      )}
    </BoardLayout>
  );
}

/** The explanation is about the listed move, so say it when the player found another one. */
function otherMove({ task, played }: FindState): string {
  const listed = playMoves(task.fen, task.moves)[played.length - 1]!.move;
  const { move } = played.at(-1)!;
  return move.lan === listed.lan ? '' : `${norwegianSan(move.san)} er like riktig som ${norwegianSan(listed.san)}. `;
}
