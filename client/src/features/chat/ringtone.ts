/**
 * Sonnerie des messages du MJ : un gadget d'espion qui sonne.
 *
 * C'est l'enregistrement `public/sounds/gm-ring.mp3`, choisi par le groupe ;
 * s'il manque, une sonnerie synthétisée le remplace.
 */
const RING_FILE = "/sounds/gm-ring.mp3";
/** Silence au début du fichier, sauté. */
const RING_OFFSET = 0.55;
/** Le fichier est enregistré bas : il est rehaussé, puis limité. */
const RING_GAIN = 2.8;
const VOLUME = 0.22;
/** Deux salves de bips montants, façon montre-gadget. */
const PATTERN: readonly (readonly [number, number])[] = [
  [1318, 0],
  [1568, 0.09],
  [2093, 0.18],
  [1568, 0.27],
  [2093, 0.36],
  [1318, 0.62],
  [1568, 0.71],
  [2093, 0.8],
  [1568, 0.89],
  [2637, 0.98],
];
const NOTE_SECONDS = 0.075;

let context: AudioContext | null = null;
let recording: Promise<AudioBuffer | null> | null = null;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") {
    return null;
  }
  context ??= new window.AudioContext();
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
  return context;
}

async function loadRecording(ctx: AudioContext): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(RING_FILE);
    return response.ok ? await ctx.decodeAudioData(await response.arrayBuffer()) : null;
  } catch {
    // Pas de fichier : la sonnerie synthétisée suffit.
    return null;
  }
}

function beep(ctx: AudioContext, frequency: number, at: number): void {
  const oscillator = ctx.createOscillator();
  oscillator.type = "square";
  oscillator.frequency.value = frequency;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(VOLUME, at + 0.005);
  gain.gain.setValueAtTime(VOLUME, at + NOTE_SECONDS - 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + NOTE_SECONDS);
  oscillator.connect(gain).connect(ctx.destination);
  oscillator.start(at);
  oscillator.stop(at + NOTE_SECONDS + 0.01);
}

/** Fait sonner le chat ; sans effet tant que le navigateur bloque le son. */
export async function playGmRing(): Promise<void> {
  const ctx = audio();
  if (ctx === null) {
    return;
  }
  recording ??= loadRecording(ctx);
  const buffer = await recording;
  if (ctx.state !== "running") {
    return;
  }
  const start = ctx.currentTime + 0.02;
  if (buffer !== null) {
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = RING_GAIN;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -4;
    limiter.ratio.value = 12;
    limiter.attack.value = 0.002;
    source.connect(gain).connect(limiter).connect(ctx.destination);
    source.start(start, RING_OFFSET);
    return;
  }
  PATTERN.forEach(([frequency, offset]) => beep(ctx, frequency, start + offset));
}
