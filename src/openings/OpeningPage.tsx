import { useState, type ReactNode } from 'react';
import { CheckIcon, EyeIcon, FlagIcon, PlayIcon, RepeatIcon, StarIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader } from '../app/ui.tsx';
import { VideoLinks } from '../app/VideoLinks.tsx';
import { LineBoard } from './LineSteps.tsx';
import { getOpening } from './openings.ts';
import { inDays, lineStatus, type ReviewStatus } from './schedule.ts';
import type { Opening, OpeningTrap } from './types.ts';
import './openings.css';

export function OpeningPage({ openingId }: { openingId: string }) {
  const opening = getOpening(openingId);
  return opening ? <Details opening={opening} /> : <NotFound what="åpningen" />;
}

export function NotFound({ what }: { what: string }) {
  return (
    <div className="page">
      <PageHeader title={`Fant ikke ${what}`} lead="Lenken kan være gammel." back={href('laer', 'apninger')} />
      <a className="button primary" href={href('laer', 'apninger')}>Se alle åpninger</a>
    </div>
  );
}

function Details({ opening }: { opening: Opening }) {
  const { id, name, color, summary, idea, lines, plans, traps } = opening;
  const { reviews } = useData();
  /** One at a time, so the page never has more than two boards. */
  const [openTrap, setOpenTrap] = useState<string | null>(null);
  const mainLine = lines[0];
  return (
    <div className="page opening-page">
      <PageHeader title={name} lead={summary} back={href('laer', 'apninger')} />
      <p className="opening-color"><span className={`turn turn-${color}`} /> Du spiller {color === 'w' ? 'hvit' : 'svart'}</p>
      <p>{idea}</p>
      {mainLine && (
        <>
          <h2>Trekkene i hovedlinjen</h2>
          <LineBoard moves={mainLine.moves} color={color} start={<><strong>{mainLine.name}.</strong> {mainLine.text} Trykk på pilen for å se trekkene.</>} />
        </>
      )}
      <h2>Øv på linjene</h2>
      <div className="line-cards">
        {lines.map((line) => {
          const status = lineStatus(reviews, id, line.id, Date.now());
          return (
            <LinkCard key={line.id} href={href('laer', 'apninger', id, line.id)} title={line.name} icon={STATUS_ICONS[status.kind]}>
              <strong className={`line-status line-${status.kind}`}>{statusText(status)}</strong>
              {line.text}
            </LinkCard>
          );
        })}
      </div>
      <LinkCard href={href('spill', 'apning', id)} title="Spill åpningen mot en bot" icon={<PlayIcon />}>
        Boten følger linjene, og så fortsetter dere partiet
      </LinkCard>
      <h2>Planer etter åpningen</h2>
      <ul className="plans">{plans.map((plan) => <li key={plan}>{plan}</li>)}</ul>
      <h2>Feller</h2>
      {traps.map((trap) => (
        <Trap
          key={trap.id} trap={trap} color={color} open={openTrap === trap.id}
          onToggle={() => setOpenTrap(openTrap === trap.id ? null : trap.id)}
        />
      ))}
      <h2>Video</h2>
      <VideoLinks id={id} />
    </div>
  );
}

const STATUS_ICONS: Record<ReviewStatus['kind'], ReactNode> = { new: <StarIcon />, waiting: <CheckIcon />, due: <RepeatIcon /> };

const statusText = (status: ReviewStatus) =>
  status.kind === 'new' ? 'Ny' : status.kind === 'due' ? 'Klar i dag' : `Øves, tilbake ${inDays(status.days)}`;

function Trap({ trap, color, open, onToggle }: { trap: OpeningTrap; color: 'w' | 'b'; open: boolean; onToggle: () => void }) {
  const forPlayer = trap.winner === color;
  return (
    <section className="trap">
      <h3>{trap.name}</h3>
      <p className={`trap-winner ${forPlayer ? 'trap-good' : 'trap-bad'}`}>
        {forPlayer ? <><CheckIcon /> Bra for deg</> : <><FlagIcon /> Pass på: bra for motstanderen</>}
      </p>
      <p>{trap.text}</p>
      <button type="button" className="button" aria-expanded={open} onClick={onToggle}>
        <EyeIcon /> {open ? 'Skjul brettet' : 'Vis på brettet'}
      </button>
      {open && <LineBoard moves={trap.moves} color={color} start="Trykk på pilen for å se trekkene." />}
    </section>
  );
}
