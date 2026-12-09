/**
 * Bruit des dés, synthétisé dans le navigateur : aucun fichier à charger.
 *
 * Chaque choc mêle le tintement du dé (résonances aiguës) et le « toc » d'une
 * table en bois, plus forts pour un choc violent. Des enregistrements déposés
 * dans le projet remplacent cette synthèse. Le navigateur n'autorise le son qu'après un
 * geste du joueur : le contexte audio est réveillé au premier clic ou touche.
 */
import { loadSamples, pickSample } from "./soundSamples";
import type { Impact } from "./three/simulate";

/** Durée d'une image de la simulation, en secondes. */
const FRAME_SECONDS = 1 / 60;
const MASTER_VOLUME = 0.55;
/** Au-delà, les chocs d'un même lancer se confondent : inutile de tous les jouer. */
const MAX_IMPACTS = 40;

let context: AudioContext | null = null;
let noise: AudioBuffer | null = null;
let primed = false;

function audio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") {
    return null;
  }
  if (context === null) {
    context = new window.AudioContext();
    loadSamples(context);
  }
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
  return context;
}

function noiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noise === null) {
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.12), ctx.sampleRate);
    const samples = noise.getChannelData(0);
    for (let index = 0; index < samples.length; index += 1) {
      samples[index] = Math.random() * 2 - 1;
    }
  }
  return noise;
}

/** Enveloppe d'un son percussif : montée immédiate, extinction rapide. */
function envelope(ctx: AudioContext, at: number, peak: number, decay: number): GainNode {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + 0.0015);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  gain.connect(ctx.destination);
  return gain;
}

function jitter(value: number, spread: number): number {
  return value * (1 + (Math.random() * 2 - 1) * spread);
}

/** Résonances d'un dé en résine : quelques fréquences aiguës, non harmoniques. */
const DIE_MODES = [2900, 4300, 6100, 8300] as const;

/** Le dé qui tinte : bruit bref filtré sur ses résonances propres. */
function dieRing(ctx: AudioContext, at: number, level: number): void {
  DIE_MODES.forEach((mode, index) => {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = jitter(mode, 0.08);
    filter.Q.value = 18;
    const decay = jitter(0.05 - index * 0.008, 0.25);
    source.connect(filter).connect(envelope(ctx, at, level * (1.6 - index * 0.3), decay));
    source.start(at, Math.random() * 0.05, decay + 0.01);
  });
}

/** La table qui encaisse : un « toc » de bois, grave et très court. */
function tableKnock(ctx: AudioContext, at: number, level: number): void {
  const body = ctx.createOscillator();
  body.type = "sine";
  body.frequency.setValueAtTime(jitter(190, 0.15), at);
  body.frequency.exponentialRampToValueAtTime(110, at + 0.05);
  body.connect(envelope(ctx, at, level * 0.9, jitter(0.06, 0.2)));
  body.start(at);
  body.stop(at + 0.09);

  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = jitter(1200, 0.2);
  source.connect(filter).connect(envelope(ctx, at, level * 0.5, 0.025));
  source.start(at, Math.random() * 0.05, 0.04);
}

function playSample(ctx: AudioContext, at: number, sample: AudioBuffer, level: number): void {
  const source = ctx.createBufferSource();
  source.buffer = sample;
  source.playbackRate.value = jitter(1, 0.06);
  const gain = ctx.createGain();
  gain.gain.value = level * 1.6;
  source.connect(gain).connect(ctx.destination);
  source.start(at);
}

/** Un choc : enregistrement s'il y en a, sinon dé qui tinte sur une table en bois. */
function clack(ctx: AudioContext, at: number, strength: number): void {
  const level = MASTER_VOLUME * (0.12 + 0.88 * strength);
  const sample = pickSample();
  if (sample !== null) {
    playSample(ctx, at, sample, level);
    return;
  }
  // Un dé qui roule frotte plus qu'il ne frappe : la table domine moins.
  dieRing(ctx, at, level * 0.5);
  tableKnock(ctx, at, level * (0.3 + 0.7 * strength));
}

/** Réveille le son au premier geste du joueur ; sans effet après le premier appel. */
export function primeDiceSound(): void {
  if (primed || typeof window === "undefined") {
    return;
  }
  primed = true;
  const wake = (): void => {
    audio();
  };
  window.addEventListener("pointerdown", wake, { once: true, capture: true });
  window.addEventListener("keydown", wake, { once: true, capture: true });
}

/** Joue un choc tout de suite. */
export function playImpact(strength: number): void {
  const ctx = audio();
  if (ctx !== null && ctx.state === "running") {
    clack(ctx, ctx.currentTime, strength);
  }
}

/** Programme les chocs d'un lancer entier, à partir de maintenant. */
export function playImpacts(impacts: readonly Impact[]): void {
  const ctx = audio();
  if (ctx === null || ctx.state !== "running") {
    return;
  }
  const start = ctx.currentTime + 0.02;
  impacts.slice(0, MAX_IMPACTS).forEach((impact) => {
    clack(ctx, start + impact.frame * FRAME_SECONDS, impact.strength);
  });
}
