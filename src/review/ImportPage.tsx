import { useState } from 'react';
import { go, href } from '../app/router.ts';
import { getData, importGame } from '../app/store.ts';
import { PageHeader, Status } from '../app/ui.tsx';
import type { ImportedGame } from '../storage/index.ts';
import { readPgn, type PastedGame } from './pgn.ts';

const nameOf = (game: Pick<ImportedGame, 'white' | 'black'>, color: 'w' | 'b') => (color === 'w' ? game.white : game.black);

/** Black when the player has been Black under this name before. Otherwise White, until they say something else. */
function guessColor(game: PastedGame, imports: ImportedGame[]): 'w' | 'b' {
  const known = new Set(imports.map((earlier) => nameOf(earlier, earlier.color)));
  return known.has(game.black) && !known.has(game.white) ? 'b' : 'w';
}

/** Takes in a game from another place, to be reviewed like the games against bots. */
export function ImportPage() {
  const [text, setText] = useState('');
  const [choice, setChoice] = useState<'w' | 'b' | null>(null);

  let game: PastedGame | null = null;
  let problem = '';
  if (text.trim()) {
    try {
      game = readPgn(text);
    } catch (error) {
      problem = (error as Error).message;
    }
  }
  const color = choice ?? (game && guessColor(game, getData().imports)) ?? 'w';

  return (
    <div className="page">
      <PageHeader title="Hent inn et parti" lead="Lim inn et parti du har spilt et annet sted, så går Stockfish gjennom det." back={href('spill')} />
      <label className="field">
        <span>Partiet som PGN</span>
        <textarea
          rows={7} value={text} placeholder={'1. e4 e5 2. Nf3 Nc6 …'} autoCapitalize="off" autoCorrect="off" spellCheck={false}
          onChange={(event) => { setText(event.target.value); setChoice(null); }}
        />
      </label>
      {problem && <Status tone="bad" title="Det gikk ikke"><p>{problem}</p></Status>}
      {game ? (
        <>
          <Status tone="good" title={`Fant partiet: ${Math.ceil(game.moves.length / 2)} trekk`} />
          <fieldset className="field">
            <legend>Hvem var du?</legend>
            <div className="segmented" role="group" aria-label="Hvem var du?">
              {(['w', 'b'] as const).map((side) => (
                <button key={side} type="button" aria-pressed={side === color} onClick={() => setChoice(side)}>
                  <span className={`turn turn-${side}`} /> <span className="player-name">{nameOf(game, side)}</span>
                </button>
              ))}
            </div>
          </fieldset>
          <button type="button" className="button primary wide" onClick={() => go('spill', 'analyse', importGame({ ...game, color }).id)}>
            Gransk partiet
          </button>
        </>
      ) : (
        <section className="card">
          <h2>Slik finner du PGN</h2>
          <ul className="plans">
            <li><strong>Chess.com:</strong> åpne partiet, trykk på Del og velg PGN. Kopier teksten.</li>
            <li><strong>Lichess:</strong> åpne partiet i analysen, finn «Del og eksporter» og kopier PGN-en.</li>
          </ul>
          <p className="note">Partiet lagres bare på denne enheten.</p>
        </section>
      )}
    </div>
  );
}
