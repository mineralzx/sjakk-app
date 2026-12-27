/**
 * Builds public/puzzles/ from the Lichess puzzle database (CC0).
 *
 *   1. Download https://database.lichess.org/lichess_db_puzzle.csv.zst
 *   2. npm run puzzles -- <path to the file>
 *
 * The default path is data/lichess_db_puzzle.csv.zst, which git ignores.
 */
import { createReadStream, existsSync } from 'node:fs';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { createZstdDecompress } from 'node:zlib';
import { isLadderMate } from '../src/engine/motifs.ts';
import { THEMES } from '../src/puzzles/themes.ts';
import type { Puzzle, PuzzleBucket, PuzzleIndex } from '../src/puzzles/types.ts';
import {
  BUCKET_SIZE,
  MAX_RATING,
  MIN_RATING,
  type Candidate,
  mayBeLadderMate,
  parseCandidate,
  parseHeader,
  replay,
  selectBalanced,
} from './puzzle-selection.ts';

const TARGET_TOTAL = 20_000;
const LADDER_MATES_PER_BUCKET = 150;
const OUT_DIR = path.resolve(import.meta.dirname, '../public/puzzles');

const input = path.resolve(process.argv[2] ?? 'data/lichess_db_puzzle.csv.zst');
if (!existsSync(input)) {
  console.error(`Fant ikke ${input}\nLast ned filen fra https://database.lichess.org/#puzzles først.`);
  process.exit(1);
}

const bucketCount = (MAX_RATING - MIN_RATING) / BUCKET_SIZE;
const buckets: Candidate[][] = Array.from({ length: bucketCount }, () => []);

let columns: ReturnType<typeof parseHeader> | null = null;
let lineCount = 0;
let rest = '';

function readLine(line: string) {
  if (!columns) {
    columns = parseHeader(line);
    return;
  }
  lineCount++;
  const candidate = parseCandidate(line, columns);
  if (candidate) buckets[Math.floor((candidate.rating - MIN_RATING) / BUCKET_SIZE)]!.push(candidate);
}

const stream = createReadStream(input, { highWaterMark: 1 << 20 }).pipe(createZstdDecompress());
stream.setEncoding('utf8');
for await (const chunk of stream) {
  const lines = (rest + chunk).split('\n');
  rest = lines.pop()!;
  for (const line of lines) if (line) readLine(line);
}
if (rest) readLine(rest);
console.log(`Read ${lineCount} puzzles, ${buckets.reduce((sum, b) => sum + b.length, 0)} pass the quality filter.`);

await rm(OUT_DIR, { recursive: true, force: true });
await mkdir(OUT_DIR, { recursive: true });

const index: PuzzleIndex = {
  source: 'https://database.lichess.org/#puzzles',
  license: 'CC0-1.0',
  total: 0,
  buckets: [],
};

for (const [i, candidates] of buckets.entries()) {
  // Replaying games is slow, so stop when there are more than enough to choose from.
  let ladderMates = 0;
  for (const candidate of candidates.sort((a, b) => b.quality - a.quality)) {
    if (ladderMates === LADDER_MATES_PER_BUCKET) break;
    if (mayBeLadderMate(candidate) && isLadderMate(replay(candidate))) {
      candidate.themes.push('ladderMate');
      ladderMates++;
    }
  }

  const selected = selectBalanced(candidates, TARGET_TOTAL / bucketCount)
    .sort((a, b) => a.rating - b.rating || a.id.localeCompare(b.id));
  const puzzles: Puzzle[] = selected.map((candidate) => {
    const { id, fen, moves, rating, themes } = candidate;
    const end = replay(candidate); // Throws on an illegal move.
    if (!themes.includes('ladderMate') && isLadderMate(end)) themes.push('ladderMate');
    return { id, fen, moves, rating, themes };
  });

  const min = MIN_RATING + i * BUCKET_SIZE;
  const bucket: PuzzleBucket = {
    min,
    max: min + BUCKET_SIZE,
    file: `${String(min).padStart(4, '0')}.json`,
    count: puzzles.length,
    themes: Object.fromEntries(
      THEMES.map(({ id }) => [id, puzzles.filter((p) => p.themes.includes(id)).length] as const).filter(([, n]) => n > 0),
    ),
  };
  index.buckets.push(bucket);
  index.total += bucket.count;
  await writeFile(path.join(OUT_DIR, bucket.file), `[\n${puzzles.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
  console.log(`${bucket.file}  ${String(candidates.length).padStart(7)} candidates -> ${bucket.count}`, JSON.stringify(bucket.themes));
}

await writeFile(path.join(OUT_DIR, 'index.json'), `${JSON.stringify(index, null, 2)}\n`);
console.log(`Wrote ${index.total} puzzles to ${OUT_DIR}`);
