/**
 * Enregistrement d'un lancer de dés (`public/sounds/dice/roll.mp3`).
 *
 * Il est joué en entier à chaque lancer. S'il manque, rien n'est signalé : la
 * synthèse prend le relais.
 */
const ROLL_URL = "/sounds/dice/roll.mp3";
/** Silence au début du fichier, sauté pour coller au premier choc. */
export const ROLL_OFFSET = 0.45;
/** Le fichier est enregistré bas : il est rehaussé, puis limité. */
export const ROLL_GAIN = 2.6;

let loading: Promise<AudioBuffer | null> | null = null;
let recording: AudioBuffer | null = null;
let unavailable = false;

async function loadRoll(ctx: AudioContext): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(ROLL_URL);
    return response.ok ? await ctx.decodeAudioData(await response.arrayBuffer()) : null;
  } catch {
    // Fichier absent ou illisible : la synthèse le remplace.
    return null;
  }
}

/** Charge l'enregistrement une seule fois, en arrière-plan. */
export function loadSamples(ctx: AudioContext): void {
  loading ??= loadRoll(ctx).then((buffer) => {
    recording = buffer;
    unavailable = buffer === null;
    return buffer;
  });
}

/** L'enregistrement du lancer, ou `null` s'il n'est pas (encore) chargé. */
export function rollRecording(): AudioBuffer | null {
  return recording;
}

/** Vrai si le fichier n'a pas pu être chargé : la synthèse le remplace. */
export function rollUnavailable(): boolean {
  return unavailable;
}
