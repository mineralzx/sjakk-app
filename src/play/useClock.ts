import { useEffect, useRef, useState } from 'react';
import { formatTime, spend, type Clock, type Side } from './clock.ts';

/**
 * Runs the clock of the side to move. The time is saved with each move, and when the player leaves the game:
 * the clock stops then, so a phone call does not lose the game.
 */
export function useClock({ clock, side, ply, running, onPause, onTimeout }: {
  clock: Clock | null | undefined;
  /** The side to move. */
  side: Side;
  /** Moves made. A new turn starts when it changes. */
  ply: number;
  running: boolean;
  onPause: (clock: Clock) => void;
  onTimeout: (side: Side) => void;
}) {
  /** When the clock started, and null while it stands still. */
  const since = useRef<number | null>(null);
  /** Draws the game again only when the time on the clock looks different, not ten times a second. */
  const [, setShown] = useState('');
  const latest = useRef({ clock, onPause, onTimeout });
  latest.current = { clock, onPause, onTimeout };
  const used = () => (since.current === null ? 0 : Date.now() - since.current);

  /** Stops the clock and gives the time that is left. */
  function stop(moved: boolean): Clock | null | undefined {
    const current = latest.current.clock;
    if (!current || since.current === null) return current;
    const next = spend(current, side, used(), moved);
    since.current = null;
    return next;
  }

  const hasClock = Boolean(clock);
  useEffect(() => {
    if (!hasClock || !running) return;
    const start = () => {
      if (!document.hidden) since.current ??= Date.now();
    };
    const pause = () => {
      if (since.current === null) return;
      const next = spend(latest.current.clock!, side, used(), false);
      since.current = null;
      latest.current.onPause(next);
    };
    const onVisibility = () => (document.hidden ? pause() : start());
    start();
    const timer = setInterval(() => {
      const left = latest.current.clock!.left[side] - used();
      setShown(formatTime(left));
      if (since.current !== null && left <= 0) {
        since.current = null;
        latest.current.onTimeout(side);
      }
    }, 100);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
      pause(); // Only when the player leaves in the middle of a turn: a move has stopped the clock already.
    };
  }, [hasClock, side, ply, running]);

  return { stop, left: clock && spend(clock, side, used(), false).left };
}
