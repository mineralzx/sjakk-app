import { href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { updateSettings, useData } from '../app/store.ts';
import { PageHeader } from '../app/ui.tsx';
import type { Appearance, BoardColor, SoundLevel } from '../storage/index.ts';

/** Set by the deploy workflow, so the link always points to the repo the app was built from. */
const SOURCE_URL: string | undefined = import.meta.env.VITE_SOURCE_URL;

const APPEARANCES: { id: Appearance; name: string }[] = [
  { id: 'auto', name: 'Følg enheten' },
  { id: 'light', name: 'Lys' },
  { id: 'dark', name: 'Mørk' },
];

const BOARDS: { id: BoardColor; name: string }[] = [
  { id: 'hav', name: 'Hav' },
  { id: 'fiolett', name: 'Fiolett' },
  { id: 'korall', name: 'Korall' },
  { id: 'sol', name: 'Sol' },
];

const SOUND_LEVELS: { id: SoundLevel; name: string }[] = [
  { id: 'high', name: 'Vanlig' },
  { id: 'low', name: 'Lav' },
  { id: 'off', name: 'Av' },
];

export function AboutPage() {
  const { settings } = useData();

  function changeSound(sound: SoundLevel) {
    updateSettings({ sound });
    play('solved'); // To hear how loud it is.
  }

  return (
    <div className="page">
      <PageHeader title="Innstillinger" back={href()} />
      <fieldset className="field">
        <legend>Farge på brettet</legend>
        <div className="board-choices">
          {BOARDS.map(({ id, name }) => (
            <label key={id}>
              <input type="radio" name="board" checked={settings.board === id} onChange={() => updateSettings({ board: id })} />
              <span className="board-sample" data-board={id} aria-hidden="true" />
              {name}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="field">
        <span>Lyst eller mørkt</span>
        <select value={settings.appearance} onChange={(event) => updateSettings({ appearance: event.target.value as Appearance })}>
          {APPEARANCES.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="field">
        <span>Lyd</span>
        <select value={settings.sound} onChange={(event) => changeSound(event.target.value as SoundLevel)}>
          {SOUND_LEVELS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <p><a href={href('nivatest')}>Ta nivåtesten på nytt</a></p>

      <h2>Om appen</h2>
      <p>
        Alle puzzles kommer fra den åpne databasen til{' '}
        <a href="https://database.lichess.org/#puzzles" target="_blank" rel="noreferrer">Lichess</a>, som er delt fritt med
        lisensen CC0. Takk til Lichess og alle som bidrar der. Appen er ikke laget av eller tilknyttet Lichess.
      </p>
      <p>
        Bots og analyse bruker sjakkmotoren{' '}
        <a href="https://github.com/nmrugg/stockfish.js" target="_blank" rel="noreferrer">Stockfish</a>, som har lisensen GPL-3.0.{' '}
        <a href={`${import.meta.env.BASE_URL}stockfish/LICENSE.txt`} target="_blank">Les lisensen</a>.
      </p>
      <p>
        Appen er fri programvare med samme lisens,{' '}
        <a href="https://www.gnu.org/licenses/gpl-3.0.html" target="_blank" rel="noreferrer">GPL-3.0</a>.
        {SOURCE_URL && <> <a href={SOURCE_URL} target="_blank" rel="noreferrer">Se kildekoden</a>.</>}{' '}
        <a href={`${import.meta.env.BASE_URL}licenses.md`} target="_blank">Lisenser for andre biblioteker</a>.
      </p>
      <h2>Personvern</h2>
      <p>Fremgangen din lagres bare i denne nettleseren. Appen har ingen innlogging og sender ingen data om deg.</p>
      <p>Nettleseren kan slette det som er lagret. <a href={href('fremgang')}>Last ned en sikkerhetskopi</a> av og til.</p>
    </div>
  );
}
