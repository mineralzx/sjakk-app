import { expect, it } from 'vitest';
import { LESSONS } from '../lessons/courses.ts';
import { OPENINGS } from '../openings/openings.ts';
import { startTime, VIDEOS } from './videos.ts';

const ids = [...LESSONS, ...OPENINGS].map(({ id }) => id);

it('has videos for lessons and openings that exist', () => {
  expect(Object.keys(VIDEOS).filter((id) => !ids.includes(id))).toEqual([]);
});

// Only links to one video, never to a search or a channel. `npm run videos` checks that they exist.
it.each(ids)('%s has one or two videos', (id) => {
  const videos = VIDEOS[id] ?? [];
  expect(videos.length).toBeGreaterThanOrEqual(1);
  expect(videos.length).toBeLessThanOrEqual(2);
  for (const { title, channel, url } of videos) {
    expect(url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=[\w-]{11}(&t=\d+s)?$/);
    expect(title.length).toBeGreaterThan(3);
    expect(channel.length).toBeGreaterThan(3);
  }
});

it('reads where the video starts', () => {
  expect(startTime('https://www.youtube.com/watch?v=JMZJ9P2Hnq0&t=141s')).toBe('2:21');
  expect(startTime('https://www.youtube.com/watch?v=OCSbzArwB10&t=605s')).toBe('10:05');
  expect(startTime('https://www.youtube.com/watch?v=OCSbzArwB10')).toBeUndefined();
});
