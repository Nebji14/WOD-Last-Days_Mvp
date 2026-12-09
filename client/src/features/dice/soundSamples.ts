/**
 * Enregistrements facultatifs de chocs de dés.
 *
 * Des fichiers déposés dans `public/sounds/dice/` (`impact-1.ogg` à
 * `impact-4.ogg`, sons libres de droits) remplacent le son synthétisé. S'ils
 * manquent, rien n'est signalé : la synthèse prend le relais.
 */
const SAMPLE_URLS = [1, 2, 3, 4].map((index) => `/sounds/dice/impact-${index}.ogg`);

let loading: Promise<readonly AudioBuffer[]> | null = null;
let samples: readonly AudioBuffer[] = [];

async function loadOne(ctx: AudioContext, url: string): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      return null;
    }
    return await ctx.decodeAudioData(await response.arrayBuffer());
  } catch {
    // Fichier absent ou illisible : la synthèse le remplace.
    return null;
  }
}

/** Charge les enregistrements une seule fois, en arrière-plan. */
export function loadSamples(ctx: AudioContext): void {
  loading ??= Promise.all(SAMPLE_URLS.map((url) => loadOne(ctx, url))).then((buffers) => {
    samples = buffers.filter((buffer): buffer is AudioBuffer => buffer !== null);
    return samples;
  });
}

/** Un enregistrement au hasard, ou `null` s'il n'y en a aucun. */
export function pickSample(): AudioBuffer | null {
  if (samples.length === 0) {
    return null;
  }
  return samples[Math.floor(Math.random() * samples.length)] ?? null;
}
