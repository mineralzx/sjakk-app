import { useState, type ReactNode } from 'react';
import { MoveStepper } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { fenAt, lineSteps, type Step } from './training.ts';
import type { OpeningMove } from './types.ts';
import './openings.css';

export const moveLabel = ({ number, color, san }: Step) => `${number}${color === 'w' ? '.' : '…'} ${san}`;

/** The moves as buttons, and why the chosen one is played. Step -1 is the position before the first move. */
export function LineSteps({ steps, step, onStep, color, start }: {
  steps: Step[];
  step: number;
  onStep: (step: number) => void;
  color: 'w' | 'b';
  /** Shown before the first move. */
  start?: ReactNode;
}) {
  const current = steps[step];
  return (
    <div className="line-steps">
      <MoveStepper
        moves={steps.map((s) => (s.color === 'w' ? moveLabel(s) : s.san))}
        step={step} onStep={onStep}
      />
      <p className="line-reason" aria-live="polite">
        {current ? (
          <><strong>{moveLabel(current)}</strong> {current.why ?? (current.color === color ? 'Ditt trekk.' : 'Motstanderens trekk.')}</>
        ) : start}
      </p>
    </div>
  );
}

/** A locked board where the player steps through the moves. */
export function LineBoard({ moves, color, start }: { moves: OpeningMove[]; color: 'w' | 'b'; start: ReactNode }) {
  const [steps] = useState(() => lineSteps(moves));
  const [step, setStep] = useState(-1);
  return (
    <div className="line-board">
      <Board fen={fenAt(steps, step + 1)} orientation={color} lastMove={steps[step]} />
      <LineSteps steps={steps} step={step} onStep={setStep} color={color} start={start} />
    </div>
  );
}
