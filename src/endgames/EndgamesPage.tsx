import { useState, type ReactNode } from 'react';
import { endgameReviewId } from '../adaptive/repetition.ts';
import { CheckIcon, RepeatIcon, StarIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader, Status } from '../app/ui.tsx';
import { inDays, reviewStatus, type ReviewStatus } from '../openings/schedule.ts';
import { EndgameTrainer } from './EndgameTrainer.tsx';
import { ENDGAMES, getEndgame, GOAL_NAMES, type Endgame } from './endgames.ts';

const ICONS: Record<ReviewStatus['kind'], ReactNode> = { new: <StarIcon />, waiting: <CheckIcon />, due: <RepeatIcon /> };

export function EndgamesPage() {
  const { reviews } = useData();
  return (
    <div className="page">
      <PageHeader
        title="Øv på sluttspill" back={href('laer')}
        lead="Vinn dem mot Stockfish til de sitter. Du får en ny stilling hver gang, og de du øver på, kommer tilbake."
      />
      {ENDGAMES.map(({ id, name, goal, level }) => {
        const status = reviewStatus(reviews, endgameReviewId(id), Date.now());
        return (
          <LinkCard key={id} href={href('laer', 'sluttspill', id)} title={name} icon={ICONS[status.kind]}>
            {GOAL_NAMES[goal]} · {status.kind === 'new' ? `fra rating ${level}` : status.kind === 'due' ? 'klar i dag' : `tilbake ${inDays(status.days)}`}
          </LinkCard>
        );
      })}
    </div>
  );
}

export function EndgamePage({ endgameId }: { endgameId: string }) {
  const endgame = getEndgame(endgameId);
  const [round, setRound] = useState(0);
  const [clean, setClean] = useState<boolean | null>(null);
  const back = href('laer', 'sluttspill');
  if (!endgame) {
    return (
      <div className="page">
        <PageHeader title="Fant ikke sluttspillet" lead="Lenken kan være gammel." back={back} />
        <a className="button primary" href={back}>Se alle sluttspill</a>
      </div>
    );
  }
  if (clean !== null) return <Result endgame={endgame} clean={clean} onAgain={() => { setClean(null); setRound(round + 1); }} />;
  return <EndgameTrainer key={round} endgame={endgame} back={back} onDone={setClean} doneLabel="Videre" />;
}

function Result({ endgame, clean, onAgain }: { endgame: Endgame; clean: boolean; onAgain: () => void }) {
  const status = reviewStatus(useData().reviews, endgameReviewId(endgame.id), Date.now());
  const next = status.kind === 'waiting' && `Det kommer tilbake ${inDays(status.days)}.`;
  const back = href('laer', 'sluttspill');
  return (
    <div className="page">
      <PageHeader title={endgame.name} back={back} />
      {clean ? <Status tone="good" title="Klart på første forsøk"><p>{next}</p></Status>
        : <Status icon={<RepeatIcon />} title="Dette bør du ta en gang til"><p>Det sitter ikke helt ennå. {next}</p></Status>}
      <section className="card">
        <h2>Husk dette</h2>
        <p>{endgame.hint}</p>
      </section>
      <div className="row">
        <button type="button" className={clean ? 'button' : 'button primary'} onClick={onAgain}>En stilling til</button>
        <a className={clean ? 'button primary' : 'button'} href={back}>Alle sluttspill</a>
      </div>
    </div>
  );
}
