/**
 * Échanges privés ouverts en onglets dans le chat.
 *
 * Le lecteur ouvre un échange en choisissant un interlocuteur ; un message
 * privé reçu ouvre de lui-même l'onglet de son auteur. Fermer un onglet ne
 * supprime rien : l'échange se rouvre avec tout son historique.
 */
import { create } from "zustand";

interface PrivateTabsState {
  /** Interlocuteurs des onglets ouverts, dans l'ordre d'ouverture. */
  readonly peers: readonly string[];
  open(peerId: string): void;
  close(peerId: string): void;
  reset(): void;
}

export const usePrivateTabs = create<PrivateTabsState>()((set) => ({
  peers: [],

  open(peerId) {
    set((state) => (state.peers.includes(peerId) ? state : { peers: [...state.peers, peerId] }));
  },

  close(peerId) {
    set((state) => ({ peers: state.peers.filter((peer) => peer !== peerId) }));
  },

  reset() {
    set({ peers: [] });
  },
}));
