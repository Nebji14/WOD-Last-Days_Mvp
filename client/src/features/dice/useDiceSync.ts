"use client";

/**
 * Reçoit les vagues de dés de la table et les met en file d'affichage.
 *
 * Un jet secret du MJ peut être entendu sans être vu : seul le nombre de dés
 * arrive, et un lancer simulé sur place en donne le bruit.
 */
import { useEffect } from "react";

import { isRecord } from "@/shared/api/client";
import type { RealtimeClient } from "@/shared/realtime/client";

import { parseRoll } from "./model";
import { playImpacts, primeDiceSound } from "./sound";
import { useDiceStore } from "./store";

/** Garde-fou : le serveur ne lance jamais plus de dés. */
const MAX_HEARD_DICE = 40;

async function hearThrow(count: number): Promise<void> {
  // La physique n'est chargée qu'au besoin, comme la scène 3D.
  const { simulateThrow } = await import("./three/simulate");
  const values = Array.from({ length: Math.min(count, MAX_HEARD_DICE) }, () => 1);
  playImpacts(simulateThrow(values, Math.random).impacts);
}

export function useDiceSync(realtime: RealtimeClient | null): void {
  useEffect(() => {
    if (realtime === null) {
      return;
    }
    primeDiceSound();
    const unsubscribeRoll = realtime.on("dice.roll", (data) => {
      const roll = parseRoll(data);
      if (roll !== null) {
        useDiceStore.getState().receive(roll);
      }
    });
    const unsubscribeHeard = realtime.on("dice.heard", (data) => {
      if (isRecord(data) && typeof data.dice === "number" && data.dice > 0) {
        hearThrow(data.dice).catch((error: unknown) => console.warn("Dés inaudibles", error));
      }
    });
    return () => {
      unsubscribeRoll();
      unsubscribeHeard();
      useDiceStore.getState().reset();
    };
  }, [realtime]);
}
