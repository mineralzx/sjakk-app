import data from '../content/videos.json';
import { VideoIcon } from './icons.tsx';

interface Video {
  title: string;
  url: string;
}

const videos = data as Record<string, Video[] | undefined>;

/** Videos the owner has chosen in videos.json, or a YouTube search when there are none. Opens in a new tab. */
export function VideoLinks({ id, search }: { id: string; search: string }) {
  const chosen = videos[id] ?? [];
  const links = chosen.length
    ? chosen
    : [{ title: 'Søk etter video på YouTube', url: `https://www.youtube.com/results?search_query=${encodeURIComponent(search)}` }];
  return (
    <>
      {links.map(({ title, url }) => (
        <a key={url} className="button" href={url} target="_blank" rel="noreferrer"><VideoIcon /> {title}</a>
      ))}
    </>
  );
}
