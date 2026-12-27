import type { Ratings } from '../adaptive/ratings.ts';
import { href } from '../app/router.ts';
import { THEMES } from '../puzzles/themes.ts';

/** Above this the rating of a theme is mostly a guess. */
const UNSURE_DEVIATION = 130;
/** Themes this close to the player's level fill at most the whole width. */
const MIN_RANGE = 150;

/** How each theme lies compared to the player's own level, strongest first. */
export function ThemeStrengths({ ratings }: { ratings: Ratings }) {
  const level = Math.round(ratings.puzzles.rating);
  const themes = THEMES.flatMap(({ id, name }) => {
    const theme = ratings.themes[id];
    if (!theme) return [];
    const rating = Math.round(theme.rating);
    return [{ id, name, rating, difference: rating - level, unsure: theme.deviation > UNSURE_DEVIATION }];
  }).sort((a, b) => b.rating - a.rating);
  const untried = THEMES.filter(({ id }) => !ratings.themes[id]);
  if (themes.length === 0) return <p className="card">Når du har løst noen puzzles, ser du her hva du er god på og hva du bør øve mer på.</p>;

  const range = Math.max(MIN_RANGE, ...themes.map(({ difference }) => Math.abs(difference)));
  return (
    <div className="card strengths">
      <p className="strengths-level" aria-hidden="true"><span>Nivået ditt {level}</span></p>
      <ol>
        {themes.map(({ id, name, rating, difference, unsure }) => {
          const at = 50 + (50 * difference) / range;
          return (
            <li key={id}>
              <a href={href('puzzles', 'tema', id)} aria-label={`${name}: ${rating}, ${compare(difference)}${unsure ? ', usikkert' : ''}`}>
                <span>{name}</span>
                <span className="strengths-track">
                  <span className="strengths-stem" style={{ left: `${Math.min(50, at)}%`, width: `${Math.abs(at - 50)}%` }} />
                  <span className="chart-dot" data-unsure={unsure || undefined} style={{ left: `${at}%` }} />
                </span>
                <strong>{rating}</strong>
              </a>
            </li>
          );
        })}
      </ol>
      <p className="note">
        Trykk på et tema for å øve på det.
        {themes.some(({ unsure }) => unsure) && ' Åpen sirkel betyr få puzzles, så tallet er usikkert.'}
        {untried.length > 0 && ` Ikke prøvd ennå: ${untried.map(({ name }) => name).join(', ')}.`}
      </p>
    </div>
  );
}

const compare = (difference: number) =>
  difference === 0 ? 'likt med nivået ditt' : `${Math.abs(difference)} ${difference > 0 ? 'over' : 'under'} nivået ditt`;
