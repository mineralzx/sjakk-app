import { useSyncExternalStore } from 'react';

/** Hash routes: GitHub Pages cannot rewrite paths, and this needs no server support. */
export const href = (...parts: string[]) => `#/${parts.join('/')}`;

export function go(...parts: string[]) {
  window.location.hash = href(...parts);
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** '#/laer/gaffel' -> ['laer', 'gaffel'] */
export function usePath(): string[] {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash);
  return hash.replace(/^#\/?/, '').split('/').filter(Boolean);
}
