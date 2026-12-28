import { useState } from 'react';
import { go, href } from '../app/router.ts';
import { play } from '../app/sound.ts';
import { setCurrentGame, useData } from '../app/store.ts';
import { LinkCard, PageHeader } from '../app/ui.tsx';
import { PieceImage } from '../board/pieces.tsx';
import { BotAvatar } from './BotAvatar.tsx';
import { BOTS, getBot, suggestBot } from './bots.ts';
import { RESULT_TITLES } from './result.ts';

type ColorChoice = 'w' | 'b' | 'random';
const COLORS: { id: ColorChoice; name: string }[] = [
  { id: 'w', name: 'Hvit' },
  { id: 'random', name: 'Tilfeldig' },
  { id: 'b', name: 'Svart' },
];

export function PlayPage() {
  const { ratings, currentGame, games } = useData();
  const suggested = suggestBot(ratings.bots.rating);
  const [botId, setBotId] = useState(suggested.id);
  const [color, setColor] = useState<ColorChoice>('random');
  const bot = getBot(botId);

  function start() {
    const side = color === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : color;
    play('start');
    setCurrentGame({ botId, color: side, moves: [], helped: false });
    go('spill', 'parti');
  }

  return (
    <div className="page">
      <PageHeader title="Spill" lead="Velg en motstander. ELO-tallene er omtrentlige." />
      {currentGame && (
        <LinkCard href={href('spill', 'parti')} icon={<PieceImage color={currentGame.color} type="N" />} title="Fortsett partiet">
          Mot {getBot(currentGame.botId).name}, trekk {Math.floor(currentGame.moves.length / 2) + 1}
        </LinkCard>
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
      <div className="segmented" role="group" aria-label="Din farge">
        {COLORS.map(({ id, name }) => (
          <button key={id} type="button" aria-pressed={id === color} onClick={() => setColor(id)}>{name}</button>
        ))}
      </div>
      <button type="button" className="button primary wide" onClick={start}>
        {currentGame ? `Start nytt parti mot ${bot.name}` : `Spill mot ${bot.name}`}
      </button>
      {games.length > 0 && (
        <>
          <h2>Siste partier</h2>
          <p>Trykk på et parti for å granske det med Stockfish.</p>
          {games.slice(-5).reverse().map((game) => (
            <LinkCard
              key={game.id} href={href('spill', 'analyse', game.id)} icon={<PieceImage color={game.color} type="K" />}
              title={`${RESULT_TITLES[game.score]} mot ${getBot(game.botId).name}`}
            >
              {game.reason} · {new Date(game.time).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}
            </LinkCard>
          ))}
        </>
      )}
    </div>
  );
}
