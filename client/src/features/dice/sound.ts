/**
 * Bruit des dés, synthétisé dans le navigateur : aucun fichier à charger.
 *
 * Chaque choc est un claquement court (bruit filtré) et un « toc » sourd, plus
 * forts pour un choc violent. Le navigateur n'autorise le son qu'après un
 * geste du joueur : le contexte audio est réveillé au premier clic ou touche.
 */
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
  context ??= new window.AudioContext();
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
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), at + 0.002);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + decay);
  gain.connect(ctx.destination);
  return gain;
}

function clack(ctx: AudioContext, at: number, strength: number): void {
  const level = MASTER_VOLUME * (0.15 + 0.85 * strength);
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = 2200 + Math.random() * 2200;
  filter.Q.value = 1.4;
  source.connect(filter).connect(envelope(ctx, at, level, 0.05 + Math.random() * 0.03));
  source.start(at, Math.random() * 0.05, 0.09);

  const knock = ctx.createOscillator();
  knock.frequency.value = 650 + Math.random() * 450;
  knock.connect(envelope(ctx, at, level * 0.35, 0.04));
  knock.start(at);
  knock.stop(at + 0.06);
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
