import type { PuzzleResult } from '../adaptive/ratings.ts';
import { INTERVALS, type Review } from '../adaptive/repetition.ts';
import { BulbIcon, CheckIcon, CrownIcon, LearnIcon, OpeningIcon, PlayIcon, RepeatIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PieceImage } from '../board/pieces.tsx';
import { getEndgame } from '../endgames/endgames.ts';
import { getLine } from '../openings/openings.ts';
import { getBot } from '../play/bots.ts';
import { RESULT_TITLES } from '../play/result.ts';
import { THEMES } from '../puzzles/themes.ts';
import { sessionDaysIn, weekStart } from '../progress/week.ts';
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
  const { ratings, reviews, lessons, games, sessionDays, settings } = useData();
  const done = Object.values(puzzles);
  const solved = done.filter(({ result }) => result === 'solved').length;
  const difference = done.reduce((sum, puzzle) => sum + puzzle.difference, 0);
  const lessonCount = steps.filter(({ kind }) => kind === 'lesson').length;
  const days = streak(sessionDays);
  const daysThisWeek = sessionDaysIn(sessionDays, weekStart(Date.now())).filter(Boolean).length;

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
        {daysThisWeek === settings.weeklyGoal && <p><strong>Du nådde ukens mål!</strong></p>}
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
          if (step.kind === 'endgame') {
            return <li key={i}><CrownIcon /><strong>{getEndgame(step.endgame)?.name}</strong><span>Sluttspill øvd</span></li>;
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
      <Icon /><strong>{THEMES.find(({ id }) => puzzle.themes.includes(id))?.name ?? (puzzle.own ? 'Fra partiet ditt' : 'Puzzle')}</strong><span>{text}</span>
    </li>
  );
}

const DUE_NAMES: [kind: Review['kind'], one: string, many: string][] = [
  ['puzzle', 'puzzle', 'puzzles'], ['line', 'åpningslinje', 'åpningslinjer'], ['endgame', 'sluttspill', 'sluttspill'],
];

function tomorrowText(due: Review['kind'][]): string {
  const parts = DUE_NAMES.flatMap(([kind, one, many]) => {
    const count = due.filter((k) => k === kind).length;
    return count ? [`${count} ${count === 1 ? one : many}`] : [];
  });
  return parts.length ? `${new Intl.ListFormat('nb').format(parts)} er klar${due.length > 1 ? 'e' : ''} til repetisjon.` : 'Ingenting å repetere, men en ny økt venter på deg.';
}
