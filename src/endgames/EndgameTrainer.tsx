import { useState } from 'react';
import { recordEndgame } from '../app/store.ts';
import { PlayTaskStep } from '../lessons/PlayTaskStep.tsx';
import '../lessons/lessons.css';
import { endgameTask, type Endgame } from './endgames.ts';

/** One round of an endgame. Saves the result itself. Use with a new `key` for every round. */
export function EndgameTrainer({ endgame, back, onDone, doneLabel }: {
  endgame: Endgame;
  back: string;
  /** `clean` means without mistakes, hints or restarts. */
  onDone: (clean: boolean) => void;
  doneLabel: string;
}) {
  const [task] = useState(() => endgameTask(endgame));
  const [clean, setClean] = useState(false);
  return (
    <PlayTaskStep
      task={task} label={endgame.name} frame={{ back, title: 'Sluttspill', aside: null }}
      onFinish={(result) => {
        setClean(result);
        recordEndgame(endgame.id, result);
      }}
      onNext={() => onDone(clean)} nextLabel={doneLabel}
    />
  );
}
