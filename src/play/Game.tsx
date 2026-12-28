import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { BulbIcon, FlagIcon, UndoIcon } from '../app/icons.tsx';
import { play as playSound } from '../app/sound.ts';
import { recordGame } from '../app/store.ts';
import { BoardLayout, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { getEngine } from '../engine/browser.ts';
import { getOpening } from '../openings/openings.ts';
import type { CurrentGame, GameRecord } from '../storage/index.ts';
import { BotAvatar } from './BotAvatar.tsx';
import { chooseBotMove, replay } from './bot-move.ts';
import { getBot } from './bots.ts';
import { formatTime, LOW_TIME, thinkingTime, timeoutEnd, type Side } from './clock.ts';
import { practiceMove, practiceStatus, type OpeningPractice } from './practice.ts';
import { gameEnd, RESULT_TITLES, scoreFor, type GameEnd } from './result.ts';
import { useClock } from './useClock.ts';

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
  const { botId, color, moves, helped, practice, clock } = current;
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

  /** The newest version of the game, for what happens later than the render: the bot's answer and the clock. */
  const latest = useRef(current);
  latest.current = current;
  const ended = useRef(false);
  const { stop, left } = useClock({
    clock, side: game.turn(), ply: moves.length,
    running: !over && !failed && moves.length > 1, // Both get to make their first move in peace.
    onPause: (next) => !ended.current && onChange({ ...latest.current, clock: next }),
    onTimeout: (side) => finish(timeoutEnd(game, side)),
  });

  function finish(result: GameEnd | null) {
    ended.current = true;
    onEnd(result);
  }

  function play(move: string) {
    onChange({ ...latest.current, clock: stop(true), moves: [...moves, move] });
  }

  useEffect(() => {
    if (!over) return;
    const timer = setTimeout(() => finish(end), 500); // Let the last move finish first.
    return () => clearTimeout(timer);
  }, [over]);

  useEffect(() => {
    if (!botsTurn) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const [move] = await Promise.all([
          (practice && practiceMove(practice, moves)) ?? getEngine().then((engine) => (cancelled ? '' : chooseBotMove(engine, bot, { fen, moves }))),
          // So the bot does not answer before the player has seen their own move.
          new Promise((resolve) => setTimeout(resolve, thinkingTime(clock?.left[game.turn()]))),
        ]);
        if (!cancelled) play(move);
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
    onChange({ ...current, clock: stop(false), helped: true, moves: moves.slice(0, botsTurn ? -1 : -2) });
  }

  async function showHint() {
    setSearching(true);
    try {
      // While the game follows the opening, its next move is the best hint.
      const best = (practice && practiceMove(practice, moves)) ?? (await (await getEngine()).search({ moves }, { depth: 13, movetime: 800 })).best;
      if (best) {
        setHint({ after: moves.length, move: best });
        onChange({ ...latest.current, helped: true });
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
        <>
          {left && <Clocks left={left} color={color} bot={bot.name} running={over || moves.length < 2 ? null : game.turn()} />}
          <Board
            fen={game.fen()} orientation={color} lastMove={last}
            marked={activeHint ? [activeHint.slice(0, 2), activeHint.slice(2, 4)] : []}
            onMove={over || botsTurn ? undefined : play}
          />
        </>
      }
      actions={exercise ? (
        <button type="button" className="button" onClick={() => finish(null)} disabled={over || !movesMade}>Avslutt her</button>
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
          {practice && !end && <PracticeNote practice={practice} moves={moves} color={color} />}
        </Status>
      )}
      <dialog ref={resign} aria-labelledby="resign-title">
        <h2 id="resign-title">Vil du gi opp?</h2>
        <p>Da vinner {bot.name}. Du kan granske partiet etterpå.</p>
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

/** Both clocks, the bot's first, like across the board. */
function Clocks({ left, color, bot, running }: { left: Record<Side, number>; color: Side; bot: string; running: Side | null }) {
  const other = color === 'w' ? 'b' : 'w';
  return (
    <dl className="clocks">
      {([[other, bot], [color, 'Du']] as const).map(([side, name]) => (
        <div key={side} className="clock" data-running={side === running || undefined} data-low={left[side] < LOW_TIME || undefined}>
          <dt>{name}</dt>
          <dd role="timer">{formatTime(left[side])}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Tells how the game compares with the opening the player practises. Quiet a few moves after it is over. */
function PracticeNote({ practice, moves, color }: { practice: OpeningPractice; moves: string[]; color: Side }) {
  const status = practiceStatus(practice, moves);
  const name = getOpening(practice.opening)?.name;
  if (status.kind === 'following') return <p className="note">Dere følger {name}. Trenger du hjelp til neste trekk, trykker du på Hint.</p>;
  if (status.ago > 2) return null;
  if (status.kind === 'finished') return <p><strong>Du kan linjen!</strong> Herfra er det ditt parti.</p>;
  return status.by === color
    ? <p>Der gikk du ut av åpningen. I linjen spiller du <strong>{status.expected}</strong>. Spill videre, eller angre.</p>
    : <p>Boten gikk ut av åpningen. Bruk det du har lært.</p>;
}

/** Saves a finished game against a bot, with the change in rating. */
export function saveGame({ botId, color, moves, helped }: CurrentGame, end: GameEnd): GameRecord {
  const score = scoreFor(end, color);
  playSound(score === 1 ? 'win' : score === 0 ? 'loss' : 'draw');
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
