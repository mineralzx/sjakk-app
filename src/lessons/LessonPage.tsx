import { go, href } from '../app/router.ts';
import { PageHeader } from '../app/ui.tsx';
import { getLesson } from './courses.ts';
import { LessonPlayer } from './LessonPlayer.tsx';

export function LessonPage({ lessonId }: { lessonId: string }) {
  const lesson = getLesson(lessonId);
  if (!lesson) {
    return (
      <div className="page">
        <PageHeader title="Fant ikke leksjonen" lead="Adressen kan være feil eller gammel." back={href('laer')} />
        <a className="button primary" href={href('laer')}>Se alle leksjonene</a>
      </div>
    );
  }
  return <LessonPlayer key={lesson.id} lesson={lesson} back={href('laer')} onDone={() => go('laer')} doneLabel="Ferdig" />;
}
