import type { Appearance, Settings } from '../storage/index.ts';

/** Set by the deploy workflow, so the link always points to the repo the app was built from. */
const SOURCE_URL: string | undefined = import.meta.env.VITE_SOURCE_URL;

const APPEARANCES: { id: Appearance; name: string }[] = [
  { id: 'auto', name: 'Følg enheten' },
  { id: 'light', name: 'Lys' },
  { id: 'dark', name: 'Mørk' },
];

export function AboutPage({ settings, onChange }: { settings: Settings; onChange: (patch: Partial<Settings>) => void }) {
  return (
    <div className="page">
      <h1>Om appen</h1>
      <label className="field">
        <span>Utseende</span>
        <select value={settings.appearance} onChange={(event) => onChange({ appearance: event.target.value as Appearance })}>
          {APPEARANCES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>

      <h2>Puzzles fra Lichess</h2>
      <p>
        Alle puzzles kommer fra den åpne databasen til{' '}
        <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer">Lichess</a>, som er delt fritt med
        lisensen CC0. Takk til Lichess og alle som bidrar der. Appen er ikke laget av eller tilknyttet Lichess.
      </p>

      <h2>Lisens</h2>
      <p>
        Appen er fri programvare med lisensen{' '}
        <a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noreferrer">GPL-3.0</a>.
        {SOURCE_URL && <> <a href={SOURCE_URL} target="_blank" rel="noreferrer">Se kildekoden</a>.</>}
      </p>
      <p><a href="./licenses.md" target="_blank">Lisenser for biblioteker appen bruker</a></p>

      <h2>Personvern</h2>
      <p>Valgene dine lagres bare i denne nettleseren. Appen har ingen innlogging og sender ingen data om deg.</p>
    </div>
  );
}
