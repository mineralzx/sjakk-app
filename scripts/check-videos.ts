// Checks every link in src/content/videos.json against YouTube, and fills in the title and channel.
// To add a video: write { "url": "https://www.youtube.com/watch?v=…" } in the file, then run: npm run videos
import { readFileSync, writeFileSync } from 'node:fs';
import type { Video } from '../src/app/videos.ts';

const FILE = 'src/content/videos.json';
const videos = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, Video[]>;
const failed: string[] = [];

for (const [id, list] of Object.entries(videos)) {
  for (const [index, { url }] of list.entries()) {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`);
    if (!response.ok) {
      failed.push(`${id}: ${url} (HTTP ${response.status})`);
      continue;
    }
    const { title, author_name: channel } = await response.json() as { title: string; author_name: string };
    list[index] = { title: title.replace(/\s+/g, ' ').trim(), channel, url };
    console.log(`${id}: ${title} (${channel})`);
  }
}

writeFileSync(FILE, JSON.stringify(videos, null, 2) + '\n');
if (failed.length) {
  console.error(`\nNot found on YouTube:\n${failed.join('\n')}`);
  process.exitCode = 1;
}
