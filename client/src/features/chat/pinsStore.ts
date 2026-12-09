/**
 * Messages épinglés : ceux du MJ, communs à toute la table, et ceux du lecteur.
 *
 * La liste est relue après chaque épingle posée ou retirée, et quand un message
 * épinglé change (épingle du MJ, suppression) : le serveur reste seul juge.
 */
import { create } from "zustand";

import type { ChatMessage } from "./api";
import { fetchPins, setPinned } from "./extrasApi";

interface PinsState {
  readonly shared: readonly ChatMessage[];
  readonly mine: readonly ChatMessage[];
  /** Relit les épingles ; un échec garde la liste connue. */
  load(): Promise<void>;
  /** Pose ou retire une épingle, puis relit la liste. */
  toggle(messageId: string, pinned: boolean): Promise<void>;
  /** Tient compte d'un message reçu : relit la liste s'il touche aux épingles. */
  noteMessage(message: ChatMessage): void;
  reset(): void;
}

export const usePinsStore = create<PinsState>()((set, get) => ({
  shared: [],
  mine: [],

  async load() {
    const pins = await fetchPins();
    set({ shared: pins.shared, mine: pins.mine });
  },

  async toggle(messageId, pinned) {
    await setPinned(messageId, pinned);
    await get().load();
  },

  noteMessage(message) {
    const { shared, mine } = get();
    const known = [...shared, ...mine].some((pin) => pin.id === message.id);
    if (message.pinned || known) {
      void get()
        .load()
        .catch(() => undefined);
    }
  },

  reset() {
    set({ shared: [], mine: [] });
  },
}));

/** Le message est épinglé, pour tous ou pour le lecteur seul. */
export function pinState(
  pins: Pick<PinsState, "shared" | "mine">,
  messageId: string,
): "shared" | "mine" | null {
  if (pins.shared.some((pin) => pin.id === messageId)) {
    return "shared";
  }
  return pins.mine.some((pin) => pin.id === messageId) ? "mine" : null;
}
