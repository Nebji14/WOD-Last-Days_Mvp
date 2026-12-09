/**
 * Messages non lus de chaque rubrique, et sonnerie des messages du MJ.
 *
 * Un message reçu d'un autre participant allume le voyant de sa rubrique
 * jusqu'à ce que le lecteur la regarde. Un message du MJ dans sa rubrique fait
 * en plus vibrer le chat et sonner, chez les joueurs.
 */
import { create } from "zustand";

import type { Channel } from "./api";

interface AlertsState {
  readonly unread: Readonly<Record<Channel, number>>;
  /** Croît à chaque message du MJ dans sa rubrique : déclenche vibration et sonnerie. */
  readonly ring: number;
  noteIncoming(channel: Channel, ring: boolean): void;
  markRead(channel: Channel): void;
  reset(): void;
}

const NONE: Record<Channel, number> = { table: 0, gm: 0 };

export const useChatAlerts = create<AlertsState>()((set) => ({
  unread: NONE,
  ring: 0,

  noteIncoming(channel, ring) {
    set((state) => ({
      unread: { ...state.unread, [channel]: state.unread[channel] + 1 },
      ring: ring ? state.ring + 1 : state.ring,
    }));
  },

  markRead(channel) {
    set((state) =>
      state.unread[channel] === 0 ? state : { unread: { ...state.unread, [channel]: 0 } },
    );
  },

  reset() {
    set({ unread: NONE, ring: 0 });
  },
}));
