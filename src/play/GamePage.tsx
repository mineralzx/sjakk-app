import { useEffect, useState } from 'react';
import { go, href } from '../app/router.ts';
import { setCurrentGame, useData } from '../app/store.ts';
import type { GameRecord } from '../storage/index.ts';
import { FinishedGame, Game, saveGame } from './Game.tsx';

/** The game the player has going, and then its result. */
export function GamePage() {
  const { currentGame } = useData();
  const [finished, setFinished] = useState<GameRecord | null>(null);
  useEffect(() => {
    if (!currentGame && !finished) go('spill');
  }, [currentGame, finished]);

  if (currentGame) {
    return (
      <Game
        current={currentGame} back={href('spill')} onChange={setCurrentGame}
        onEnd={(end) => end && setFinished(saveGame(currentGame, end))}
      />
    );
  }
  return finished && (
    <FinishedGame
      record={finished} back={href('spill')}
      next={<a className="button" href={href('spill')}>Nytt parti</a>}
      review={<a className="button primary" href={href('spill', 'analyse', finished.id)}>Gransk partiet</a>}
    />
  );
}
