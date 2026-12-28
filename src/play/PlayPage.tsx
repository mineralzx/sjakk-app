import { useState } from 'react';
import { ClockIcon, ImportIcon } from '../app/icons.tsx';
import { go, href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { setCurrentGame, updateSettings, useData } from '../app/store.ts';
import { LinkCard, PageHeader } from '../app/ui.tsx';
import { PieceImage } from '../board/pieces.tsx';
import { getOpening } from '../openings/openings.ts';
import type { AppData } from '../storage/index.ts';
import { BotAvatar } from './BotAvatar.tsx';
import { BOTS, getBot, suggestBot } from './bots.ts';
import { newClock, TIME_CONTROLS, type TimeControlId } from './clock.ts';
import { importedTitle, resultAgainst } from './result.ts';

type ColorChoice = 'w' | 'b' | 'random';
const COLORS: { id: ColorChoice; name: string }[] = [
  { id: 'w', name: 'Hvit' },
  { id: 'random', name: 'Tilfeldig' },
  { id: 'b', name: 'Svart' },
];

/** Starts games. With an opening, the bot plays into its lines. */
export function PlayPage({ openingId, lineId }: { openingId?: string; lineId?: string }) {
  const { ratings, currentGame, games, imports, settings } = useData();
  const opening = openingId ? getOpening(openingId) : undefined;
  const suggested = suggestBot(ratings.bots.rating);
  const [botId, setBotId] = useState(suggested.id);
  const [color, setColor] = useState<ColorChoice>('random');
  const [line, setLine] = useState(lineId ?? '');
  const bot = getBot(botId);

  function start() {
    const side = opening ? opening.color : color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    play('start');
    setCurrentGame({
      botId, color: side, moves: [], helped: false, clock: newClock(settings.timeControl),
      ...(opening && { practice: { opening: opening.id, line: line || null } }),
    });
    go('spill', 'parti');
  }

  return (
    <div className="page">
      {opening ? (
        <PageHeader
          title={`Spill ${opening.name}`} back={href('laer', 'apninger', opening.id)}
          lead={`Du har ${opening.color === 'w' ? 'hvit' : 'svart'}. Boten spiller trekkene i åpningen, og så fortsetter dere partiet derfra.`}
        />
      ) : <PageHeader title="Spill" lead="Velg en motstander. ELO-tallene er omtrentlige." />}
      {currentGame && (
        <LinkCard href={href('spill', 'parti')} icon={<PieceImage color={currentGame.color} type="N" />} title="Fortsett partiet">
          Mot {getBot(currentGame.botId).name}, trekk {Math.floor(currentGame.moves.length / 2) + 1}
        </LinkCard>
      )}
      {opening && (
        <label className="field">
          <span>Linje</span>
          <select value={line} onChange={(event) => setLine(event.target.value)}>
            <option value="">Boten velger</option>
            {opening.lines.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
          </select>
        </label>
      )}
      <div className="bot-grid" role="group" aria-label="Motstander">
        {BOTS.map((b) => (
          <button key={b.id} type="button" className="bot" aria-pressed={b.id === botId} onClick={() => setBotId(b.id)}>
            <BotAvatar bot={b} />
            <strong>{b.name}</strong>
            <span>ca. {b.rating}</span>
          </button>
        ))}
      </div>
      <section className="card">
        <h2>{bot.name} {bot.id === suggested.id && <span className="tag">Passer for deg</span>}</h2>
        <p>{bot.description}</p>
      </section>
      {!opening && (
        <div className="segmented" role="group" aria-label="Din farge">
          {COLORS.map(({ id, name }) => (
            <button key={id} type="button" aria-pressed={id === color} onClick={() => setColor(id)}>{name}</button>
          ))}
        </div>
      )}
      <label className="field">
        <span className="with-icon"><ClockIcon /> Tid til hver</span>
        <select value={settings.timeControl} onChange={(event) => updateSettings({ timeControl: event.target.value as TimeControlId })}>
          {TIME_CONTROLS.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <button type="button" className="button primary wide" onClick={start}>
        {currentGame ? `Start nytt parti mot ${bot.name}` : `Spill mot ${bot.name}`}
      </button>
      {!opening && (
        <>
          <h2>Gransk partier</h2>
          <LinkCard href={href('spill', 'importer')} icon={<ImportIcon />} title="Hent inn et eget parti">
            Lim inn et parti fra Chess.com eller Lichess
          </LinkCard>
          <LatestGames games={games} imports={imports} />
        </>
      )}
    </div>
  );
}

const SHOWN = 6;

/** Bot games and pasted games together, the newest first. */
function LatestGames({ games, imports }: Pick<AppData, 'games' | 'imports'>) {
  const latest = [
    ...games.map(({ id, time, color, score, reason, botId }) => ({ id, time, color, title: resultAgainst(score, getBot(botId).name), text: reason })),
    ...imports.map((game) => ({ ...game, title: importedTitle(game), text: 'Hentet inn' })),
  ].sort((a, b) => b.time - a.time).slice(0, SHOWN);
  return latest.map(({ id, time, color, title, text }) => (
    <LinkCard key={id} href={href('spill', 'analyse', id)} icon={<PieceImage color={color} type="K" />} title={title}>
      {text} · {new Date(time).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}
    </LinkCard>
  ));
}
