import { useEffect, useState, type ReactNode } from 'react';
import { RepeatIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { BoardLayout, MoveStepper, PageHeader, ProgressBar, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import type { PlayedMoves } from '../engine/engine.ts';
import { getTheme } from '../puzzles/themes.ts';
import { biggestMistakes, type Review, type ReviewedMove } from './analyse.ts';
import { betterMove, comment, moveName, verdictName, winChances } from './comment.ts';
import { useMistakes } from './useMistakes.ts';
import { useReview } from './useReview.ts';
import { isError, VERDICTS } from './verdict.ts';
import { VerdictBadge } from './VerdictBadge.tsx';
import { WinChart } from './WinChart.tsx';
import './review.css';

interface GameReviewProps {
  game: PlayedMoves;
  /** For saved games: the mistakes become puzzles. */
  gameId?: string;
  /** The player's side. */
  color: 'w' | 'b';
  /** The name of the bot, or the other player. */
  opponent: string;
  lead: string;
  back: string;
  /** Shown first when the review is ready. */
  summary?: (review: Review) => ReactNode;
  /** A button that goes on, in the daily session. */
  next?: { label: string; go: () => void };
}

/** Goes through a finished game: first an overview, then move by move. */
export function GameReview(props: GameReviewProps) {
  const { game, gameId, color, opponent, lead, back, next } = props;
  const { review, progress, failed, retry } = useReview(game);
  const mistakes = useMistakes(review, gameId, color, opponent);
  const [ply, setPly] = useState<number | null>(null);
  const walking = ply !== null;
  useEffect(() => {
    void window.scrollTo(0, 0);
  }, [walking]);

  if (review && walking) return <Walk {...props} review={review} ply={ply} onPly={setPly} />;
  if (review?.moves.length) return <Overview {...props} review={review} mistakes={mistakes} onPly={setPly} />;
  return (
    <div className="page">
      <PageHeader title="Partigransker" lead={lead} back={back} />
      {failed ? (
        <Status tone="bad" title="Klarte ikke å analysere partiet">
          <button type="button" className="button" onClick={retry}>Prøv igjen</button>
        </Status>
      ) : review ? <p>Det ble ikke spilt noen trekk i dette partiet.</p> : (
        <div role="status">
          <p>Stockfish går gjennom partiet …</p>
          <ProgressBar value={Math.round(progress * 100)} max={100} label="Analyse" />
        </div>
      )}
      {next && <button type="button" className="button" onClick={next.go}>{next.label}</button>}
    </div>
  );
}

/** The moves worth stopping at: the player's best finds and worst mistakes. */
function highlightsOf(review: Review, color: 'w' | 'b'): ReviewedMove[] {
  const finds = review.moves.filter((move) => move.color === color && (move.verdict === 'brilliant' || move.verdict === 'great'));
  return [...finds, ...biggestMistakes(review, color)].sort((a, b) => a.ply - b.ply);
}

function Overview({ review, mistakes, color, opponent, lead, back, summary, next, onPly }: GameReviewProps & {
  review: Review;
  mistakes: { working: boolean; count: number };
  onPly: (ply: number) => void;
}) {
  const { moves, accuracy } = review;
  const highlights = highlightsOf(review, color);
  const other = color === 'w' ? 'b' : 'w';
  const count = (side: 'w' | 'b', verdict: string) => moves.filter((move) => move.color === side && move.verdict === verdict).length;
  const percent = (value: number | null) => (value === null ? '–' : `${Math.round(value)} %`);
  return (
    <div className="page">
      <PageHeader title="Partigransker" lead={lead} back={back} />
      {summary?.(review)}
      <dl className="accuracy">
        <div className="card"><dt>Din presisjon</dt><dd>{percent(accuracy[color])}</dd></div>
        <div className="card"><dt>{opponent}</dt><dd>{percent(accuracy[other])}</dd></div>
      </dl>
      <div className="row review-buttons">
        <button type="button" className={next ? 'button' : 'button primary'} onClick={() => onPly(0)}>Se alle trekkene</button>
        {highlights[0] && <button type="button" className="button" onClick={() => onPly(highlights[0]!.ply)}>Høydepunktene</button>}
      </div>
      {(mistakes.working || mistakes.count > 0) && (
        <p className="own-mistakes" role="status">
          <RepeatIcon />
          {mistakes.working ? 'Ser etter feil du kan øve på …'
            : `${mistakes.count === 1 ? 'Én feil' : `${mistakes.count} feil`} herfra kommer tilbake som ${mistakes.count === 1 ? 'puzzle' : 'puzzles'}, så du lærer av ${mistakes.count === 1 ? 'den' : 'dem'}.`}
        </p>
      )}
      <section className="win-section">
        <h2>Vinnersjansen din</h2>
        <WinChart moves={moves} color={color} highlights={highlights} onSelect={onPly} />
        <p className="note">Trykk på grafen for å se trekket.</p>
      </section>
      <table className="verdicts">
        <caption>Trekkene</caption>
        <thead><tr><th scope="col">Vurdering</th><th scope="col">Du</th><th scope="col">{opponent}</th></tr></thead>
        <tbody>
          {VERDICTS.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row"><VerdictBadge verdict={id} /> {name}</th>
              <td>{count(color, id)}</td>
              <td>{count(other, id)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {next && <button type="button" className="button primary wide" onClick={next.go}>{next.label}</button>}
    </div>
  );
}

function Walk({ review, color, opponent, ply, onPly }: GameReviewProps & { review: Review; ply: number; onPly: (ply: number | null) => void }) {
  const { moves } = review;
  const move = moves[ply]!;
  const mine = move.color === color;
  const [compared, setCompared] = useState<number | null>(null);
  const comparing = compared === ply;
  const chances = winChances(moves, color).map(Math.round);
  const [before, after] = [chances[ply]!, chances[ply + 1]!];
  const following = highlightsOf(review, color).find((highlight) => highlight.ply > ply);
  const theme = move.theme && getTheme(move.theme);
  const [from, to] = [move.move.slice(0, 2), move.move.slice(2, 4)];
  const better = betterMove(move);
  const best = move.best[0]!;
  return (
    <BoardLayout
      back={() => onPly(null)} title="Partigransker" aside={<span className="tag">{mine ? 'Ditt trekk' : opponent}</span>}
      board={
        <>
          <Board
            fen={comparing ? move.fen : move.fenAfter} orientation={color} lastMove={comparing ? null : { from, to }}
            badge={comparing ? undefined : { square: to, content: <VerdictBadge verdict={move.verdict} /> }}
            arrows={comparing ? [{ from, to, tone: 'bad' }, { from: best.slice(0, 2), to: best.slice(2, 4), tone: 'good' }] : []}
          />
          <p className="win-bar">
            Vinnersjanse <span aria-hidden="true"><span style={{ width: `${after}%` }} /></span> <strong>{after} %</strong>
          </p>
        </>
      }
      actions={
        <>
          <button
            type="button" className="button" aria-pressed={comparing} disabled={!better || !isError(move.verdict)}
            onClick={() => setCompared(comparing ? null : ply)}
          >
            {comparing ? 'Skjul bedre trekk' : 'Vis bedre trekk'}
          </button>
          <button type="button" className="button primary" disabled={!following} onClick={() => onPly(following!.ply)}>
            Neste høydepunkt
          </button>
        </>
      }
    >
      <MoveStepper moves={moves.map(moveName)} step={ply} onStep={onPly} />
      <Status icon={<VerdictBadge verdict={move.verdict} />} title={`${moveName(move)}: ${verdictName(move)}`}>
        <p>
          {comment(move, mine ? null : opponent)}
          {isError(move.verdict) && before !== after && ` Vinnersjansen din ${mine ? 'falt' : 'steg'} fra omtrent ${before} % til ${after} %.`}
          {theme && <> Her handlet det om <strong>{theme.name.toLowerCase()}</strong>. {mine && theme.explanation}</>}
        </p>
        {theme && mine && <a href={href('puzzles', 'tema', theme.id)}>Øv på {theme.name.toLowerCase()}</a>}
      </Status>
    </BoardLayout>
  );
}
