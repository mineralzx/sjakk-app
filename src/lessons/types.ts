import type { ThemeId } from '../puzzles/themes.ts';

/** All moves are in UCI ('e2e4', 'e7e8q'). The player has the colour that moves first in `fen`. */

export interface Course {
  id: string;
  title: string;
  description: string;
  lessons: Lesson[];
}

export interface Lesson {
  /** Unique across all courses. Used in addresses and saved data, so do not change it later. */
  id: string;
  title: string;
  /** One short line for the list. */
  summary: string;
  /** The puzzle rating the lesson fits best, for recommendations. */
  level: number;
  /** Puzzles to practise afterwards. */
  theme?: ThemeId;
  /** The explanation, one board at a time. */
  intro: LessonStep[];
  example: LessonExample;
  /** 3–5 tasks. */
  tasks: LessonTask[];
  /** 2–4 short points to remember. */
  recap: string[];
}

export interface LessonStep {
  text: string;
  fen: string;
  orientation?: 'w' | 'b';
  /** Squares to point out. */
  marked?: string[];
  /** From and to, like a move: 'f3e5'. */
  arrows?: string[];
}

export interface LessonExample {
  text: string;
  fen: string;
  moves: ExampleMove[];
  /** 'good': Stockfish checks the moves of the side that starts. 'rule': they only have to be legal. */
  check: 'good' | 'rule';
}

export interface ExampleMove {
  move: string;
  text: string;
  /** Shows what goes wrong, so it does not have to be good. */
  mistake?: boolean;
}

interface TaskBase {
  fen: string;
  prompt: string;
  hint: string;
  /** Why it works. Shown when the task is solved. */
  explanation: string;
  marked?: string[];
}

/** Find a move, or a line of moves. */
export interface FindTask extends TaskBase {
  kind: 'find';
  /** Player, opponent, player … Ends with the player's move. */
  moves: string[];
  /** Other first moves that are just as right. Any of them ends the task. */
  also?: string[];
  /**
   * What the tests check:
   * - rule: the prompt says exactly what to do, so the move only has to be legal
   * - good: the move is among the best, but others may be too
   * - only: the move is good, and all others are clearly worse
   * - mate: the line is the fastest forced mate
   */
  check: 'rule' | 'good' | 'only' | 'mate';
  /** What to say about typical mistakes: move -> text. */
  wrong?: Record<string, string>;
}

/** Play the position out against the engine. */
export interface PlayTask extends TaskBase {
  kind: 'play';
  /** mate: checkmate. promote: get a new queen that is not lost at once. draw: do not lose. */
  goal: 'mate' | 'promote' | 'draw';
  /** The player's moves. For a draw: how long to hold on. */
  maxMoves: number;
}

export type LessonTask = FindTask | PlayTask;
