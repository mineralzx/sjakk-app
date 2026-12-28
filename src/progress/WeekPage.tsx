import { useEffect, useState } from 'react';
import { CheckIcon, TargetIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { dayKey, updateSettings, useData } from '../app/store.ts';
import { LinkCard, PageHeader, Status } from '../app/ui.tsx';
import { getTheme } from '../puzzles/themes.ts';
import './progress.css';
import { GOALS, hasNewReport, isEmpty, suggestedGoal, weekReport, weekStart, type ThemeScore, type WeekReport } from './week.ts';

const DAYS = ['mandag', 'tirsdag', 'onsdag', 'torsdag', 'fredag', 'lørdag', 'søndag'];

/** How the week went, what to practise, and the goal for the next one. */
export function WeekPage() {
  const data = useData();
  const { weeklyGoal } = data.settings;
  const [now] = useState(() => Date.now());
  const [isLast, setIsLast] = useState(() => hasNewReport(data, now));
  const last = weekStart(now, -1);
  useEffect(() => {
    if (isLast) updateSettings({ reportSeen: dayKey(last) });
  }, [isLast]);

  const start = isLast ? last : weekStart(now);
  const report = weekReport(data, start);
  const done = report.days.filter(Boolean).length;
  const suggestion = suggestedGoal(weeklyGoal, done);
  return (
    <div className="page">
      <PageHeader title="Ukesrapport" lead={period(start)} back={href('fremgang')} />
      <div className="segmented" role="group" aria-label="Uke">
        <button type="button" aria-pressed={!isLast} onClick={() => setIsLast(false)}>Denne uken</button>
        <button type="button" aria-pressed={isLast} onClick={() => setIsLast(true)}>Forrige uke</button>
      </div>
      <section className="hero">
        <p className="hero-number">{done} av {weeklyGoal}</p>
        <p>{done >= weeklyGoal ? 'dager med økt. Målet er nådd!' : 'dager med økt'}</p>
        <ul className="week-days">
          {report.days.map((finished, i) => (
            <li key={DAYS[i]} data-done={finished || undefined} aria-label={`${DAYS[i]}: ${finished ? 'økt fullført' : 'ingen økt'}`}>
              <span aria-hidden="true">{finished ? <CheckIcon /> : null}</span>
              <span aria-hidden="true">{DAYS[i]!.slice(0, 2)}</span>
            </li>
          ))}
        </ul>
      </section>

      {isEmpty(report) ? <p>{isLast ? 'Du brukte ikke appen forrige uke.' : 'Uken har akkurat begynt. Ta dagens økt, så fylles rapporten ut.'}</p> : <Figures report={report} />}

      <h2>{isLast ? 'Mål fremover' : 'Målet ditt'}</h2>
      {isLast && suggestion !== weeklyGoal && (
        <Status title={done >= weeklyGoal ? 'Du er klar for litt mer' : 'Litt lavere mål er lettere å nå'}>
          <p>{done >= weeklyGoal ? `Hva med ${suggestion} dager denne uken?` : `Prøv ${suggestion} dager denne uken, og øk når det går av seg selv.`}</p>
          <button type="button" className="button" onClick={() => updateSettings({ weeklyGoal: suggestion })}>Sett målet til {suggestion} dager</button>
        </Status>
      )}
      <label className="field">
        <span>Dager med økt i uken</span>
        <select value={weeklyGoal} onChange={(event) => updateSettings({ weeklyGoal: Number(event.target.value) })}>
          {GOALS.map((goal) => <option key={goal} value={goal}>{goal} dager</option>)}
        </select>
      </label>
    </div>
  );
}

function Figures({ report: { solved, tried, change, games, lessons, best, weakest } }: { report: WeekReport }) {
  const played = games.won + games.drawn + games.lost;
  return (
    <>
      <dl className="week-figures">
        <div className="card"><dt>Puzzles på første forsøk</dt><dd>{tried ? `${solved} av ${tried}` : '–'}</dd></div>
        <div className="card"><dt>Rating i puzzles</dt><dd>{change === null ? '–' : change === 0 ? 'Uendret' : `${change > 0 ? '+' : '−'}${Math.abs(change)}`}</dd></div>
        <div className="card">
          <dt>Partier mot bots</dt>
          <dd>{played || '–'}{played > 0 && <small>{games.won} vunnet, {games.drawn} remis, {games.lost} tapt</small>}</dd>
        </div>
        <div className="card"><dt>Leksjoner</dt><dd>{lessons || '–'}</dd></div>
      </dl>
      {best && (
        <section className="card">
          <h2>Dette gikk bra</h2>
          <p><strong>{getTheme(best.theme).name}:</strong> {scoreText(best)}.</p>
        </section>
      )}
      {weakest && (
        <LinkCard href={href('puzzles', 'tema', weakest.theme)} icon={<TargetIcon />} title={`Øv på ${getTheme(weakest.theme).name.toLowerCase()}`}>
          Det var vanskeligst: {scoreText(weakest)}
        </LinkCard>
      )}
    </>
  );
}

const scoreText = ({ solved, tried }: ThemeScore) => `${solved} av ${tried} løst på første forsøk`;

/** '21.–27. desember', or '29. desember – 4. januar'. */
function period(start: number): string {
  const [from, to] = [new Date(start), new Date(weekStart(start, 1) - 1)];
  const format = (date: Date) => date.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' });
  return from.getMonth() === to.getMonth() ? `${from.getDate()}.–${format(to)}` : `${format(from)} – ${format(to)}`;
}
