import { RepeatIcon } from '../app/icons.tsx';
import { href } from '../app/router.ts';
import { useData } from '../app/store.ts';
import { LinkCard, PageHeader } from '../app/ui.tsx';
import { PieceImage } from '../board/pieces.tsx';
import { answerTo, OPENINGS, recommendedOpenings } from './openings.ts';
import { countPractised, dueLines } from './schedule.ts';
import type { Opening } from './types.ts';
import './openings.css';

export function OpeningsPage() {
  const { ratings, reviews } = useData();
  const due = dueLines(reviews, Date.now());
  const recommended = recommendedOpenings(ratings.puzzles.rating);
  const others = OPENINGS.filter((opening) => !recommended.includes(opening)).sort((a, b) => a.level - b.level);
  const { practised, total } = countPractised(reviews, OPENINGS);

  const card = (opening: Opening, showLevel: boolean) => {
    const own = countPractised(reviews, [opening]);
    const ready = due.filter((line) => line.opening === opening).length;
    return (
      <LinkCard
        key={opening.id} href={href('laer', 'apninger', opening.id)} title={opening.name}
        icon={<PieceImage color={opening.color} type="K" />}
      >
        {opening.summary}
        <span className="opening-facts">
          {opening.color === 'b' && <span>Mot {answerTo(opening)}</span>}
          {showLevel && <span>Passer fra rating {opening.level}</span>}
          <span>{own.practised} av {own.total} linjer øvd</span>
          {ready > 0 && <strong>{ready} klar i dag</strong>}
        </span>
      </LinkCard>
    );
  };

  const byColor = (openings: Opening[], showLevel: boolean) => (['w', 'b'] as const).map((color) => {
    const own = openings.filter((opening) => opening.color === color);
    return own.length > 0 && (
      <section key={color} className="opening-group">
        <h3>{color === 'w' ? 'Når du har hvit' : 'Når du har svart'}</h3>
        {own.map((opening) => card(opening, showLevel))}
      </section>
    );
  });

  return (
    <div className="page">
      <PageHeader
        title="Åpninger" back={href('laer')}
        lead={practised ? `Du har øvd på ${practised} av ${total} linjer.` : 'Lær de første trekkene, og hvorfor de spilles.'}
      />
      <LinkCard href={href('laer', 'apninger', 'repeter')} icon={<RepeatIcon />} title="Repeter åpninger" badge={due.length || undefined}>
        {due.length ? `${due.length} ${due.length === 1 ? 'linje er klar' : 'linjer er klare'} i dag` : 'Ingenting å repetere i dag'}
      </LinkCard>
      <h2>Anbefalt for deg</h2>
      {byColor(recommended, false)}
      {others.length > 0 && (
        <>
          <h2>Flere åpninger</h2>
          {byColor(others, true)}
        </>
      )}
    </div>
  );
}
