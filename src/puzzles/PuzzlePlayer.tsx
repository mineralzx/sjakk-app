import { useEffect, type ReactNode } from 'react';
import type { PuzzleResult } from '../adaptive/ratings.ts';
import { BulbIcon, EyeIcon } from '../app/icons.tsx';
import { BoardLayout, MoveStepper, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { playerColor } from './solver.ts';
import { THEMES } from './themes.ts';
import type { Puzzle } from './types.ts';
import { usePuzzlePlay, type Outcome } from './usePuzzlePlay.ts';

const TITLES: Record<Outcome, string> = {
  solved: 'Riktig!',
  solvedWithHint: 'Løst med hint',
  solvedWithMistakes: 'Løst etter flere forsøk',
  shown: 'Her er løsningen',
};

/** Time to see the answer in the level test before the next puzzle. */
const TEST_PAUSE_MS = 1100;

interface PuzzlePlayerProps {
  puzzle: Puzzle;
  back: string;
  title: string;
  aside?: ReactNode;
  /** In a test there are no hints and no solution, only what this says about the answer and then the next puzzle. */
  test?: { right: string; wrong: string };
  onResult: (result: PuzzleResult) => void;
  onNext: () => void;
  nextLabel?: string;
  /** Shown with the solution, for example the change in rating. */
  note?: ReactNode;
}

/** Use with `key={puzzle.id}`. */
export function PuzzlePlayer({ puzzle, back, title, aside, test, onResult, onNext, nextLabel = 'Neste puzzle', note }: PuzzlePlayerProps) {
  const game = usePuzzlePlay(puzzle, onResult);
  const { solver, outcome, line, reviewStep } = game;
  const color = playerColor(puzzle);
  const testOver = Boolean(test && (outcome || game.madeMistake));

  useEffect(() => {
    if (!testOver) return;
    const timer = setTimeout(onNext, TEST_PAUSE_MS);
    return () => clearTimeout(timer);
  }, [testOver, onNext]);

  const review = outcome && !test && reviewStep !== null ? line[reviewStep] : undefined;
  const board = (
    <Board
      fen={review?.fen ?? solver.fen}
      orientation={color}
      lastMove={review?.move ?? solver.lastMove}
      marked={game.hintSquares}
      onMove={game.playersTurn && !testOver ? game.move : undefined}
    />
  );

  if (test) {
    return (
      <BoardLayout
        back={back} title={title} aside={aside} board={board}
        actions={
          <button
            type="button" className="button" disabled={testOver || !game.playersTurn}
            onClick={() => {
              onResult('failed');
              onNext();
            }}
          >
            Vet ikke
          </button>
        }
      >
        {outcome ? <Status tone="good" title="Riktig!"><p>{test.right}</p></Status>
          : game.madeMistake ? <Status tone="bad" title="Ikke helt"><p>{test.wrong}</p></Status>
          : <Prompt game={game} color={color} />}
      </BoardLayout>
    );
  }

  return (
    <BoardLayout
      back={back} title={title} aside={aside} board={board}
      actions={
        outcome ? (
          <button type="button" className="button primary" onClick={onNext}>{nextLabel}</button>
        ) : (
          <>
            <button type="button" className="button" onClick={game.hint} disabled={!game.playersTurn || game.hintLevel === 2}>
              <BulbIcon /> {game.hintLevel === 0 ? 'Hint' : 'Mer hint'}
            </button>
            <button type="button" className="button" onClick={game.showSolution} disabled={!game.playersTurn}>
              <EyeIcon /> Vis løsning
            </button>
          </>
        )
      }
    >
      {outcome ? (
        <>
          <MoveStepper
            moves={line.map(({ move }) => norwegianSan(move.san))}
            step={reviewStep ?? line.length - 1} onStep={game.setReviewStep}
          />
          <Explanation puzzle={puzzle} outcome={outcome} note={note} />
        </>
      ) : <Prompt game={game} color={color} />}
    </BoardLayout>
  );
}

function Explanation({ puzzle, outcome, note }: { puzzle: Puzzle; outcome: Outcome; note?: ReactNode }) {
  // THEMES goes from specific to general, so the first match says the most.
  const themes = THEMES.filter(({ id }) => puzzle.themes.includes(id));
  const shown = outcome === 'shown';
  return (
    <Status tone={shown ? 'neutral' : 'good'} icon={shown ? <EyeIcon /> : undefined} title={TITLES[outcome]}>
      {themes.length > 0 && <p><strong>{themes.map(({ name }) => name).join(' · ')}.</strong> {themes[0]!.explanation}</p>}
      {puzzle.own ? (
        <p>Dette er fra partiet ditt mot {puzzle.own.opponent}. Da spilte du {norwegianSan(puzzle.own.played)}.</p>
      ) : (
        <p className="meta">
          {note && <>{note} · </>}Vanskelighetsgrad {puzzle.rating} ·{' '}
          <a href={`https://lichess.org/training/${puzzle.id}`} target="_blank" rel="noreferrer">Se på Lichess</a>
        </p>
      )}
    </Status>
  );
}

function Prompt({ game, color }: { game: ReturnType<typeof usePuzzlePlay>; color: 'w' | 'b' }) {
  if (game.wrongMove) {
    return (
      <Status tone="bad" title={`${game.wrongMove} er ikke trekket`}>
        <p>Prøv igjen, få et hint eller se løsningen.</p>
      </Status>
    );
  }
  if (game.hintLevel > 0) {
    const first = game.hintLevel === 1;
    return (
      <Status icon={<BulbIcon />} title={first ? 'Flytt brikken som er markert' : 'Flytt den til det andre markerte feltet'}>
        <p>{first ? 'Hvor bør den stå?' : 'Se hva trekket truer.'}</p>
      </Status>
    );
  }
  if (game.solver.played.length > 1 && game.playersTurn) {
    return <Status tone="good" title="Riktig, fortsett"><p>Finn det beste trekket.</p></Status>;
  }
  const inCheck = game.solver.lastMove?.san.includes('+');
  const find = game.puzzle.own ? 'Finn et bedre trekk enn du spilte da.' : 'Finn det beste trekket.';
  return (
    <Status icon={<span className={`turn turn-${color}`} />} title={`Du spiller ${color === 'w' ? 'hvit' : 'svart'}`}>
      <p>{!game.playersTurn ? 'Motstanderen flytter …' : inCheck ? `Du står i sjakk. ${find}` : find}</p>
    </Status>
  );
}
