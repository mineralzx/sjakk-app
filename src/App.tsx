import { useEffect, useState } from 'react';
import { HomeIcon, LearnIcon, PlayIcon, ProgressIcon, PuzzleIcon } from './app/icons.tsx';
import { href, usePath } from './app/router.ts';
import { loadData, useData } from './app/store.ts';
import { PieceDefs } from './board/pieces.tsx';
import { EndgamePage, EndgamesPage } from './endgames/EndgamesPage.tsx';
import { LearnPage } from './lessons/LearnPage.tsx';
import { LessonPage } from './lessons/LessonPage.tsx';
import { LinePage } from './openings/LinePage.tsx';
import { OpeningPage } from './openings/OpeningPage.tsx';
import { OpeningsPage } from './openings/OpeningsPage.tsx';
import { AboutPage } from './pages/AboutPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PlacementPage } from './pages/PlacementPage.tsx';
import { GamePage } from './play/GamePage.tsx';
import { PlayPage } from './play/PlayPage.tsx';
import { ImportPage } from './review/ImportPage.tsx';
import { ReviewPage } from './review/ReviewPage.tsx';
import { ProgressPage } from './progress/ProgressPage.tsx';
import { WeekPage } from './progress/WeekPage.tsx';
import { PuzzlesPage } from './puzzles/PuzzlesPage.tsx';
import { THEMES } from './puzzles/themes.ts';
import { StreakPage } from './puzzles/StreakPage.tsx';
import { TrainingPage } from './puzzles/TrainingPage.tsx';
import { SessionPage } from './session/SessionPage.tsx';

/** Every section has its own accent colour, set in styles.css. */
const TABS = [
  { section: 'hjem', path: [], name: 'Hjem', Icon: HomeIcon },
  { section: 'puzzles', path: ['puzzles'], name: 'Puzzles', Icon: PuzzleIcon },
  { section: 'laer', path: ['laer'], name: 'Lær', Icon: LearnIcon },
  { section: 'spill', path: ['spill'], name: 'Spill', Icon: PlayIcon },
  { section: 'fremgang', path: ['fremgang'], name: 'Fremgang', Icon: ProgressIcon },
];

export function App() {
  const path = usePath();
  const { settings } = useData();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    void loadData().then(() => setReady(true));
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = settings.appearance;
    document.documentElement.dataset.board = settings.board;
  }, [settings]);

  const route = path.join('/');
  useEffect(() => {
    // Braces matter: scrollTo returns a promise in newer browsers.
    void window.scrollTo(0, 0);
  }, [route]);

  if (!ready) return null;
  const section = TABS.find((tab) => tab.section === path[0])?.section ?? 'hjem';
  return (
    <div className="app" data-section={section}>
      <PieceDefs />
      <main>{renderPage(path)}</main>
      <nav className="tabs" aria-label="Hovedmeny">
        {TABS.map(({ section: id, path: tabPath, name, Icon }) => (
          <a key={id} href={href(...tabPath)} data-section={id} aria-current={id === section ? 'page' : undefined}>
            <Icon />
            {name}
          </a>
        ))}
      </nav>
    </div>
  );
}

function renderPage([page, first, second, third]: string[]) {
  switch (page) {
    case 'puzzles': {
      if (first === 'anbefalt') return <TrainingPage key="anbefalt" mode={{ kind: 'recommended' }} />;
      if (first === 'repeter') return <TrainingPage key="repeter" mode={{ kind: 'mistakes' }} />;
      if (first === 'rekke') return <StreakPage />;
      const theme = first === 'tema' && THEMES.find(({ id }) => id === second);
      return theme ? <TrainingPage key={theme.id} mode={{ kind: 'theme', theme: theme.id }} /> : <PuzzlesPage />;
    }
    case 'laer':
      if (first === 'kurs' && second) return <LessonPage key={second} lessonId={second} />;
      if (first === 'sluttspill') return second ? <EndgamePage key={second} endgameId={second} /> : <EndgamesPage />;
      if (first !== 'apninger') return <LearnPage />;
      if (second === 'repeter') return <LinePage key="repeter" />;
      if (second && third) return <LinePage key={`${second}/${third}`} openingId={second} lineId={third} />;
      return second ? <OpeningPage key={second} openingId={second} /> : <OpeningsPage />;
    case 'spill':
      if (first === 'parti') return <GamePage />;
      if (first === 'importer') return <ImportPage />;
      if (first === 'apning' && second) return <PlayPage key={`${second}/${third}`} openingId={second} lineId={third} />;
      return first === 'analyse' && second ? <ReviewPage key={second} gameId={second} /> : <PlayPage />;
    case 'fremgang':
      return first === 'uke' ? <WeekPage /> : <ProgressPage />;
    case 'okt':
      return <SessionPage />;
    case 'nivatest':
      return <PlacementPage />;
    case 'innstillinger':
      return <AboutPage />;
    default:
      return <HomePage />;
  }
}
