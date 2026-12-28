import { useEffect, useMemo, useState } from 'react';
import { BackIcon, CheckIcon, PuzzleIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { recordLesson } from '../app/store.ts';
import { BoardLayout, LinkCard, ProgressBar, Status } from '../app/ui.tsx';
import { VideoLinks } from '../app/VideoLinks.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { getTheme } from '../puzzles/themes.ts';
import { FindTaskStep } from './FindTaskStep.tsx';
import './lessons.css';
import { PlayTaskStep } from './PlayTaskStep.tsx';
import { playMoves, turnOf, type PlayedMove } from './task.ts';
import type { TaskStepProps } from './TaskPrompt.tsx';
import type { ExampleMove, Lesson, LessonStep } from './types.ts';

export interface LessonPlayerProps {
  lesson: Lesson;
  back: string;
  /** Called from the button on the last screen. The player saves the result itself. */
  onDone: () => void;
  doneLabel: string;
}

/** Slides first (the explanation and the example), then the tasks, then the recap. Use with `key={lesson.id}`. */
export function LessonPlayer({ lesson, back, onDone, doneLabel }: LessonPlayerProps) {
  const slides = useMemo(() => lessonSlides(lesson), [lesson]);
  const [step, setStep] = useState(0);
  const [firstTry, setFirstTry] = useState(0);
  const { title, tasks } = lesson;

  useEffect(() => {
    // The board is at the top, and the player may have scrolled down to read.
    void window.scrollTo(0, 0);
  }, [step]);

  function finishTask(clean: boolean) {
    const solved = firstTry + (clean ? 1 : 0);
    setFirstTry(solved);
    if (step === slides.length + tasks.length - 1) recordLesson({ id: lesson.id, firstTry: solved, tasks: tasks.length });
  }

  const frame = {
    back, title,
    aside: (
      <div className="lesson-progress">
        <ProgressBar value={step} max={slides.length + tasks.length} label="Hvor langt du er kommet" />
      </div>
    ),
  };
  function next() {
    if (step === slides.length + tasks.length - 1) play('done');
    setStep(step + 1);
  }

  const slide = slides[step];
  if (slide) {
    return (
      <BoardLayout
        {...frame}
        board={
          <Board
            fen={slide.fen} orientation={slide.orientation ?? 'w'} lastMove={slide.lastMove} marked={slide.marked}
            arrows={slide.arrows?.map((arrow) => ({ from: arrow.slice(0, 2), to: arrow.slice(2, 4), tone: 'hint' }))}
          />
        }
        actions={
          <>
            <button type="button" className="button icon-button" aria-label="Forrige" disabled={step === 0} onClick={() => setStep(step - 1)}>
              <BackIcon />
            </button>
            <button type="button" className="button primary" onClick={next}>
              {step === slides.length - 1 ? 'Start oppgavene' : 'Neste'}
            </button>
          </>
        }
      >
        <Status
          tone={slide.mistake ? 'bad' : 'neutral'} title={slide.title}
          icon={slide.lastMove && !slide.mistake ? <span className={`turn turn-${slide.lastMove.color}`} /> : undefined}
        >
          <p className="lesson-text">{slide.text}</p>
        </Status>
      </BoardLayout>
    );
  }

  const number = step - slides.length + 1;
  const task = tasks[number - 1];
  if (task) {
    const props: Omit<TaskStepProps<never>, 'task'> = {
      label: `Oppgave ${number} av ${tasks.length}`, frame, onFinish: finishTask, onNext: next,
      nextLabel: number === tasks.length ? 'Se oppsummeringen' : 'Neste oppgave',
    };
    return task.kind === 'find' ? <FindTaskStep key={step} task={task} {...props} /> : <PlayTaskStep key={step} task={task} {...props} />;
  }

  const theme = lesson.theme && getTheme(lesson.theme);
  return (
    <div className="lesson-recap">
      <header className="board-bar">
        <a className="icon-link" href={back} aria-label="Tilbake"><BackIcon /></a>
        <h1>{title}</h1>
        <div className="board-aside">{frame.aside}</div>
      </header>
      <div className="hero" role="status">
        <p className="hero-number">{firstTry} av {tasks.length}</p>
        <p>
          {firstTry === tasks.length ? 'Alle oppgavene løst på første forsøk.' : 'oppgaver løst på første forsøk.'}
          {firstTry < tasks.length / 2 && ' Ta gjerne leksjonen en gang til en annen dag.'}
        </p>
      </div>
      <section className="card">
        <h2>Husk dette</h2>
        <ul className="check-list">{lesson.recap.map((point) => <li key={point}><CheckIcon /> <span>{point}</span></li>)}</ul>
      </section>
      {theme && (
        <LinkCard href={href('puzzles', 'tema', theme.id)} icon={<PuzzleIcon />} title={`Øv på ${theme.name.toLowerCase()}`}>
          Puzzles på ditt nivå
        </LinkCard>
      )}
      <VideoLinks id={lesson.id} />
      <div className="board-actions">
        <button type="button" className="button primary" onClick={onDone}>{doneLabel}</button>
      </div>
    </div>
  );
}

interface Slide extends LessonStep {
  title: string;
  lastMove?: PlayedMove['move'];
  mistake?: ExampleMove['mistake'];
}

function lessonSlides({ intro, example }: Lesson): Slide[] {
  const orientation = turnOf(example.fen);
  return [
    ...intro.map((step, i) => ({ ...step, title: intro.length > 1 ? `Forklaring ${i + 1} av ${intro.length}` : 'Forklaring' })),
    { title: 'Eksempel', text: example.text, fen: example.fen, orientation },
    ...playMoves(example.fen, example.moves.map(({ move }) => move)).map(({ move, fen }, i) => {
      const { text, mistake } = example.moves[i]!;
      const side = move.color === 'w' ? 'hvit' : 'svart';
      const title = mistake ? `Feil: ${side} spiller` : side === 'hvit' ? 'Hvit spiller' : 'Svart spiller';
      return { title: `${title} ${norwegianSan(move.san)}`, text, mistake, fen, orientation, lastMove: move };
    }),
  ];
}
