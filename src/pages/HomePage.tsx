import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { PieceImage } from '../board/pieces.tsx';

export function HomePage() {
  const { settings } = useData();
  if (!settings.profile) {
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
  return (
    <div className="page">
      <h1>Hei igjen!</h1>
      <a className="button primary wide" href={href('puzzles', 'anbefalt')}>Løs puzzles</a>
    </div>
  );
}
