import { useEffect, useRef, type ReactNode } from 'react';
import { BackIcon, CheckIcon, CrossIcon, ForwardIcon } from './icons.tsx';

/** Screens with a board: large board, text below (beside on wide screens), buttons in thumb reach. */
export function BoardLayout({ back, title, aside, board, children, actions }: {
  /** A link, or a function when the last screen is part of the same page. */
  back: string | (() => void);
  title: string;
  aside?: ReactNode;
  board: ReactNode;
  children?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="board-layout">
      <header className="board-bar">
        {typeof back === 'string'
          ? <a className="icon-link" href={back} aria-label="Tilbake"><BackIcon /></a>
          : <button type="button" className="icon-link" onClick={back} aria-label="Tilbake"><BackIcon /></button>}
        <h1>{title}</h1>
        {aside && <div className="board-aside">{aside}</div>}
      </header>
      <div className="board-area">{board}</div>
      <div className="board-panel">
        {children}
        {actions && <div className="board-actions">{actions}</div>}
      </div>
    </div>
  );
}

type Tone = 'neutral' | 'good' | 'bad';

/** A message under the board. Good and bad always have an icon as well as a colour. */
export function Status({ tone = 'neutral', icon, title, children }: {
  tone?: Tone;
  icon?: ReactNode;
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className={`status status-${tone}`} role="status">
      <p className="status-title">{icon ?? (tone === 'good' ? <CheckIcon /> : tone === 'bad' ? <CrossIcon /> : null)}{title}</p>
      {children}
    </div>
  );
}

export function PageHeader({ title, lead, back }: { title: string; lead?: ReactNode; back?: string }) {
  return (
    <header className="page-header">
      {back && <a className="icon-link" href={back} aria-label="Tilbake"><BackIcon /></a>}
      <div>
        <h1>{title}</h1>
        {lead && <p className="lead">{lead}</p>}
      </div>
    </header>
  );
}

export function LinkCard({ href, icon, title, children, badge }: {
  href: string;
  icon?: ReactNode;
  title: string;
  children?: ReactNode;
  badge?: ReactNode;
}) {
  return (
    <a className="link-card" href={href}>
      {icon && <span className="link-card-icon">{icon}</span>}
      <span className="link-card-text">
        <strong>{title}</strong>
        {children && <span>{children}</span>}
      </span>
      {badge && <span className="badge">{badge}</span>}
      <ForwardIcon />
    </a>
  );
}

export function ProgressBar({ value, max, label }: { value: number; max: number; label: string }) {
  return (
    <div
      className="progress-bar" role="progressbar" aria-label={label}
      aria-valuenow={value} aria-valuemin={0} aria-valuemax={max}
    >
      <span style={{ width: `${max ? (100 * value) / max : 0}%` }} />
    </div>
  );
}

/** Steps through moves: back, the moves as buttons, forward. */
export function MoveStepper({ moves, step, onStep }: { moves: string[]; step: number; onStep: (step: number) => void }) {
  const list = useRef<HTMLOListElement>(null);
  // Keeps the current move in view when the line is wider than the screen.
  useEffect(() => {
    const box = list.current!;
    const button = box.querySelector<HTMLElement>('[aria-current]');
    box.scrollLeft = button ? button.offsetLeft - box.offsetLeft - (box.clientWidth - button.offsetWidth) / 2 : 0;
  }, [step]);

  return (
    <div className="stepper">
      <button type="button" className="button icon-button" aria-label="Forrige trekk" disabled={step <= 0} onClick={() => onStep(step - 1)}>
        <BackIcon />
      </button>
      <ol ref={list}>
        {moves.map((move, i) => (
          <li key={i}>
            <button type="button" aria-current={i === step ? 'step' : undefined} onClick={() => onStep(i)}>{move}</button>
          </li>
        ))}
      </ol>
      <button
        type="button" className="button icon-button" aria-label="Neste trekk"
        disabled={step >= moves.length - 1} onClick={() => onStep(step + 1)}
      >
        <ForwardIcon />
      </button>
    </div>
  );
}
