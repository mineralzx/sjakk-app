import type { ReactNode } from 'react';
import { Status } from '../app/ui.tsx';
import { turnOf } from './task.ts';
import type { LessonTask } from './types.ts';

export interface TaskStepProps<Task extends LessonTask> {
  task: Task;
  /** «Oppgave 2 av 4» */
  label: string;
  /** The same on every step of the lesson. */
  frame: { back: string; title: string; aside: ReactNode };
  /** Called once, when the task is over. `clean` means without mistakes, hints or restarts. */
  onFinish: (clean: boolean) => void;
  onNext: () => void;
  nextLabel: string;
}

export function TaskPrompt({ task, label, children }: { task: LessonTask; label: string; children?: ReactNode }) {
  const color = turnOf(task.fen);
  return (
    <Status
      icon={<span className={`turn turn-${color}`} />}
      title={<>{label} <span className="task-side">Du spiller {color === 'w' ? 'hvit' : 'svart'}</span></>}
    >
      <p className="lesson-text">{task.prompt}</p>
      {children}
    </Status>
  );
}
