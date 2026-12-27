import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import '../progress/progress.css';
import type { ReviewedMove } from './analyse.ts';
import { moveName, winChances } from './comment.ts';
import { VerdictBadge } from './VerdictBadge.tsx';

/** The player's winning chance through the game. Choosing a point opens that move. */
export function WinChart({ moves, color, highlights, onSelect }: {
  moves: ReviewedMove[];
  color: 'w' | 'b';
  highlights: ReviewedMove[];
  onSelect: (ply: number) => void;
}) {
  const [active, setActive] = useState<number | null>(null);
  const chances = winChances(moves, color);
  const x = (ply: number) => (100 * (ply + 1)) / moves.length;
  const y = (ply: number) => 100 - chances[ply + 1]!;
  const line = chances.map((_, i) => `${x(i - 1).toFixed(2)},${y(i - 1).toFixed(2)}`).join(' L');
  const text = (ply: number) => `${moveName(moves[ply]!)}, ${Math.round(chances[ply + 1]!)} %`;

  function follow(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const ply = Math.round((moves.length * (event.clientX - left)) / width) - 1;
    setActive(Math.min(moves.length - 1, Math.max(0, ply)));
  }

  function press(event: KeyboardEvent) {
    if (event.key === 'Enter') onSelect(active ?? 0);
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -moves.length, End: moves.length }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    setActive(Math.min(moves.length - 1, Math.max(0, (active ?? -1) + step)));
  }

  return (
    <div className="chart win-chart">
      <div
        className="chart-plot" role="slider" tabIndex={0} aria-label="Vinnersjansen din gjennom partiet"
        aria-valuemin={0} aria-valuemax={moves.length - 1} aria-valuenow={active ?? 0} aria-valuetext={text(active ?? 0)}
        onPointerMove={follow} onPointerDown={follow} onPointerLeave={() => setActive(null)} onPointerCancel={() => setActive(null)}
        onClick={() => active !== null && onSelect(active)} onKeyDown={press} onBlur={() => setActive(null)}
      >
        {[100, 50, 0].map((tick) => <span key={tick} className="chart-grid" style={{ top: `${100 - tick}%` }}><span>{tick} %</span></span>)}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="chart-area" d={`M0,100 L${line} L100,100 Z`} />
          <path className="chart-line" d={`M${line}`} />
        </svg>
        {highlights.map(({ ply, verdict }) => (
          <span key={ply} className="chart-mark" style={{ left: `${x(ply)}%`, top: `${y(ply)}%` }}><VerdictBadge verdict={verdict} /></span>
        ))}
        {active !== null && (
          <>
            <span className="chart-cursor" style={{ left: `${x(active)}%` }} />
            <span className="chart-dot" style={{ left: `${x(active)}%`, top: `${y(active)}%` }} />
            <span className="chart-readout" style={{ left: `${x(active)}%`, translate: `${-x(active)}% 0` }}>{text(active)}</span>
          </>
        )}
      </div>
    </div>
  );
}
