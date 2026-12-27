import data from '../content/videos.json';

export interface Video {
  title: string;
  channel: string;
  /** A YouTube link to one video, with `&t=141s` when it should start at the right chapter. */
  url: string;
}

/** Chosen videos for each lesson and opening. `npm run videos` checks them against YouTube. */
export const VIDEOS: Record<string, Video[] | undefined> = data;

/** Where in the video the link starts, such as "2:21". Undefined when it starts at the beginning. */
export function startTime(url: string): string | undefined {
  const seconds = Number(/[?&]t=(\d+)s/.exec(url)?.[1] ?? 0);
  return seconds ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}` : undefined;
}
