import { useState } from 'react';
import { BackIcon, BulbIcon, CheckIcon, CrossIcon, EyeIcon, FilterIcon, ForwardIcon } from '../app/icons.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import type { Settings } from '../storage/index.ts';
import { PuzzleFilter } from './PuzzleFilter.tsx';
import { getLevel } from './pick.ts';
import { playerColor } from './solver.ts';
import { getTheme, THEMES } from './themes.ts';
import { usePuzzle, type Outcome } from './usePuzzle.ts';

const OUTCOMES: Record<Outcome, { tone: 'good' | 'neutral'; title: string }> = {
  solved: { tone: 'good', title: 'Riktig!' },
  solvedWithHint: { tone: 'good', title: 'Løst med hint' },
  solvedWithMistakes: { tone: 'good', title: 'Løst etter flere forsøk' },
  shown: { tone: 'neutral', title: 'Her er løsningen' },
};

interface PuzzlePageProps {
  settings: Settings;
  onChange: (patch: Partial<Settings>) => void;
}

export function PuzzlePage({ settings, onChange }: PuzzlePageProps) {
  const { puzzleLevel, puzzleTheme } = settings;
  const [filterOpen, setFilterOpen] = useState(false);
  const game = usePuzzle(puzzleLevel, puzzleTheme);
  const { solver, status, line, reviewStep } = game;

  if (!solver) {
    return (
      <div className="page">
        {status === 'loading' && <p role="status">Henter puzzles …</p>}
        {status === 'empty' && <p role="status">Fant ingen puzzles med dette valget. Prøv et annet nivå eller tema.</p>}
        {status === 'error' && <LoadError onRetry={game.next} />}
        {status === 'empty' && <PuzzleFilter settings={settings} onSave={onChange} />}
      </div>
    );
  }

  const review = status === 'done' && reviewStep !== null ? line[reviewStep] : undefined;
  const color = playerColor(solver.puzzle);
  const step = reviewStep ?? line.length - 1;

  return (
    <div className="puzzle">
      <header className="puzzle-bar">
        <h1>Puzzles</h1>
        <button type="button" className="chip" onClick={() => setFilterOpen(true)}>
          <FilterIcon />
          {getLevel(puzzleLevel).name} · {puzzleTheme === 'all' ? 'Alle temaer' : getTheme(puzzleTheme).name}
        </button>
      </header>

      <div className="puzzle-board">
        <Board
          key={solver.puzzle.id}
          fen={review?.fen ?? solver.fen}
          orientation={color}
          lastMove={review?.move ?? solver.lastMove}
          marked={game.hintSquares}
          onMove={status === 'playing' && game.playersTurn ? game.move : undefined}
        />
      </div>

      <div className="puzzle-panel">
        {status === 'done' && (
          <div className="line">
            <button
              type="button" className="button icon-button" aria-label="Forrige trekk"
              disabled={step === 0} onClick={() => game.setReviewStep(step - 1)}
            >
              <BackIcon />
            </button>
            <ol>
              {line.map(({ move }, i) => (
                <li key={i}>
                  <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => game.setReviewStep(i)}>
                    {norwegianSan(move.san)}
                  </button>
                </li>
              ))}
            </ol>
            <button
              type="button" className="button icon-button" aria-label="Neste trekk"
              disabled={step === line.length - 1} onClick={() => game.setReviewStep(step + 1)}
            >
              <ForwardIcon />
            </button>
          </div>
        )}

        <div className="puzzle-status" role="status">
          <Status game={game} color={color} />
        </div>

        <div className="puzzle-actions">
          {status === 'done' || status === 'loading' ? (
            <button type="button" className="button primary" onClick={game.next} disabled={status === 'loading'}>
              Neste puzzle
            </button>
          ) : status === 'playing' ? (
            <>
              <button type="button" className="button" onClick={game.hint} disabled={!game.playersTurn || game.hintLevel === 2}>
                <BulbIcon /> {game.hintLevel === 0 ? 'Hint' : 'Mer hint'}
              </button>
              <button type="button" className="button" onClick={game.showSolution} disabled={!game.playersTurn}>
                <EyeIcon /> Vis løsning
              </button>
            </>
          ) : (
            <button type="button" className="button primary" onClick={game.next}>Prøv igjen</button>
          )}
        </div>
      </div>

      {filterOpen && (
        <PuzzleFilter
          settings={settings}
          onSave={(patch) => {
            onChange(patch);
            setFilterOpen(false);
          }}
          onClose={() => setFilterOpen(false)}
        />
      )}
    </div>
  );
}

function Status({ game, color }: { game: ReturnType<typeof usePuzzle>; color: 'w' | 'b' }) {
  const { status, solver, outcome } = game;
  if (status === 'error') return <p className="tone-bad"><CrossIcon /> Fikk ikke hentet neste puzzle. Sjekk nettet.</p>;
  if (status === 'empty') return <p>Ingen puzzles med dette valget. Velg et annet nivå eller tema.</p>;

  if (outcome && solver) {
    const { tone, title } = OUTCOMES[outcome];
    // THEMES goes from specific to general, so the first match says the most.
    const themes = THEMES.filter(({ id }) => solver.puzzle.themes.includes(id));
    return (
      <>
        <p className={`status-title tone-${tone}`}>{tone === 'good' ? <CheckIcon /> : <EyeIcon />} {title}</p>
        <p className="status-text">
          <strong>{themes.map(({ name }) => name).join(' · ')}.</strong> {themes[0]?.explanation}
        </p>
        <p className="status-meta">
          Vanskelighetsgrad {solver.puzzle.rating} ·{' '}
          <a href={`https://lichess.org/training/${solver.puzzle.id}`} target="_blank" rel="noreferrer">Se på Lichess</a>
        </p>
      </>
    );
  }

  if (game.wrongMove) {
    return (
      <>
        <p className="status-title tone-bad"><CrossIcon /> {game.wrongMove} er ikke trekket</p>
        <p className="status-text">Prøv igjen, få et hint eller se løsningen.</p>
      </>
    );
  }
  if (game.hintLevel > 0) {
    return (
      <>
        <p className="status-title"><BulbIcon /> {game.hintLevel === 1 ? 'Flytt brikken som er markert' : 'Flytt den til det andre markerte feltet'}</p>
        <p className="status-text">{game.hintLevel === 1 ? 'Hvor bør den stå?' : 'Se hva trekket truer.'}</p>
      </>
    );
  }

  const progress = solver && solver.played.length > 1;
  return (
    <>
      <p className="status-title">
        {progress && game.playersTurn ? <><CheckIcon /> Riktig, fortsett</> : <><span className={`turn turn-${color}`} /> Du spiller {color === 'w' ? 'hvit' : 'svart'}</>}
      </p>
      <p className="status-text">{game.playersTurn ? (solver?.lastMove?.san.includes('+') ? 'Du står i sjakk. Finn det beste trekket.' : 'Finn det beste trekket.') : 'Motstanderen flytter …'}</p>
    </>
  );
}

function LoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <div role="alert">
      <p className="tone-bad"><CrossIcon /> Fikk ikke hentet puzzles. Sjekk at du har nett.</p>
      <button type="button" className="button primary" onClick={onRetry}>Prøv igjen</button>
    </div>
  );
}
