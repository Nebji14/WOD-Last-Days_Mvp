/**
 * Contexte audio unique de la page, partagé par les dés et la sonnerie du chat.
 *
 * Le navigateur garde le son suspendu tant que la page n'a reçu aucun geste :
 * chaque clic ou touche le réveille, jusqu'à ce qu'il tourne. Un seul contexte
 * évite qu'un son déclenché par un message reçu tombe sur un contexte neuf,
 * créé hors de tout geste et donc muet.
 */

let context: AudioContext | null = null;
let listening = false;

/** Le contexte audio, créé au besoin et réveillé s'il dort ; `null` hors navigateur. */
export function sharedAudio(): AudioContext | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") {
    return null;
  }
  context ??= new window.AudioContext();
  if (context.state === "suspended") {
    void context.resume().catch(() => undefined);
  }
  return context;
}

/** Réveille le son au premier geste sur la page ; sans effet après le premier appel. */
export function unlockAudioOnGesture(): void {
  if (listening || typeof window === "undefined") {
    return;
  }
  listening = true;
  const wake = (): void => {
    const ctx = sharedAudio();
    if (ctx === null || ctx.state === "running") {
      window.removeEventListener("pointerdown", wake, true);
      window.removeEventListener("keydown", wake, true);
    }
  };
  window.addEventListener("pointerdown", wake, true);
  window.addEventListener("keydown", wake, true);
}
