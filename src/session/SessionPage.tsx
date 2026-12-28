import { useEffect } from 'react';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PageHeader, Status } from '../app/ui.tsx';
import { EndgameTrainer } from '../endgames/EndgameTrainer.tsx';
import { getEndgame } from '../endgames/endgames.ts';
import { LessonPlayer } from '../lessons/LessonPlayer.tsx';
import { getLine } from '../openings/openings.ts';
import { LineTrainer } from '../openings/LineTrainer.tsx';
import { PuzzlePlayer } from '../puzzles/PuzzlePlayer.tsx';
import { ratingNote, repeatReason } from '../puzzles/useTraining.ts';
import type { SessionStep } from './plan.ts';
import { GameStep, PositionStep } from './PlaySteps.tsx';
import { isFinished, nextStep, openSession, retry, savePuzzle, skipNewPuzzles, useSession, type Session } from './session.ts';
import { SessionSummary } from './SessionSummary.tsx';
import './session.css';

const NEXT_LABELS: Record<SessionStep['kind'], string> = {
  review: 'Neste puzzle', new: 'Neste puzzle', line: 'Videre til åpningen', lesson: 'Videre til leksjonen',
  endgame: 'Videre til sluttspillet', position: 'Videre til stillingen', game: 'Videre til partiet',
};

export function SessionPage() {
  const { profile } = useData().settings;
  const session = useSession();
  useEffect(() => {
    if (profile) openSession();
  }, [profile]);

  const index = session?.index;
  useEffect(() => {
    void window.scrollTo(0, 0);
  }, [index]);

  if (!profile) {
    return (
      <div className="page">
        <PageHeader title="Dagens økt" lead="Vi må vite omtrent hvor god du er før vi kan sette sammen en økt." back={href()} />
        <a className="button primary" href={href('nivatest')}>Finn nivået mitt</a>
      </div>
    );
  }
  if (!session) return null;
  if (isFinished(session)) return <SessionSummary session={session} />;
  return (
    <>
      <StepBar session={session} />
      <Step key={session.index} session={session} />
    </>
  );
}

function StepBar({ session: { steps, index } }: { session: Session }) {
  return (
    <div
      className="session-steps" role="progressbar" aria-label="Dagens økt"
      aria-valuemin={0} aria-valuemax={steps.length} aria-valuenow={index} aria-valuetext={`Del ${index + 1} av ${steps.length}`}
    >
      {steps.map((_, i) => <span key={i} data-state={i < index ? 'done' : i === index ? 'now' : undefined} />)}
    </div>
  );
}

function Step({ session }: { session: Session }) {
  const { ratings } = useData();
  const { steps, index, puzzle, failed, puzzles } = session;
  const step = steps[index]!;
  const following = steps[index + 1];
  const nextLabel = !following ? 'Fullfør økten'
    : step.kind === 'lesson' ? 'Neste leksjon' : NEXT_LABELS[following.kind];
  const go = () => void nextStep();

  if (step.kind === 'lesson') {
    return <LessonPlayer key={step.lesson.id} lesson={step.lesson} back={href()} onDone={go} doneLabel={nextLabel} />;
  }
  if (step.kind === 'line') {
    const found = getLine(step.opening, step.line);
    return found ? <LineTrainer {...found} back={href()} onDone={go} doneLabel={nextLabel} /> : null;
  }
  if (step.kind === 'endgame') {
    const endgame = getEndgame(step.endgame);
    return endgame ? <EndgameTrainer endgame={endgame} back={href()} onDone={go} doneLabel={nextLabel} /> : null;
  }
  if (step.kind === 'position') return <PositionStep session={session} position={step.position} nextLabel={nextLabel} />;
  if (step.kind === 'game') return <GameStep session={session} nextLabel={nextLabel} />;
  if (puzzle) {
    const isPuzzle = ({ kind }: SessionStep) => kind === 'review' || kind === 'new';
    const number = steps.slice(0, index + 1).filter(isPuzzle).length;
    const done = puzzles[index];
    return (
      <PuzzlePlayer
        key={puzzle.id} puzzle={puzzle} back={href()} title={`Puzzle ${number} av ${steps.filter(isPuzzle).length}`}
        aside={<span className="tag">{step.kind === 'review' ? repeatReason(puzzle) : step.weak ? 'Noe du bør øve på' : 'På ditt nivå'}</span>}
        onResult={savePuzzle} onNext={go} nextLabel={nextLabel}
        note={done && ratingNote({ rating: Math.round(ratings.puzzles.rating), difference: done.difference })}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title="Dagens økt" back={href()} />
      {failed ? <LoadError session={session} /> : <p role="status">Henter puzzles …</p>}
    </div>
  );
}

function LoadError({ session: { steps, index, skipped } }: { session: Session }) {
  const rest = steps.slice(index).find(({ kind }) => kind !== 'new');
  const somethingDone = steps.some((_, i) => i < index && !skipped.includes(i));
  return (
    <>
      <Status tone="bad" title="Fikk ikke hentet puzzles"><p>Sjekk at du har nett, og prøv igjen.</p></Status>
      <div className="row">
        <button type="button" className="button primary" onClick={() => void retry()}>Prøv igjen</button>
        {(rest || somethingDone) && (
          <button type="button" className="button" onClick={() => void skipNewPuzzles()}>
            {rest ? NEXT_LABELS[rest.kind] : 'Avslutt økten'}
          </button>
        )}
      </div>
    </>
  );
}
