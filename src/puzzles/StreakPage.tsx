import { useRef, useState } from 'react';
import type { PuzzleResult } from '../adaptive/ratings.ts';
import { FlameIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { getData, recordStreak, recordStreakPuzzle, useData } from '../app/store.ts';
import { BoardLayout, MoveStepper, PageHeader, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { findPuzzle } from './load.ts';
import { PuzzlePlayer } from './PuzzlePlayer.tsx';
import { playerColor, solutionLine } from './solver.ts';
import { streakTarget } from './streak.ts';
import type { Puzzle } from './types.ts';
import { seenPuzzles } from './useTraining.ts';

const TITLE = 'Puzzle-rekke';
const TEXTS = { right: 'Neste blir litt vanskeligere.', wrong: 'Der stoppet rekken.' };

interface Run {
  puzzle: Puzzle;
  solved: number;
  /** The record when the run started. */
  record: number;
  over: boolean;
}

/** As many puzzles as possible without a mistake. They start easy and get harder. */
export function StreakPage() {
  const { records } = useData();
  const [run, setRunState] = useState<Run | null>(null);
  // «Vet ikke» gives a result and moves on in the same click, before React renders again.
  const latest = useRef<Run | null>(null);
  const [failed, setFailed] = useState(false);
  function setRun(next: Run) {
    latest.current = next;
    setRunState(next);
  }

  async function serve(solved: number, record: number) {
    setFailed(false);
    try {
      const puzzle = await findPuzzle(streakTarget(getData().ratings.puzzles.rating, solved), 'all', seenPuzzles());
      setRun({ puzzle, solved, record, over: false });
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
  }
  const start = () => void serve(0, getData().records.puzzleStreak);

  function save(result: PuzzleResult) {
    const { puzzle, solved, ...rest } = latest.current!;
    const right = result === 'solved';
    recordStreakPuzzle(puzzle, right);
    if (right) recordStreak(solved + 1);
    setRun({ ...rest, puzzle, solved: solved + (right ? 1 : 0), over: !right });
  }

  function next() {
    const { over, solved, record } = latest.current!;
    if (!over) void serve(solved, record);
    else {
      if (solved > record) play('done');
      setShown(true);
    }
  }
  /** The player has seen that the answer was wrong. */
  const [shown, setShown] = useState(false);

  if (failed) {
    return (
      <div className="page">
        <PageHeader title={TITLE} back={href('puzzles')} />
        <Status tone="bad" title="Fikk ikke hentet puzzles"><p>Sjekk at du har nett, og prøv igjen.</p></Status>
        <button type="button" className="button primary" onClick={() => (run ? void serve(run.solved, run.record) : start())}>Prøv igjen</button>
      </div>
    );
  }
  if (run && shown) return <Result run={run} onAgain={() => { setShown(false); start(); }} />;
  if (run) {
    return (
      <PuzzlePlayer
        key={run.puzzle.id} test={TEXTS} puzzle={run.puzzle} back={href('puzzles')} title={TITLE}
        aside={<span className="tag streak-tag"><FlameIcon /> {run.solved}</span>} onResult={save} onNext={next}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title={TITLE} lead="Hvor mange klarer du på rad?" back={href('puzzles')} />
      <div className="hero">
        <p className="hero-number">{records.puzzleStreak}</p>
        <p>{records.puzzleStreak ? 'er rekorden din' : 'Du har ingen rekord ennå'}</p>
      </div>
      <p>
        De første er lette, og så blir de litt vanskeligere for hver du løser. Den første feilen stopper rekken.
        Du får ingen hint, og ratingen din står stille.
      </p>
      <button type="button" className="button primary wide" onClick={start}>Start</button>
    </div>
  );
}

/** How far it went, with the solution to the puzzle that stopped it. */
function Result({ run: { puzzle, solved, record }, onAgain }: { run: Run; onAgain: () => void }) {
  const line = solutionLine(puzzle);
  const [step, setStep] = useState(1);
  const { fen, move } = line[step]!;
  return (
    <BoardLayout
      back={href('puzzles')} title={TITLE} board={<Board fen={fen} orientation={playerColor(puzzle)} lastMove={move} />}
      actions={<button type="button" className="button primary" onClick={onAgain}>Prøv igjen</button>}
    >
      <Status tone={solved > record ? 'good' : 'neutral'} icon={<FlameIcon />} title={solved > record ? `Ny rekord: ${solved}!` : `Rekken ble ${solved}`}>
        <p>
          {solved > record ? (record > 0 ? `Den forrige var ${record}. ` : '') : `Rekorden din er ${record}. `}
          Her er løsningen på den siste. Den kommer tilbake til repetisjon i morgen.
        </p>
      </Status>
      <MoveStepper moves={line.map((s) => norwegianSan(s.move.san))} step={step} onStep={setStep} />
    </BoardLayout>
  );
}
