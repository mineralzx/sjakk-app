import { Chess } from 'chess.js';
import { useEffect, useState } from 'react';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { BoardLayout, PageHeader, ProgressBar, Status } from '../app/ui.tsx';
import { Board } from '../board/Board.tsx';
import { norwegianSan } from '../board/notation.ts';
import { analyseGame, type Mistake } from '../engine/analysis.ts';
import { getEngine } from '../engine/browser.ts';
import { getTheme } from '../puzzles/themes.ts';
import type { GameRecord } from '../storage/index.ts';

/** Kept while the app is open, so going back and forth is instant. */
const analysed = new Map<string, Mistake[]>();

export function ReviewPage({ gameId }: { gameId: string }) {
  const record = useData().games.find(({ id }) => id === gameId);
  const [mistakes, setMistakes] = useState(analysed.get(gameId));
  const [progress, setProgress] = useState(0);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!record || analysed.has(gameId)) return;
    let cancelled = false;
    setFailed(false);
    (async () => {
      try {
        const found = await analyseGame(await getEngine(), record.moves, record.color, (share) => !cancelled && setProgress(share), () => cancelled);
        if (cancelled) return;
        analysed.set(gameId, found);
        setMistakes(found);
      } catch (error) {
        console.error(error);
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [gameId, record, attempt]);

  if (record && mistakes?.length) return <Mistakes record={record} mistakes={mistakes} />;
  return (
    <div className="page">
      <PageHeader title="Viktigste feil" back={href('spill')} />
      {!record ? <p>Fant ikke partiet.</p>
        : failed ? (
          <Status tone="bad" title="Klarte ikke å analysere partiet">
            <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>Prøv igjen</button>
          </Status>
        ) : mistakes ? (
          <Status tone="good" title="Ingen store feil"><p>Du spilte et jevnt parti. Prøv en litt sterkere motstander neste gang.</p></Status>
        ) : (
          <div role="status">
            <p>Går gjennom partiet …</p>
            <ProgressBar value={Math.round(progress * 100)} max={100} label="Analyse" />
          </div>
        )}
    </div>
  );
}

function Mistakes({ record, mistakes }: { record: GameRecord; mistakes: Mistake[] }) {
  const [index, setIndex] = useState(0);
  const mistake = mistakes[index]!;
  const san = (uci: string) => norwegianSan(new Chess(mistake.fen).move(uci).san);
  const previous = record.moves[mistake.ply - 1];
  const theme = mistake.theme && getTheme(mistake.theme);
  const moveNumber = `${Math.floor(mistake.ply / 2) + 1}${mistake.ply % 2 ? '…' : '.'}`;
  return (
    <BoardLayout
      back={href('spill')} title="Viktigste feil" aside={<span className="tag">{index + 1} av {mistakes.length}</span>}
      board={
        <Board
          fen={mistake.fen} orientation={record.color}
          lastMove={previous ? { from: previous.slice(0, 2), to: previous.slice(2, 4) } : null}
          arrows={[
            { from: mistake.played.slice(0, 2), to: mistake.played.slice(2, 4), tone: 'bad' },
            { from: mistake.better.slice(0, 2), to: mistake.better.slice(2, 4), tone: 'good' },
          ]}
        />
      }
      actions={
        <>
          <button type="button" className="button" disabled={index === 0} onClick={() => setIndex(index - 1)}>Forrige</button>
          <button type="button" className="button" disabled={index === mistakes.length - 1} onClick={() => setIndex(index + 1)}>Neste feil</button>
        </>
      }
    >
      <div className="compare">
        <p className="compare-bad"><span>Du spilte</span><strong>{moveNumber} {san(mistake.played)}</strong></p>
        <p className="compare-good"><span>Bedre var</span><strong>{moveNumber} {san(mistake.better)}</strong></p>
      </div>
      <p>
        Vinnersjansen din falt fra omtrent {Math.round(mistake.chanceBefore)} % til {Math.round(mistake.chanceAfter)} %.
        {theme && <> Her handlet det om <strong>{theme.name.toLowerCase()}</strong>. {theme.explanation}</>}
      </p>
      <a className="button primary" href={theme ? href('puzzles', 'tema', theme.id) : href('puzzles', 'anbefalt')}>
        {theme ? `Øv på ${theme.name.toLowerCase()}` : 'Løs puzzles på ditt nivå'}
      </a>
    </BoardLayout>
  );
}
