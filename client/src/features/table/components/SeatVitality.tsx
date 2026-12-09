"use client";

/**
 * Halo de l'étiquette d'un personnage, coloré selon sa santé.
 *
 * Indemne, rien ne se voit. Blessé, l'étiquette s'entoure d'une lueur qui
 * vire de l'ambre au rouge et bat de plus en plus vite ; hors de combat, elle
 * pulse lentement dans un rouge sombre ; mort, elle s'éteint. Chaque nouvelle
 * blessure secoue l'étiquette d'un éclair rouge, vu de toute la table.
 */
import { useState } from "react";

import { labels } from "@/shared/i18n";

import type { Vitality } from "../vitality";

const HALO: Record<Vitality, string> = {
  unhurt: "",
  grazed: "text-[#C9B06A] opacity-60",
  wounded: "animate-vital-pulse text-[#D9822B]",
  critical: "animate-vital-heartbeat text-[#E8574A]",
  down: "animate-vital-fade text-[#8E1B14]",
  dead: "text-[#55504a] opacity-80",
};

/** Couleur du libellé de l'état, à côté de « SANTÉ ». */
export const VITALITY_TEXT: Record<Vitality, string> = {
  unhurt: "text-ink-muted",
  grazed: "text-[#C9B06A]",
  wounded: "text-[#D9822B]",
  critical: "text-[#E8574A]",
  down: "text-[#C0392B]",
  dead: "text-ink-faint",
};

/**
 * Compte les coups reçus : chaque hausse du nombre de cases blessées en est un.
 *
 * @returns le nombre de coups vus depuis l'affichage, et l'état de la secousse
 *   avec la fonction qui l'arrête en fin d'animation.
 */
export function useWoundHits(wounds: number): {
  readonly hits: number;
  readonly shaking: boolean;
  readonly stopShaking: () => void;
} {
  const [seen, setSeen] = useState(wounds);
  const [hits, setHits] = useState(0);
  const [shaking, setShaking] = useState(false);
  if (wounds !== seen) {
    setSeen(wounds);
    if (wounds > seen) {
      setHits(hits + 1);
      setShaking(true);
    }
  }
  return { hits, shaking, stopShaking: () => setShaking(false) };
}

interface SeatVitalityProps {
  readonly vitality: Vitality;
  /** Coups reçus : chacun allume un éclair rouge. */
  readonly hits: number;
}

export function SeatVitality({ vitality, hits }: SeatVitalityProps) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute -inset-px rounded-md shadow-[0_0_18px_3px_currentColor,inset_0_0_14px_currentColor] transition-[color,opacity] duration-700 ${
          vitality === "unhurt" ? "opacity-0" : HALO[vitality]
        }`}
      />
      {hits > 0 && (
        <span
          key={hits}
          aria-hidden="true"
          className="animate-seat-hit pointer-events-none absolute inset-0 rounded-md bg-[#E8574A]/40"
        />
      )}
      {vitality !== "unhurt" && (
        <span className="sr-only">{labels.table.seat.vitality[vitality]}</span>
      )}
    </>
  );
}
