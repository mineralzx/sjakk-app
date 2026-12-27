import type { Lesson } from './types.ts';

export interface LessonPlayerProps {
  lesson: Lesson;
  back: string;
  /** Called from the button on the last screen. The player saves the result itself. */
  onDone: () => void;
  doneLabel: string;
}

/** Use with `key={lesson.id}`. */
export function LessonPlayer({ lesson, onDone, doneLabel }: LessonPlayerProps) {
  return <button type="button" onClick={onDone}>{lesson.title}: {doneLabel}</button>;
}
