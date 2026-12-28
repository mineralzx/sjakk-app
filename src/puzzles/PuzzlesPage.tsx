import { themeRating } from '../adaptive/ratings.ts';
import { dueReviews } from '../adaptive/repetition.ts';
import { FlameIcon, RepeatIcon, TargetIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader } from '../app/ui.tsx';
import { THEMES } from './themes.ts';

export function PuzzlesPage() {
  const { ratings, reviews, records } = useData();
  const due = dueReviews(reviews, Date.now()).filter(({ kind }) => kind === 'puzzle').length;
  return (
    <div className="page">
      <PageHeader title="Puzzles" lead={`Ratingen din er ${Math.round(ratings.puzzles.rating)}. Oppgavene følger den.`} />
      <a className="feature" href={href('puzzles', 'anbefalt')}>
        <span className="link-card-icon"><TargetIcon /></span>
        <span>
          <strong>Anbefalt for deg</strong>
          <span>Mest på ditt nivå, litt ekstra av det du bør øve på.</span>
        </span>
      </a>
      <LinkCard href={href('puzzles', 'repeter')} icon={<RepeatIcon />} title="Repeter feil" badge={due || undefined}>
        {due ? `${due} ${due === 1 ? 'puzzle er klar' : 'puzzles er klare'} i dag` : 'Ingenting å repetere i dag'}
      </LinkCard>
      <LinkCard href={href('puzzles', 'rekke')} icon={<FlameIcon />} title="Puzzle-rekke">
        {records.puzzleStreak ? `Rekorden din er ${records.puzzleStreak} på rad` : 'Hvor mange klarer du på rad?'}
      </LinkCard>
      <h2>Velg tema</h2>
      <ul className="theme-grid">
        {THEMES.map(({ id, name }) => (
          <li key={id}>
            <a href={href('puzzles', 'tema', id)}>
              <strong>{name}</strong>
              <span>{ratings.themes[id] ? Math.round(themeRating(ratings, id).rating) : 'Ikke prøvd'}</span>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
