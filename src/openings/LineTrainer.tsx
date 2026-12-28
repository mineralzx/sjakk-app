import { useEffect, useState } from 'react';
import { lineReviewId } from '../adaptive/repetition.ts';
import { BulbIcon, EyeIcon, PlayIcon, RepeatIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { recordLine, useData } from '../app/store.ts';
import { BoardLayout, ProgressBar, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { LineSteps, moveLabel } from './LineSteps.tsx';
import { inDays, lineStatus } from './schedule.ts';
import {
  exchanges, expectedStep, fenAt, isFinished, playMove, playOpponentMove, shownHelp, startFromMemory, startTraining, takeHint,
  type Step, type Training,
} from './training.ts';
import type { Opening, OpeningLine } from './types.ts';
import './openings.css';

/** Time to see your own move before the opponent answers. */
const OPPONENT_DELAY_MS = 800;

export interface LineTrainerProps {
  opening: Opening;
  line: OpeningLine;
  back: string;
  /** Called from the button on the last screen. The trainer saves the result itself. */
  onDone: () => void;
  doneLabel: string;
  /** Offers a game against a bot with this line afterwards. */
  canPlay?: boolean;
}

/** Use with a new `key` for every round. */
export function LineTrainer({ opening, line, back, onDone, doneLabel, canPlay }: LineTrainerProps) {
  const { reviews } = useData();
  const { color } = opening;
  const [training, setTraining] = useState(() =>
    startTraining(color, line, reviews.some(({ id }) => id === lineReviewId(opening.id, line.id))));
  const { steps, phase, ply } = training;
  /** The move shown on the last screen. */
  const [step, setStep] = useState(steps.length - 1);

  const expected = expectedStep(training);
  const help = shownHelp(training);
  const finished = isFinished(training);
  const done = finished && phase === 'memory';

  // The opponent's moves come by themselves.
  useEffect(() => {
    if (finished || expected) return;
    const timer = setTimeout(() => setTraining(playOpponentMove), OPPONENT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [finished, expected, training]);

  function move(uci: string) {
    const next = playMove(training, uci);
    if (next.misses > training.misses) play('wrong');
    else if (isFinished(next)) play('solved');
    setTraining(next);
    if (isFinished(next) && next.phase === 'memory') recordLine(opening.id, line.id, next.clean);
  }

  const shownPly = done ? step + 1 : ply;
  const ownMoves = steps.filter((s) => s.color === color).length;
  const ownPlayed = steps.slice(0, ply).filter((s) => s.color === color).length;

  return (
    <BoardLayout
      back={back} title={opening.name}
      aside={<ProgressBar value={ownPlayed} max={ownMoves} label="Trekkene dine i linjen" />}
      board={
        <Board
          fen={fenAt(steps, shownPly)} orientation={color} lastMove={steps[shownPly - 1]}
          marked={expected && help === 'piece' ? [expected.from] : []}
          arrows={expected && help === 'move' ? [{ from: expected.from, to: expected.to, tone: 'hint' }] : []}
          onMove={expected ? move : undefined}
        />
      }
      actions={
        done ? (
          <>
            {canPlay && <a className="button" href={href('spill', 'apning', opening.id, line.id)}><PlayIcon /> Spill mot en bot</a>}
            <button type="button" className="button primary" onClick={onDone}>{doneLabel}</button>
          </>
        ) : phase === 'learn' ? (
          <button type="button" className={finished ? 'button primary' : 'button'} onClick={() => setTraining(startFromMemory)}>
            Prøv uten pil
          </button>
        ) : (
          <button type="button" className="button" disabled={!expected || help === 'move'} onClick={() => setTraining(takeHint)}>
            <BulbIcon /> {training.hint === 0 ? 'Hint' : 'Mer hint'}
          </button>
        )
      }
    >
      {done ? (
        <>
          <Result clean={training.clean} status={lineStatus(reviews, opening.id, line.id, Date.now())} />
          <LineSteps steps={steps} step={step} onStep={setStep} color={color} />
        </>
      ) : (
        <div className="trainer">
          {finished ? <Status tone="good" title="Det var hele linjen"><p>Spill den en gang til, uten pil.</p></Status>
            : <Prompt training={training} expected={expected} />}
          <Explanations training={training} line={line} />
        </div>
      )}
    </BoardLayout>
  );
}

function Prompt({ training, expected }: { training: Training; expected: Step | null }) {
  const { color, phase, wrong, hint } = training;
  const turn = (side: 'w' | 'b') => <span className={`turn turn-${side}`} />;
  if (!expected) return <Status icon={turn(color === 'w' ? 'b' : 'w')} title="Motstanderen flytter …" />;
  const shown = shownHelp(training) === 'move';
  if (wrong && shown && phase === 'memory') {
    return (
      <Status icon={<EyeIcon />} title={`Trekket er ${expected.san}`}>
        <p>{wrong} er ikke med i denne linjen. Følg pilen for å gå videre.</p>
      </Status>
    );
  }
  if (wrong) {
    return (
      <Status tone="bad" title={`${wrong} er ikke trekket her`}>
        <p>{shown ? 'Denne linjen går en annen vei. Følg pilen.' : 'Det kan være et greit trekk, men denne linjen går en annen vei. Prøv igjen.'}</p>
      </Status>
    );
  }
  if (hint === 1) return <Status icon={<BulbIcon />} title="Flytt brikken som er markert" />;
  if (shown) return <Status icon={hint ? <BulbIcon /> : turn(color)} title={`Spill ${expected.san}`} />;
  return <Status icon={turn(color)} title="Hva spiller du her?" />;
}

/** The last moves with reasons, the newest pair on top. Before the player's first move: what the line is about. */
function Explanations({ training, line }: { training: Training; line: OpeningLine }) {
  const pairs = exchanges(training);
  const started = pairs.some(([first]) => first!.color === training.color);
  return (
    <div className="explanations" aria-live="polite">
      {!started && (
        <div className="line-intro">
          <h2>{line.name}</h2>
          <p>{line.text}</p>
          {training.phase === 'learn' && <p className="meta">Følg pilene og les hvorfor. Etterpå spiller du linjen uten hjelp.</p>}
        </div>
      )}
      {pairs.slice(-2).reverse().map((pair) => (
        <ul key={pair[0]!.fen}>
          {pair.map((step) => (
            <li key={step.fen}>
              <span className={`turn turn-${step.color}`} />
              <p><strong>{moveLabel(step)}</strong> {step.why}</p>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

function Result({ clean, status }: { clean: boolean; status: ReturnType<typeof lineStatus> }) {
  const next = status.kind === 'waiting' && `Den kommer tilbake ${inDays(status.days)}.`;
  return clean ? (
    <Status tone="good" title="Hele linjen uten feil"><p>{next}</p></Status>
  ) : (
    <Status icon={<RepeatIcon />} title="Du kom deg gjennom"><p>Linjen sitter ikke helt ennå. {next}</p></Status>
  );
}
