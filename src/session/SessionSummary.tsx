import type { PuzzleResult } from '../adaptive/ratings.ts';
import { INTERVALS } from '../adaptive/repetition.ts';
import { BulbIcon, CheckIcon, LearnIcon, OpeningIcon, PlayIcon, RepeatIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PieceImage } from '../board/pieces.tsx';
import { getLine } from '../openings/openings.ts';
import { getBot } from '../play/bots.ts';
import { RESULT_TITLES } from '../play/result.ts';
import { THEMES } from '../puzzles/themes.ts';
import { ratingNote } from '../puzzles/useTraining.ts';
import { dueTomorrow } from './plan.ts';
import type { PuzzleDone, Session } from './session.ts';
import { streak } from './streak.ts';

const RESULTS: Record<PuzzleResult, { text: string; Icon: typeof CheckIcon }> = {
  solved: { text: 'Løst', Icon: CheckIcon },
  solvedWithHint: { text: 'Løst med hint', Icon: BulbIcon },
  failed: { text: 'Kommer tilbake', Icon: RepeatIcon },
};

export function SessionSummary({ session: { steps, puzzles, skipped, startedAt } }: { session: Session }) {
  const { ratings, reviews, lessons, games, sessionDays } = useData();
  const done = Object.values(puzzles);
  const solved = done.filter(({ result }) => result === 'solved').length;
  const difference = done.reduce((sum, puzzle) => sum + puzzle.difference, 0);
  const lessonCount = steps.filter(({ kind }) => kind === 'lesson').length;
  const days = streak(sessionDays);

  return (
    <div className="page">
      <div className="hero session-hero">
        <span className="hero-mark" aria-hidden="true"><PieceImage color="w" type="N" /></span>
        <h1>Ferdig for i dag</h1>
        {done.length === 0 && lessonCount > 0 && (
          <div>
            <p className="hero-number">{lessonCount} {lessonCount === 1 ? 'leksjon' : 'leksjoner'}</p>
            <p>fullført</p>
          </div>
        )}
        {done.length > 0 && (
          <>
            <div>
              <p className="hero-number">{solved} av {done.length}</p>
              <p>{done.length === 1 ? 'puzzle' : 'puzzles'} løst på første forsøk</p>
            </div>
            <p>{ratingNote({ rating: Math.round(ratings.puzzles.rating), difference })}</p>
          </>
        )}
        {days > 1 && <p>{days} dager på rad</p>}
      </div>

      <section className="card">
        <h2>I morgen</h2>
        <p>{tomorrowText(dueTomorrow(reviews, Date.now()).map(({ kind }) => kind))}</p>
        {done.length > 0 && (
          <p className="note">Det du bommer på, kommer tilbake etter {INTERVALS.slice(0, -1).join(', ')} og {INTERVALS.at(-1)} dager.</p>
        )}
      </section>
      <a className="button primary wide" href={href()}>Til hjem</a>

      <h2>Dette gjorde du</h2>
      <ul className="session-list">
        {steps.map((step, i) => {
          if (skipped.includes(i)) return null;
          if (step.kind === 'position') return <li key={i}><PlayIcon /><strong>{step.position.title}</strong><span>Stilling spilt</span></li>;
          if (step.kind === 'game') {
            const game = games.findLast(({ time }) => time >= startedAt);
            return game && <li key={i}><PlayIcon /><strong>Parti mot {getBot(game.botId).name}</strong><span>{RESULT_TITLES[game.score]}</span></li>;
          }
          if (step.kind === 'lesson') {
            const result = lessons.find(({ id }) => id === step.lesson.id);
            return (
              <li key={i}>
                <LearnIcon /><strong>{step.lesson.title}</strong>
                <span>{result && result.tasks > 0 ? `${result.firstTry} av ${result.tasks} på første forsøk` : 'Leksjon'}</span>
              </li>
            );
          }
          if (step.kind === 'line') {
            return <li key={i}><OpeningIcon /><strong>{getLine(step.opening, step.line)?.opening.name}</strong><span>Åpning repetert</span></li>;
          }
          const puzzle = puzzles[i];
          return puzzle && <PuzzleRow key={i} {...puzzle} />;
        })}
      </ul>
    </div>
  );
}

function PuzzleRow({ puzzle, result }: PuzzleDone) {
  const { text, Icon } = RESULTS[result];
  return (
    <li data-result={result}>
      <Icon /><strong>{THEMES.find(({ id }) => puzzle.themes.includes(id))?.name ?? 'Puzzle'}</strong><span>{text}</span>
    </li>
  );
}

function tomorrowText(due: ('puzzle' | 'line')[]): string {
  const puzzles = due.filter((kind) => kind === 'puzzle').length;
  const lines = due.length - puzzles;
  const parts = [
    puzzles && `${puzzles} ${puzzles === 1 ? 'puzzle' : 'puzzles'}`,
    lines && `${lines} ${lines === 1 ? 'åpningslinje' : 'åpningslinjer'}`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(' og ')} er klar${due.length > 1 ? 'e' : ''} til repetisjon.` : 'Ingenting å repetere, men en ny økt venter på deg.';
}
