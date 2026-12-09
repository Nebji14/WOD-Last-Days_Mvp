/**
 * État de santé d'un personnage, tel que la table le montre sur son étiquette.
 *
 * Il se lit sur la piste de blessures : sans malus, égratigné ; −1, blessé ;
 * −2, l'avant-dernière case, grièvement blessé ; la piste pleine met hors de
 * combat, et tout aggravé, c'est la mort.
 */
import { healthState, woundPenalty } from "@/features/sheet/health";

export type Vitality = "unhurt" | "grazed" | "wounded" | "critical" | "down" | "dead";

export function vitalityOf(track: string, capacity: number): Vitality {
  if (track.length === 0 || capacity === 0) {
    return "unhurt";
  }
  const state = healthState(track, capacity);
  if (state === "dead") {
    return "dead";
  }
  if (state !== "fine") {
    return "down";
  }
  const penalty = woundPenalty(track, capacity);
  if (penalty <= -2) {
    return "critical";
  }
  return penalty < 0 ? "wounded" : "grazed";
}
