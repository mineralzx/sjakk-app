import { useSyncExternalStore } from 'react';

/** Hash routes: GitHub Pages cannot rewrite paths, and this needs no server support. */
export const ROUTES = {
  home: '#/',
  puzzles: '#/puzzles',
  learn: '#/laer',
  play: '#/spill',
  progress: '#/fremgang',
  about: '#/om',
} as const;

export type Route = keyof typeof ROUTES;

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return (Object.keys(ROUTES) as Route[]).find((route) => ROUTES[route] === hash) ?? 'home';
}
