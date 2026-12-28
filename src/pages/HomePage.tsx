import type { ReactNode } from 'react';
import { CheckIcon, CrownIcon, FlagIcon, LearnIcon, OpeningIcon, PlayIcon, PuzzleIcon, RepeatIcon, SettingsIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { dayKey, useData } from '../app/store.ts';
import { LinkCard } from '../app/ui.tsx';
import { PieceImage } from '../board/pieces.tsx';
import { getEndgame } from '../endgames/endgames.ts';
import { getOpening } from '../openings/openings.ts';
import { getBot, suggestBot } from '../play/bots.ts';
import { hasNewReport, sessionDaysIn, weekStart } from '../progress/week.ts';
import { planSession, sessionMinutes, type SessionStep } from '../session/plan.ts';
import { isOpen, useSession } from '../session/session.ts';
import { streak } from '../session/streak.ts';
import '../session/session.css';
import './home.css';

export function HomePage() {
  return useData().settings.profile ? <Home /> : <Welcome />;
}

function Welcome() {
  return (
    <div className="page">
      <div className="hero welcome">
        <div className="hero-pieces" aria-hidden="true"><PieceImage color="w" type="N" /><PieceImage color="w" type="Q" /><PieceImage color="w" type="K" /></div>
        <h1>Lær sjakk på ditt nivå</h1>
        <p>Appen finner nivået ditt og velger oppgaver, kurs og motstandere som passer.</p>
        <a className="button on-hero" href={href('nivatest')}>Finn nivået mitt</a>
      </div>
    </div>
  );
}

function Home() {
  const { ratings, sessionDays, currentGame } = useData();
  const days = streak(sessionDays);
  return (
    <div className="page">
      <header className="home-header">
        <h1>Hei igjen!</h1>
        <a className="icon-link" href={href('innstillinger')} aria-label="Innstillinger"><SettingsIcon /></a>
      </header>
      <SessionHero />
      {currentGame && (
        <LinkCard href={href('spill', 'parti')} icon={<PieceImage color={currentGame.color} type="N" />} title="Fortsett partiet">
          Mot {getBot(currentGame.botId).name}, trekk {Math.floor(currentGame.moves.length / 2) + 1}
        </LinkCard>
      )}
      <WeekCard />
      <div className="two-columns">
        <a className="card home-figure" href={href('fremgang')}>
          <strong>{Math.round(ratings.puzzles.rating)}</strong>
          <span>i rating</span>
        </a>
        {/* After a missed day this shows what the player has done, not what was lost. */}
        {sessionDays.length > 0 && (
          <p className="card home-figure">
            <strong>{days || sessionDays.length}</strong>
            <span>{days ? `${days === 1 ? 'dag' : 'dager'} på rad` : `${sessionDays.length === 1 ? 'økt' : 'økter'} til nå`}</span>
          </p>
        )}
      </div>
    </div>
  );
}

/** The way to the weekly report, and how the goal is going. */
function WeekCard() {
  const data = useData();
  const now = Date.now();
  const { sessionDays, settings: { weeklyGoal } } = data;
  if (hasNewReport(data, now)) {
    return <LinkCard href={href('fremgang', 'uke')} icon={<FlagIcon />} title="Ukesrapporten er klar" badge={1}>Se hvordan forrige uke gikk</LinkCard>;
  }
  if (!sessionDays.length) return null;
  const done = sessionDaysIn(sessionDays, weekStart(now)).filter(Boolean).length;
  return (
    <LinkCard href={href('fremgang', 'uke')} icon={<FlagIcon />} title={done >= weeklyGoal ? 'Ukens mål er nådd' : 'Ukens mål'}>
      {done} av {weeklyGoal} dager med økt
    </LinkCard>
  );
}

function SessionHero() {
  const data = useData();
  const session = useSession();
  const open = isOpen(session);

  if (!open && data.sessionDays.includes(dayKey())) {
    return (
      <section className="hero session-hero">
        <HeroPiece />
        <h2><CheckIcon /> Ferdig for i dag</h2>
        <p>Dagens økt er gjort. Vil du fortsette, setter vi sammen en ny.</p>
        <a className="button on-hero" href={href('okt')}>Ta en økt til</a>
      </section>
    );
  }
  const steps = open ? session.steps : planSession(data, Date.now());
  return (
    <section className="hero session-hero">
      <HeroPiece />
      <div>
        <h2>Dagens økt</h2>
        <p>{open ? `Du er på del ${session.index + 1} av ${steps.length}` : `Omtrent ${sessionMinutes(steps)} minutter`}</p>
      </div>
      <ul className="plain-list">
        {contents(steps, getBot(data.currentGame?.botId ?? suggestBot(data.ratings.bots.rating).id).name).map(([icon, text]) => <li key={text}>{icon}{text}</li>)}
      </ul>
      <a className="button on-hero" href={href('okt')}>{open ? 'Fortsett økten' : 'Start økten'}</a>
    </section>
  );
}

const HeroPiece = () => <span className="hero-mark" aria-hidden="true"><PieceImage color="w" type="N" /></span>;

function contents(steps: SessionStep[], bot: string): [icon: ReactNode, text: string][] {
  const count = (kind: SessionStep['kind']) => steps.filter((step) => step.kind === kind).length;
  const reviews = count('review');
  const puzzles = count('new');
  const line = steps.find((step) => step.kind === 'line');
  const list: [ReactNode, string][] = [];
  if (reviews) list.push([<RepeatIcon />, `${reviews} ${reviews === 1 ? 'puzzle' : 'puzzles'} å repetere`]);
  if (line) list.push([<OpeningIcon />, `Åpning: ${getOpening(line.opening)?.name}`]);
  if (puzzles) list.push([<PuzzleIcon />, `${puzzles} nye puzzles`]);
  for (const step of steps) {
    if (step.kind === 'lesson') list.push([<LearnIcon />, `Leksjon: ${step.lesson.title}`]);
    if (step.kind === 'endgame') list.push([<CrownIcon />, `Sluttspill: ${getEndgame(step.endgame)?.name}`]);
    if (step.kind === 'position') list.push([<PlayIcon />, `Stilling: ${step.position.title}`]);
    if (step.kind === 'game') list.push([<PlayIcon />, `Parti mot ${bot}`]);
  }
  return list;
}
