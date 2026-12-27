import { Chess } from 'chess.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BulbIcon, FlagIcon, UndoIcon } from '../app/icons.tsx';
import { go, href } from '../app/router.ts';
import { recordGame, setCurrentGame, useData } from '../app/store.ts';
import { BoardLayout, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { getEngine } from '../engine/browser.ts';
import type { CurrentGame, GameRecord } from '../storage/index.ts';
import { BotAvatar } from './BotAvatar.tsx';
import { chooseBotMove } from './bot-move.ts';
import { getBot } from './bots.ts';
import { gameEnd, RESULT_TITLES, scoreFor, type GameEnd } from './result.ts';

/** So the bot does not answer before the player has seen their own move. */
const MIN_THINKING_MS = 700;

export function GamePage() {
  const { currentGame } = useData();
  const [finished, setFinished] = useState<GameRecord | null>(null);
  useEffect(() => {
    if (!currentGame && !finished) go('spill');
  }, [currentGame, finished]);

  if (currentGame) return <Game current={currentGame} onFinish={setFinished} />;
  return finished && <FinishedGame record={finished} />;
}

function Game({ current, onFinish }: { current: CurrentGame; onFinish: (record: GameRecord) => void }) {
  const { botId, color, moves, helped } = current;
  const bot = getBot(botId);
  const [hint, setHint] = useState<{ after: number; move: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const resign = useRef<HTMLDialogElement>(null);

  const game = useMemo(() => {
    const chess = new Chess();
    for (const move of moves) chess.move(move);
    return chess;
  }, [moves]);
  const end = gameEnd(game);
  const botsTurn = !end && game.turn() !== color;
  const last = game.history({ verbose: true }).at(-1);

  const finish = (result: GameEnd) =>
    onFinish(recordGame({ botId, botRating: bot.rating, color, score: scoreFor(result, color), reason: result.reason, moves, rated: !helped }));

  useEffect(() => {
    if (!end) return;
    const timer = setTimeout(() => finish(end), 500); // Let the last move finish first.
    return () => clearTimeout(timer);
  }, [end?.reason]);

  useEffect(() => {
    if (!botsTurn) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const [move] = await Promise.all([
          getEngine().then((engine) => (cancelled ? '' : chooseBotMove(engine, bot, moves))),
          new Promise((resolve) => setTimeout(resolve, MIN_THINKING_MS)),
        ]);
        if (!cancelled) setCurrentGame({ ...current, moves: [...moves, move] });
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [moves, botsTurn, attempt]);

  function undo() {
    // Take back the bot's answer too, so it is the player's turn again.
    setCurrentGame({ ...current, helped: true, moves: moves.slice(0, botsTurn ? -1 : -2) });
  }

  async function showHint() {
    setSearching(true);
    try {
      const { best } = await (await getEngine()).search(moves, { depth: 13, movetime: 800 });
      if (best) {
        setHint({ after: moves.length, move: best });
        setCurrentGame({ ...current, helped: true });
      }
    } catch (error) {
      console.error(error);
      setFailed(true);
    } finally {
      setSearching(false);
    }
  }

  const activeHint = hint?.after === moves.length ? hint.move : null;
  const canUndo = moves.length > (color === 'w' ? 0 : 1);
  return (
    <BoardLayout
      back={href('spill')} title={bot.name} aside={<><span className="tag">ca. {bot.rating}</span><BotAvatar bot={bot} /></>}
      board={
        <Board
          fen={game.fen()} orientation={color} lastMove={last}
          marked={activeHint ? [activeHint.slice(0, 2), activeHint.slice(2, 4)] : []}
          onMove={end || botsTurn ? undefined : (move) => setCurrentGame({ ...current, moves: [...moves, move] })}
        />
      }
      actions={
        <>
          <button type="button" className="button" onClick={undo} disabled={!canUndo || Boolean(end)}><UndoIcon /> Angre</button>
          <button type="button" className="button" onClick={showHint} disabled={botsTurn || Boolean(end) || searching || Boolean(activeHint)}>
            <BulbIcon /> {searching ? 'Tenker …' : 'Hint'}
          </button>
          <button type="button" className="button icon-button" aria-label="Gi opp" onClick={() => resign.current?.showModal()} disabled={Boolean(end)}>
            <FlagIcon />
          </button>
        </>
      }
    >
      {failed ? (
        <Status tone="bad" title="Sjakkmotoren startet ikke">
          <p>Sjekk at du har nett. Partiet er lagret.</p>
          <button type="button" className="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>Prøv igjen</button>
        </Status>
      ) : (
        <Status
          icon={activeHint ? <BulbIcon /> : <span className={`turn turn-${game.turn()}`} />}
          title={end ? end.reason : botsTurn ? `${bot.name} tenker …` : activeHint ? 'Prøv trekket som er markert' : 'Din tur'}
        >
          <p>
            {last && last.color !== color && `${bot.name} spilte ${norwegianSan(last.san)}. `}
            {!last && 'Du spiller hvit og begynner. '}
            {game.isCheck() && !end && (botsTurn ? 'Sjakk! ' : 'Du står i sjakk. ')}
            {helped && 'Partiet teller ikke på ratingen, siden du har fått hjelp.'}
          </p>
        </Status>
      )}
      <dialog ref={resign} aria-labelledby="resign-title">
        <h2 id="resign-title">Vil du gi opp?</h2>
        <p>Da vinner {bot.name}. Du kan se feilene dine etterpå.</p>
        <div className="row">
          <button type="button" className="button" onClick={() => resign.current?.close()}>Spill videre</button>
          <button type="button" className="button primary" onClick={() => finish({ winner: color === 'w' ? 'b' : 'w', reason: 'Du ga opp' })}>
            Gi opp
          </button>
        </div>
      </dialog>
    </BoardLayout>
  );
}

function FinishedGame({ record }: { record: GameRecord }) {
  const bot = getBot(record.botId);
  const game = useMemo(() => {
    const chess = new Chess();
    for (const move of record.moves) chess.move(move);
    return chess;
  }, [record]);
  return (
    <BoardLayout
      back={href('spill')} title={bot.name} aside={<BotAvatar bot={bot} />}
      board={<Board fen={game.fen()} orientation={record.color} lastMove={game.history({ verbose: true }).at(-1)} />}
      actions={
        <>
          <a className="button" href={href('spill')}>Nytt parti</a>
          <a className="button primary" href={href('spill', 'analyse', record.id)}>Se feilene mine</a>
        </>
      }
    >
      <Status tone={record.score === 1 ? 'good' : 'neutral'} title={RESULT_TITLES[record.score]}>
        <p>
          {record.reason}.{' '}
          {record.rated ? `Ratingen din mot bots er nå ${record.ratingAfter}.` : 'Partiet teller ikke på ratingen, siden du fikk hjelp.'}
        </p>
      </Status>
    </BoardLayout>
  );
}
