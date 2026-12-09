/** Interlocuteurs d'un échange privé : le MJ et les joueurs inscrits, sauf le lecteur. */
import type { TableState } from "@/features/table/state";
import { labels } from "@/shared/i18n";

import type { Contact } from "./conversation";

export function chatContacts(table: TableState | null, viewerId: string): readonly Contact[] {
  if (table === null) {
    return [];
  }
  const gm: Contact[] =
    table.gm.accountId === null || table.gm.accountId === viewerId
      ? []
      : [
          {
            id: table.gm.accountId,
            name: table.gm.displayName ?? labels.table.gm.unknownName,
            isGm: true,
          },
        ];
  const players = table.seats
    .filter((seat) => seat.accountId !== viewerId)
    .map((seat) => ({ id: seat.accountId, name: seat.displayName, isGm: false }));
  return [...gm, ...players];
}
