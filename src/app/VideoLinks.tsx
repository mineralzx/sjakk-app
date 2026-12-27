import { VideoIcon } from './icons.tsx';
import { startTime, VIDEOS } from './videos.ts';

/** The chosen videos for a lesson or an opening. They open on YouTube in a new tab. */
export function VideoLinks({ id }: { id: string }) {
  return (
    <div className="video-links">
      {VIDEOS[id]?.map(({ title, channel, url }) => {
        const start = startTime(url);
        return (
          <a key={url} className="link-card" href={url} target="_blank" rel="noreferrer">
            <span className="link-card-icon"><VideoIcon /></span>
            <span className="link-card-text">
              <strong lang="en">{title}</strong>
              <span>{channel}{start && `, starter på ${start}`}</span>
            </span>
          </a>
        );
      })}
    </div>
  );
}
