import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BulbIcon, FlagIcon, UndoIcon } from '../app/icons.tsx';
import { play } from '../app/sound.ts';
import { recordGame } from '../app/store.ts';
import { BoardLayout, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { getEngine } from '../engine/browser.ts';
import type { CurrentGame, GameRecord } from '../storage/index.ts';
import { BotAvatar } from './BotAvatar.tsx';
import { chooseBotMove, replay } from './bot-move.ts';
import { getBot } from './bots.ts';
import { gameEnd, RESULT_TITLES, scoreFor, type GameEnd } from './result.ts';

/** So the bot does not answer before the player has seen their own move. */
const MIN_THINKING_MS = 700;

interface GameProps {
  current: CurrentGame;
  back: string;
  /** For playing on from a position: the player makes this many moves. Without help, and not rated. */
  exercise?: { fen: string; moves: number };
  onChange: (next: CurrentGame) => void;
  /** Null when an exercise stops before the game is decided. */
  onEnd: (end: GameEnd | null) => void;
}

/** A game against a bot. */
export function Game({ current, back, exercise, onChange, onEnd }: GameProps) {
  const { botId, color, moves, helped } = current;
  const bot = getBot(botId);
  const [hint, setHint] = useState<{ after: number; move: string } | null>(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const resign = useRef<HTMLDialogElement>(null);

  const fen = exercise?.fen;
  const game = useMemo(() => replay({ fen, moves }), [fen, moves]);
  const end = gameEnd(game);
  const movesMade = game.history({ verbose: true }).filter((move) => move.color === color).length;
  const over = Boolean(end) || (exercise !== undefined && movesMade >= exercise.moves);
  const botsTurn = !over && game.turn() !== color;
  const last = game.history({ verbose: true }).at(-1);

  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => onEnd(end), 500); // Let the last move finish first.
    return () => clearTimeout(timer);
  }, [over]);

  useEffect(() => {
    if (!botsTurn) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const [move] = await Promise.all([
          getEngine().then((engine) => (cancelled ? '' : chooseBotMove(engine, bot, { fen, moves }))),
          new Promise((resolve) => setTimeout(resolve, MIN_THINKING_MS)),
        ]);
        if (!cancelled) onChange({ ...current, moves: [...moves, move] });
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
    onChange({ ...current, helped: true, moves: moves.slice(0, botsTurn ? -1 : -2) });
  }

  async function showHint() {
    setSearching(true);
    try {
      const { best } = await (await getEngine()).search({ moves }, { depth: 13, movetime: 800 });
      if (best) {
        setHint({ after: moves.length, move: best });
        onChange({ ...current, helped: true });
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
      back={back} title={bot.name}
      aside={<><span className="tag">{exercise ? `Trekk ${Math.min(movesMade + 1, exercise.moves)} av ${exercise.moves}` : `ca. ${bot.rating}`}</span><BotAvatar bot={bot} /></>}
      board={
        <Board
          fen={game.fen()} orientation={color} lastMove={last}
          marked={activeHint ? [activeHint.slice(0, 2), activeHint.slice(2, 4)] : []}
          onMove={over || botsTurn ? undefined : (move) => onChange({ ...current, moves: [...moves, move] })}
        />
      }
      actions={exercise ? (
        <button type="button" className="button" onClick={() => onEnd(null)} disabled={over || !movesMade}>Avslutt her</button>
      ) : (
        <>
          <button type="button" className="button" onClick={undo} disabled={!canUndo || Boolean(end)}><UndoIcon /> Angre</button>
          <button type="button" className="button" onClick={showHint} disabled={botsTurn || Boolean(end) || searching || Boolean(activeHint)}>
            <BulbIcon /> {searching ? 'Tenker …' : 'Hint'}
          </button>
          <button type="button" className="button icon-button" aria-label="Gi opp" onClick={() => resign.current?.showModal()} disabled={Boolean(end)}>
            <FlagIcon />
          </button>
        </>
      )}
    >
      {failed ? (
        <Status tone="bad" title="Sjakkmotoren startet ikke">
          <p>Sjekk at du har nett. Partiet er lagret.</p>
          <button type="button" className="button" onClick={() => { setFailed(false); setAttempt((n) => n + 1); }}>Prøv igjen</button>
        </Status>
      ) : (
        <Status
          icon={activeHint ? <BulbIcon /> : <span className={`turn turn-${game.turn()}`} />}
          title={end ? end.reason : over ? 'Ferdig' : botsTurn ? `${bot.name} tenker …` : activeHint ? 'Prøv trekket som er markert' : 'Din tur'}
        >
          <p>
            {last && last.color !== color && `${bot.name} spilte ${norwegianSan(last.san)}. `}
            {!last && !botsTurn && `Du spiller ${color === 'w' ? 'hvit' : 'svart'} og begynner. `}
            {game.isCheck() && !end && (botsTurn ? 'Sjakk! ' : 'Du står i sjakk. ')}
            {helped && 'Partiet teller ikke på ratingen, siden du har fått hjelp.'}
          </p>
        </Status>
      )}
      <dialog ref={resign} aria-labelledby="resign-title">
        <h2 id="resign-title">Vil du gi opp?</h2>
        <p>Da vinner {bot.name}. Du kan granske partiet etterpå.</p>
        <div className="row">
          <button type="button" className="button" onClick={() => resign.current?.close()}>Spill videre</button>
          <button type="button" className="button primary" onClick={() => onEnd({ winner: color === 'w' ? 'b' : 'w', reason: 'Du ga opp' })}>
            Gi opp
          </button>
        </div>
      </dialog>
    </BoardLayout>
  );
}

/** Saves a finished game against a bot, with the change in rating. */
export function saveGame({ botId, color, moves, helped }: CurrentGame, end: GameEnd): GameRecord {
  const score = scoreFor(end, color);
  play(score === 1 ? 'win' : score === 0 ? 'loss' : 'draw');
  return recordGame({ botId, botRating: getBot(botId).rating, color, score, reason: end.reason, moves, rated: !helped });
}

/** The result, with the way on to the review. */
export function FinishedGame({ record, back, review, next }: {
  record: GameRecord;
  back: string;
  review: ReactNode;
  next: ReactNode;
}) {
  const bot = getBot(record.botId);
  const game = useMemo(() => replay(record), [record]);
  return (
    <BoardLayout
      back={back} title={bot.name} aside={<BotAvatar bot={bot} />}
      board={<Board fen={game.fen()} orientation={record.color} lastMove={game.history({ verbose: true }).at(-1)} />}
      actions={<>{next}{review}</>}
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
