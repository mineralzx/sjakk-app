import { useState, type ReactNode } from 'react';
import { href } from '../app/router.ts';
import { play as playSound } from '../app/sound.ts';
import { setCurrentGame, useData } from '../app/store.ts';
import { BoardLayout, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { BotAvatar } from '../play/BotAvatar.tsx';
import { replay } from '../play/bot-move.ts';
import { getBot, suggestBot, type Bot } from '../play/bots.ts';
import { FinishedGame, Game, saveGame } from '../play/Game.tsx';
import { GOALS, POSITION_MOVES, type Position } from '../play/positions.ts';
import { resultText } from '../play/result.ts';
import type { Review } from '../review/analyse.ts';
import { winChances } from '../review/comment.ts';
import { GameReview } from '../review/GameReview.tsx';
import { nextStep, setPlay, skipStep, type Session } from './session.ts';

const go = () => void nextStep();

/** What is coming, before the player starts. It takes some time, so it can be skipped. */
function Intro({ title, bot, fen, color, heading, children, startLabel, onStart }: {
  title: string;
  bot: Bot;
  fen: string;
  color: 'w' | 'b';
  heading: string;
  children: ReactNode;
  startLabel: string;
  onStart: () => void;
}) {
  return (
    <BoardLayout
      back={href()} title={title} aside={<BotAvatar bot={bot} />} board={<Board fen={fen} orientation={color} />}
      actions={
        <>
          <button type="button" className="button" onClick={() => void skipStep()}>Hopp over</button>
          <button type="button" className="button primary" onClick={onStart}>{startLabel}</button>
        </>
      }
    >
      <Status title={heading}>{children}</Status>
    </BoardLayout>
  );
}

/** Plays on from a position for some moves, and then sees how each of them was. */
export function PositionStep({ session: { play }, position, nextLabel }: { session: Session; position: Position; nextLabel: string }) {
  const bot = suggestBot(useData().ratings.bots.rating);
  const { title, text, goal, fen, color } = position;
  if (!play) {
    const start = () => {
      playSound('start');
      setPlay({ moves: [], over: false });
    };
    return (
      <Intro
        title="Spill stillingen" bot={bot} fen={fen} color={color} heading={title}
        startLabel="Start" onStart={start}
      >
        <p>{text}</p>
        <p><strong>{GOALS[goal]}</strong> Du spiller {color === 'w' ? 'hvit' : 'svart'} mot {bot.name} i {POSITION_MOVES} trekk, og så ser vi på dem sammen.</p>
      </Intro>
    );
  }
  const { moves, over } = play;
  if (over) {
    return (
      <GameReview
        game={{ fen, moves }} color={color} opponent={bot.name} lead={title} back={href()}
        summary={(review) => <PositionResult review={review} color={color} />} next={{ label: nextLabel, go }}
      />
    );
  }
  return (
    <Game
      current={{ botId: bot.id, color, moves, helped: false }} back={href()} exercise={{ fen, moves: POSITION_MOVES }}
      onChange={(next) => setPlay({ moves: next.moves, over: false })} onEnd={() => setPlay({ moves, over: true })}
    />
  );
}

/** Smaller changes than this, in percent, say nothing. */
const SAME = 8;

function PositionResult({ review: { moves }, color }: { review: Review; color: 'w' | 'b' }) {
  const chances = winChances(moves, color);
  const [first, last] = [chances[0]!, chances.at(-1)!];
  const difference = last - first;
  const title = moves.at(-1)!.san.endsWith('#') ? (last > 50 ? 'Du satte matt!' : 'Du ble satt matt')
    : difference > SAME ? 'Du gjorde stillingen bedre'
    : difference < -SAME ? 'Stillingen ble vanskeligere' : 'Du holdt stillingen';
  return (
    <Status tone={difference < -SAME ? 'neutral' : 'good'} title={title}>
      <p>Vinnersjansen din gikk fra omtrent {Math.round(first)} % til {Math.round(last)} %.</p>
    </Status>
  );
}

/** A whole game. It is the player's ordinary game, so it can also be finished from the play page, or another day. */
export function GameStep({ session: { play, startedAt }, nextLabel }: { session: Session; nextLabel: string }) {
  const { ratings, currentGame, games } = useData();
  const [reviewing, setReviewing] = useState(false);
  const next = <button type="button" className="button" onClick={go}>{nextLabel}</button>;

  if (currentGame && play) {
    return <Game current={currentGame} back={href()} onChange={setCurrentGame} onEnd={(end) => end && saveGame(currentGame, end)} />;
  }
  const record = currentGame ? undefined : games.findLast(({ time }) => time >= startedAt);
  if (record) {
    const { name } = getBot(record.botId);
    if (reviewing) {
      return (
        <GameReview
          game={{ moves: record.moves }} gameId={record.id} color={record.color} opponent={name} lead={resultText(record, name)} back={href()}
          next={{ label: nextLabel, go }}
        />
      );
    }
    return (
      <FinishedGame
        record={record} back={href()} next={next}
        review={<button type="button" className="button primary" onClick={() => setReviewing(true)}>Gransk partiet</button>}
      />
    );
  }

  const bot = currentGame ? getBot(currentGame.botId) : suggestBot(ratings.bots.rating);
  function start() {
    playSound('start');
    if (!currentGame) setCurrentGame({ botId: bot.id, color: Math.random() < 0.5 ? 'w' : 'b', moves: [], helped: false });
    setPlay({ moves: [], over: false });
  }
  return (
    <Intro
      title="Dagens parti" bot={bot} fen={replay({ moves: currentGame?.moves ?? [] }).fen()} color={currentGame?.color ?? 'w'}
      heading={currentGame ? `Fortsett partiet mot ${bot.name}` : `Et helt parti mot ${bot.name}`}
      startLabel={currentGame ? 'Fortsett' : 'Start'} onStart={start}
    >
      <p>
        {bot.name} ligger på omtrent {bot.rating}. Regn med 10 til 15 minutter. Du kan gå ut og fortsette når du vil.
        Etterpå kan du granske trekkene.
      </p>
    </Intro>
  );
}
