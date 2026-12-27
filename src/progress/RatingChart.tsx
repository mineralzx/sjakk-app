import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ratingTicks, type RatingPoint } from './history.ts';

const DAY = 24 * 60 * 60 * 1000;
/** With more points than this, dots would hide the curve. */
const MAX_DOTS = 12;

/** Rating over time. The curve is an SVG that is stretched to fit, and the text around it is HTML, so it keeps its size. */
export function RatingChart({ points, name }: { points: RatingPoint[]; name: string }) {
  const [active, setActive] = useState<number | null>(null);
  const first = points[0]!;
  const latest = points.at(-1)!;
  const ticks = ratingTicks(points.map(({ rating }) => rating));
  const [low, high] = [ticks[0]!, ticks.at(-1)!];
  const span = latest.time - first.time;
  const x = ({ time }: RatingPoint) => (span ? (100 * (time - first.time)) / span : 50);
  const y = (rating: number) => (100 * (high - rating)) / (high - low);
  const label = (time: number) => formatTime(time, span > 0 && span < DAY);

  const line = points.map((point) => `${x(point).toFixed(2)},${y(point.rating).toFixed(2)}`).join(' L');
  const shown = active === null ? null : points[active];

  function follow(event: PointerEvent<HTMLElement>) {
    const { left, width } = event.currentTarget.getBoundingClientRect();
    const at = (100 * (event.clientX - left)) / width;
    const distances = points.map((point) => Math.abs(x(point) - at));
    setActive(distances.indexOf(Math.min(...distances)));
  }

  function step(event: KeyboardEvent) {
    const move = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, Home: -points.length, End: points.length }[event.key];
    if (move === undefined) return;
    event.preventDefault();
    setActive(Math.min(points.length - 1, Math.max(0, (active ?? points.length - 1) + move)));
  }

  return (
    <>
      <div className="chart">
        <div
          className="chart-plot" role="slider" tabIndex={0} aria-label={`${name} over tid`}
          aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={active ?? points.length - 1}
          aria-valuetext={`${(shown ?? latest).rating}, ${label((shown ?? latest).time)}`}
          onPointerMove={follow} onPointerDown={follow} onPointerCancel={() => setActive(null)}
          // After a tap the value stays until the player taps somewhere else.
          onPointerLeave={({ pointerType }) => pointerType === 'mouse' && setActive(null)}
          onKeyDown={step} onBlur={() => setActive(null)}
        >
          {ticks.map((tick) => <span key={tick} className="chart-grid" style={{ top: `${y(tick)}%` }}><span>{tick}</span></span>)}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {points.length > 1 && (
              <>
                <path className="chart-area" d={`M0,100 L${line} L100,100 Z`} />
                <path className="chart-line" d={`M${line}`} />
              </>
            )}
          </svg>
          {(points.length <= MAX_DOTS ? points : [latest]).map((point) => <Dot key={point.time} x={x(point)} y={y(point.rating)} />)}
          {shown && (
            <>
              <span className="chart-cursor" style={{ left: `${x(shown)}%` }} />
              <Dot x={x(shown)} y={y(shown.rating)} />
              <span className="chart-readout" style={{ left: `${x(shown)}%`, translate: `${-x(shown)}% 0` }}>
                <strong>{shown.rating}</strong> {label(shown.time)}
              </span>
            </>
          )}
        </div>
        <div className="chart-dates">
          {span > 0 && <span>{label(first.time)}</span>}
          <span>{label(latest.time)}</span>
        </div>
      </div>
      <details className="chart-table">
        <summary>Vis tallene</summary>
        <div tabIndex={0} role="group" aria-label={`${name}, tabell`}>
          <table>
            <thead><tr><th scope="col">Når</th><th scope="col">Rating</th></tr></thead>
            <tbody>
              {points.toReversed().map(({ time, rating }) => <tr key={time}><td>{label(time)}</td><td>{rating}</td></tr>)}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}

const Dot = ({ x, y }: { x: number; y: number }) => <span className="chart-dot" style={{ left: `${x}%`, top: `${y}%` }} />;

function formatTime(time: number, sameDay: boolean): string {
  const date = new Date(time);
  if (sameDay) return `kl. ${date.toLocaleTimeString('nb-NO', { hour: '2-digit', minute: '2-digit' })}`;
  const thisYear = date.getFullYear() === new Date().getFullYear();
  return date.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: thisYear ? undefined : 'numeric' });
}
