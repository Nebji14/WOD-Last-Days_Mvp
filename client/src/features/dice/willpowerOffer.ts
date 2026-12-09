/**
 * Proposition faite au lanceur d'ajouter sa Volonté au jet qu'il vient de finir.
 *
 * Elle reste ouverte un court moment ; le serveur accepte un peu plus tard,
 * pour qu'un clic de dernière seconde ne soit pas refusé.
 */
import { create } from "zustand";

import type { Roll } from "./model";

/** Durée pendant laquelle l'écran propose la Volonté. */
export const OFFER_MS = 20000;

interface OfferState {
  readonly roll: Roll | null;
  offer(roll: Roll): void;
  dismiss(): void;
}

export const useWillpowerOffer = create<OfferState>()((set) => ({
  roll: null,
  offer: (roll) => set({ roll }),
  dismiss: () => set({ roll: null }),
}));
