import { useState } from 'react';
import { FlagIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader, ProgressBar } from '../app/ui.tsx';
import { COURSES } from '../lessons/courses.ts';
import { getBot } from '../play/bots.ts';
import type { AppData, GameRecord } from '../storage/index.ts';
import { Backup } from './Backup.tsx';
import { ratingChange, ratingHistory } from './history.ts';
import { RatingChart } from './RatingChart.tsx';
import { ThemeStrengths } from './ThemeStrengths.tsx';
import './progress.css';

export function ProgressPage() {
  const data = useData();
  const { profile } = data.settings;
  return (
    <div className="page">
      <PageHeader title="Fremgang" />
      {!profile ? (
        <section className="card">
          <h2>Ingenting å vise ennå</h2>
          <p>Finn nivået ditt, så følger vi utviklingen her. Har du en kopi fra før, kan du hente den inn nedenfor.</p>
          <a className="button primary" href={href('nivatest')}>Finn nivået mitt</a>
        </section>
      ) : (
        <>
          <LinkCard href={href('fremgang', 'uke')} icon={<FlagIcon />} title="Ukesrapport">Ukens mål, hva som gikk bra, og hva du bør øve på</LinkCard>
          <Rating data={data} />
          <h2>Styrke per tema</h2>
          <ThemeStrengths ratings={data.ratings} />
          <Courses finished={data.lessons.map(({ id }) => id)} />
          <Games games={data.games} />
        </>
      )}
      <Backup />
    </div>
  );
}

const PERIOD = 30;

function Rating({ data: { ratings, attempts, games } }: { data: AppData }) {
  const [kind, setKind] = useState<'puzzles' | 'bots'>('puzzles');
  const rated = games.filter((game) => game.rated);
  const records = kind === 'puzzles' ? attempts : rated;
  const points = ratingHistory(records);
  const change = ratingChange(records, PERIOD, Date.now());
  const title = `Rating i ${kind === 'puzzles' ? 'puzzles' : 'partier'}`;
  return (
    <>
      {/* Two charts, not two curves in one: the numbers cannot be compared. */}
      {rated.length > 0 && (
        <div className="segmented" role="group" aria-label="Rating i">
          <button type="button" aria-pressed={kind === 'puzzles'} onClick={() => setKind('puzzles')}>Puzzles</button>
          <button type="button" aria-pressed={kind === 'bots'} onClick={() => setKind('bots')}>Partier</button>
        </div>
      )}
      <section className="card">
        <h2>{title}</h2>
        <p className="rating-now">
          <strong>{Math.round(ratings[kind].rating)}</strong>
          {change !== null && <span>{changeText(change)} siste {PERIOD} dager</span>}
        </p>
        {points.length > 0 && <RatingChart key={kind} points={points} name={title} />}
        {points.length === 0 ? <p className="note">Løs den første puzzlen, så starter kurven.</p>
          : points.length === 1 && <p className="note">Her starter kurven. Den vokser når du løser mer.</p>}
      </section>
    </>
  );
}

const changeText = (change: number) => (change === 0 ? 'Uendret' : `${change > 0 ? 'Opp' : 'Ned'} ${Math.abs(change)}`);

function Courses({ finished }: { finished: string[] }) {
  const courses = COURSES.filter(({ lessons }) => lessons.length > 0);
  if (courses.length === 0) return null;
  return (
    <>
      <h2>Leksjoner</h2>
      <a className="card courses" href={href('laer')}>
        {courses.map(({ id, title, lessons }) => {
          const done = lessons.filter((lesson) => finished.includes(lesson.id)).length;
          return (
            <span key={id}>
              <span>{title}</span>
              <ProgressBar value={done} max={lessons.length} label={title} />
              <span>{done} av {lessons.length}</span>
            </span>
          );
        })}
      </a>
    </>
  );
}

function Games({ games }: { games: GameRecord[] }) {
  const count = (score: GameRecord['score']) => games.filter((game) => game.score === score).length;
  const best = games.filter(({ score, rated }) => score === 1 && rated).sort((a, b) => b.botRating - a.botRating)[0];
  return (
    <>
      <h2>Partier mot bots</h2>
      {games.length === 0 ? (
        <p className="card">Du har ikke spilt noen partier ennå. <a href={href('spill')}>Velg en motstander</a></p>
      ) : (
        <section className="card">
          <dl className="game-figures">
            <div><dt>Seire</dt><dd>{count(1)}</dd></div>
            <div><dt>Remis</dt><dd>{count(0.5)}</dd></div>
            <div><dt>Tap</dt><dd>{count(0)}</dd></div>
          </dl>
          {best && <p className="note">Beste seier: {getBot(best.botId).name}, ca. {best.botRating}</p>}
        </section>
      )}
    </>
  );
}
