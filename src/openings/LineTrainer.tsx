import type { Opening, OpeningLine } from './types.ts';

export interface LineTrainerProps {
  opening: Opening;
  line: OpeningLine;
  back: string;
  /** Called from the button on the last screen. The trainer saves the result itself. */
  onDone: () => void;
  doneLabel: string;
}

/** Use with a new `key` for every round. */
export function LineTrainer({ line, onDone, doneLabel }: LineTrainerProps) {
  return <button type="button" onClick={onDone}>{line.name}: {doneLabel}</button>;
}
