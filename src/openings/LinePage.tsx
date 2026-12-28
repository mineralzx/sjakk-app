import { useState } from 'react';
import { go, href } from '../app/router.ts';
import { getData } from '../app/store.ts';
import { PageHeader, Status } from '../app/ui.tsx';
import { LineTrainer } from './LineTrainer.tsx';
import { NotFound } from './OpeningPage.tsx';
import { getLine } from './openings.ts';
import { dueLines } from './schedule.ts';

/** Trains one line, or all lines that are due when `lineId` is missing. */
export function LinePage({ openingId, lineId }: { openingId?: string; lineId?: string }) {
  if (!openingId || !lineId) return <Repetition />;
  const found = getLine(openingId, lineId);
  if (!found) return <NotFound what="linjen" />;
  return (
    <LineTrainer
      {...found} back={href('laer', 'apninger', openingId)}
      onDone={() => go('laer', 'apninger', openingId)} doneLabel="Ferdig" canPlay
    />
  );
}

function Repetition() {
  // Fixed from the start: a line leaves the list of due lines as soon as it is practised.
  const [queue] = useState(() => dueLines(getData().reviews, Date.now()));
  const [index, setIndex] = useState(0);
  const back = href('laer', 'apninger');
  const current = queue[index];
  if (current) {
    const left = queue.length - index - 1;
    return (
      <LineTrainer
        key={index} {...current} back={back} onDone={() => setIndex(index + 1)}
        doneLabel={left ? `Neste linje (${left} igjen)` : 'Ferdig'}
      />
    );
  }
  return (
    <div className="page">
      <PageHeader title="Repeter åpninger" back={back} />
      <Status tone="good" title={queue.length ? 'Ferdig for i dag' : 'Ingenting å repetere i dag'}>
        <p>{queue.length
          ? `Du har repetert ${queue.length === 1 ? 'én linje' : `${queue.length} linjer`}.`
          : 'Linjer du har øvd på, kommer tilbake her etter 1, 3, 7 og 21 dager.'}</p>
      </Status>
      <a className="button primary" href={back}>Se alle åpninger</a>
    </div>
  );
}
