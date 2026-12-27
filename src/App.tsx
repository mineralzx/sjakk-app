import { useCallback, useEffect, useState } from 'react';
import { HomeIcon, LearnIcon, PlayIcon, ProgressIcon, PuzzleIcon } from './app/icons.tsx';
import { ROUTES, useRoute, type Route } from './app/router.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { ComingSoonPage } from './pages/ComingSoonPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { PuzzlePage } from './puzzles/PuzzlePage.tsx';
import { storage, type Settings } from './storage/index.ts';

const TABS = [
  { route: 'home', name: 'Hjem', Icon: HomeIcon },
  { route: 'puzzles', name: 'Puzzles', Icon: PuzzleIcon },
  { route: 'learn', name: 'Lær', Icon: LearnIcon },
  { route: 'play', name: 'Spill', Icon: PlayIcon },
  { route: 'progress', name: 'Fremgang', Icon: ProgressIcon },
] as const;

export function App() {
  const route = useRoute();
  const [settings, setSettings] = useState<Settings | null>(null);

  useEffect(() => {
    void storage.getSettings().then(setSettings);
  }, []);

  useEffect(() => {
    if (settings) document.documentElement.dataset.theme = settings.appearance;
  }, [settings]);

  const change = useCallback((patch: Partial<Settings>) => {
    setSettings((current) => current && { ...current, ...patch });
    void storage.saveSettings(patch);
  }, []);

  if (!settings) return null;
  return (
    <div className="app">
      <main>{renderPage(route, settings, change)}</main>
      <nav className="tabs" aria-label="Hovedmeny">
        {TABS.map(({ route: tab, name, Icon }) => (
          <a key={tab} href={ROUTES[tab]} aria-current={tab === route ? 'page' : undefined}>
            <Icon />
            {name}
          </a>
        ))}
      </nav>
    </div>
  );
}

function renderPage(route: Route, settings: Settings, onChange: (patch: Partial<Settings>) => void) {
  switch (route) {
    case 'home':
      return <HomePage settings={settings} onChange={onChange} />;
    case 'puzzles':
      return <PuzzlePage settings={settings} onChange={onChange} />;
    case 'learn':
      return <ComingSoonPage title="Lær" text="Her kommer kurs i regler, taktikk, matt og sluttspill." />;
    case 'play':
      return <ComingSoonPage title="Spill" text="Her kan du snart spille mot bots på ditt nivå." />;
    case 'progress':
      return <ComingSoonPage title="Fremgang" text="Her kan du snart følge ratingen din og se hva du bør øve på." />;
    case 'about':
      return <AboutPage settings={settings} onChange={onChange} />;
  }
}
