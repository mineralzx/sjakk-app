import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
// Before the app, so that the styles of a single component can override the shared ones.
import '@fontsource-variable/bricolage-grotesque/index.css';
import './styles.css';
import { App } from './App.tsx';
import { listenForTaps } from './app/sound.ts';

listenForTaps();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
