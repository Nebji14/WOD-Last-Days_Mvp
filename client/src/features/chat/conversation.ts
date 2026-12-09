/**
 * Fils de discussion du chat : la table, la rubrique du MJ, et un échange privé
 * par interlocuteur.
 *
 * Un fil se désigne par une clé : `table`, `gm`, ou `dm:<compte>` pour
 * l'échange privé avec ce compte.
 */
import type { ChatMessage } from "./api";

export type ConversationKey = "table" | "gm" | `dm:${string}`;

/** Interlocuteur possible d'un échange privé. */
export interface Contact {
  readonly id: string;
  readonly name: string;
  readonly isGm: boolean;
}

export function privateKey(peerId: string): ConversationKey {
  return `dm:${peerId}`;
}

/** Interlocuteur d'un échange privé, `null` pour la table ou la rubrique du MJ. */
export function peerOf(key: ConversationKey): string | null {
  return key.startsWith("dm:") ? key.slice(3) : null;
}

/**
 * Fil d'un message, vu par `viewerId` : un message privé va dans l'échange
 * avec l'autre participant.
 */
export function conversationOf(message: ChatMessage, viewerId: string): ConversationKey {
  if (message.channel !== "private") {
    return message.channel;
  }
  const peer = message.author.id === viewerId ? message.recipientId : message.author.id;
  return privateKey(peer ?? "");
}
