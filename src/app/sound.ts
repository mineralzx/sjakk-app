import { getData } from './store.ts';
import type { SoundLevel } from '../storage/index.ts';

/**
 * All sounds are made here with Web Audio, so there are no files to download and no licences to follow.
 * A sound is a few layers on top of each other: the pieces are short knocks, the results are small bells.
 */
interface Layer {
  wave: 'sine' | 'triangle' | 'noise';
  /** Pitch in Hz, sliding to `to`. For noise: the pitch it is filtered around. */
  from: number;
  to?: number;
  /** Seconds after the sound starts. */
  at: number;
  length: number;
  gain: number;
}

/** Wood against wood: a click, a body, and a little ring. */
const knock = (pitch: number, gain: number, at = 0): Layer[] => [
  { wave: 'noise', from: pitch * 8, at, length: 0.03, gain: gain * 1.4 },
  { wave: 'sine', from: pitch * 1.6, to: pitch, at, length: 0.1, gain },
  { wave: 'triangle', from: pitch * 4.2, to: pitch * 3.6, at, length: 0.04, gain: gain * 0.3 },
];

const bell = (pitch: number, at: number, gain = 0.26, length = 0.32): Layer[] => [
  { wave: 'sine', from: pitch, at, length, gain },
  { wave: 'sine', from: pitch * 3, at, length: length * 0.35, gain: gain * 0.16 },
];

const [C4, Eb4, G4, C5, D5, E5, G5, A5, C6, E6] = [261.6, 311.1, 392, 523.3, 587.3, 659.3, 784, 880, 1046.5, 1318.5] as const;

/** Bells after a move start a little late, so the piece lands first. */
export const SOUNDS = {
  move: knock(190, 0.55),
  capture: [...knock(145, 0.7), ...knock(270, 0.5, 0.05)],
  castle: [...knock(190, 0.5), ...knock(165, 0.55, 0.11)],
  check: [...knock(190, 0.55), ...bell(A5, 0.05, 0.2, 0.14), ...bell(A5, 0.15, 0.2, 0.2)],
  promote: [...knock(190, 0.5), ...bell(C5, 0.06, 0.2), ...bell(G5, 0.13, 0.2), ...bell(E6, 0.2, 0.2)],
  start: [...bell(G4, 0), ...bell(C5, 0.11)],
  right: [...bell(E5, 0.1, 0.18, 0.2), ...bell(A5, 0.18, 0.18, 0.26)],
  solved: [...bell(C5, 0.1), ...bell(E5, 0.18), ...bell(G5, 0.26), ...bell(C6, 0.34, 0.28, 0.6)],
  wrong: [
    { wave: 'triangle', from: 233, to: 208, at: 0, length: 0.16, gain: 0.42 },
    { wave: 'triangle', from: 185, to: 156, at: 0.13, length: 0.26, gain: 0.42 },
  ],
  win: [
    ...bell(C5, 0), ...bell(E5, 0.12), ...bell(G5, 0.24),
    ...bell(C5, 0.4, 0.16, 0.9), ...bell(G5, 0.4, 0.16, 0.9), ...bell(C6, 0.4, 0.26, 1),
  ],
  loss: [...bell(G4, 0, 0.28, 0.4), ...bell(Eb4, 0.2, 0.28, 0.4), ...bell(C4, 0.4, 0.32, 0.8)],
  draw: [...bell(D5, 0, 0.24, 0.35), ...bell(D5, 0.2, 0.24, 0.5)],
  done: [
    ...bell(G4, 0), ...bell(C5, 0.1), ...bell(E5, 0.2), ...bell(G5, 0.3),
    ...bell(E5, 0.46, 0.15, 1), ...bell(C6, 0.46, 0.24, 1.1), ...bell(E6, 0.46, 0.12, 0.9),
  ],
  tap: [
    { wave: 'noise', from: 2400, at: 0, length: 0.012, gain: 0.22 },
    { wave: 'sine', from: 640, to: 520, at: 0, length: 0.03, gain: 0.1 },
  ],
} satisfies Record<string, Layer[]>;

export type Sound = keyof typeof SOUNDS;

const VOLUME: Record<SoundLevel, number> = { off: 0, low: 0.3, high: 0.9 };

/** Sets up every layer of a sound on the clock of the audio context. */
export function schedule(audio: BaseAudioContext, output: AudioNode, sound: Sound, volume: number, start: number) {
  for (const { wave, from, to = from, at, length, gain } of SOUNDS[sound] as Layer[]) {
    const [begin, end] = [start + at, start + at + length];
    const level = audio.createGain();
    // A very short rise avoids a click, and the fall is like something that rings out.
    level.gain.setValueAtTime(0.0001, begin);
    level.gain.exponentialRampToValueAtTime(gain * volume, begin + 0.003);
    level.gain.exponentialRampToValueAtTime(0.0001, end);
    level.connect(output);
    if (wave === 'noise') {
      const source = audio.createBufferSource();
      source.buffer = noise(audio);
      const filter = audio.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = from;
      source.connect(filter).connect(level);
      source.start(begin);
      source.stop(end);
    } else {
      const source = audio.createOscillator();
      source.type = wave;
      source.frequency.setValueAtTime(from, begin);
      source.frequency.exponentialRampToValueAtTime(to, end);
      source.connect(level);
      source.start(begin);
      source.stop(end);
    }
  }
}

let noiseBuffer: AudioBuffer | null = null;

function noise(audio: BaseAudioContext): AudioBuffer {
  if (noiseBuffer?.sampleRate === audio.sampleRate) return noiseBuffer;
  noiseBuffer = audio.createBuffer(1, audio.sampleRate / 10, audio.sampleRate);
  const samples = noiseBuffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return noiseBuffer;
}

let context: AudioContext | null = null;
let lastPlayed = 0;

/** Browsers only allow sound after the player has touched the page, so this is called from there too. */
function wake(): AudioContext | null {
  if (typeof AudioContext === 'undefined' || getData().settings.sound === 'off') return null;
  if (!context) {
    context = new AudioContext();
    // iPhones: play along with the player's own music, and keep quiet when the phone is on silent.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
  }
  if (context.state !== 'running') void context.resume().catch(() => {});
  return context;
}

export function play(sound: Sound) {
  if (typeof document === 'undefined' || document.hidden) return;
  // Before the first touch the browser would save the sound for later, and play it at the wrong time.
  if (navigator.userActivation?.hasBeenActive === false) return;
  const audio = wake();
  if (!audio) return;
  const now = performance.now();
  // A button that already made a better sound does not need its own.
  if (sound === 'tap' && now - lastPlayed < 60) return;
  lastPlayed = now;
  schedule(audio, audio.destination, sound, VOLUME[getData().settings.sound], audio.currentTime + 0.005);
}

/** A small tap for every button and link in the app. The board has its own sounds. */
export function listenForTaps() {
  document.addEventListener('pointerup', wake, { capture: true });
  document.addEventListener('keydown', wake, { capture: true });
  document.addEventListener('click', ({ target }) => {
    if (target instanceof Element && target.closest('button, a, input') && !target.closest('.board')) play('tap');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) void context?.suspend().catch(() => {});
    else if (context) wake();
  });
}
