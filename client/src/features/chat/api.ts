/** Appels API et modèle des messages du chat. */
import { parseRoll, type Roll } from "@/features/dice/model";
import { ApiError, apiRequest, isRecord } from "@/shared/api/client";

/** Rubrique du chat : la table, les messages du MJ à tous, ou un échange privé à deux. */
export type Channel = "table" | "gm" | "private";

export interface ChatMessage {
  readonly id: string;
  /** Rang d'envoi : fixe l'ordre d'affichage et sert de curseur d'historique. */
  readonly position: number;
  readonly author: {
    /** `null` si son compte a été supprimé définitivement. */
    readonly id: string | null;
    readonly displayName: string;
    readonly role: "player" | "gm";
  };
  /** `null` pour un message supprimé. */
  readonly body: string | null;
  readonly sentAt: string;
  readonly edited: boolean;
  /** Rôle de qui a supprimé le message, `null` s'il ne l'est pas. */
  readonly deletedBy: "player" | "gm" | null;
  /** Détail d'un jet de dés publié dans le chat, `null` pour un message ordinaire. */
  readonly roll: Roll | null;
  /** Annonce du départ d'un joueur : ni auteur affiché, ni modification. */
  readonly isNotice: boolean;
  readonly channel: Channel;
  /** Épinglé par le MJ pour toute la table. */
  readonly pinned: boolean;
  /** Destinataire d'un message privé, `null` ailleurs. */
  readonly recipientId: string | null;
}

export interface HistoryPage {
  /** Messages dans l'ordre chronologique. */
  readonly messages: readonly ChatMessage[];
  /** Il existe des messages plus anciens que cette page. */
  readonly hasMore: boolean;
}

export const MESSAGE_MAX_LENGTH = 2000;

function parseChannel(value: unknown): Channel {
  return value === "gm" || value === "private" ? value : "table";
}

function isRole(value: unknown): value is "player" | "gm" {
  return value === "player" || value === "gm";
}

/** Valide un changement de nom reçu du temps réel. Retourne `null` s'il est mal formé. */
export function parseRenamedAccount(data: unknown): { id: string; displayName: string } | null {
  return isRecord(data) &&
    typeof data.account_id === "string" &&
    typeof data.display_name === "string"
    ? { id: data.account_id, displayName: data.display_name }
    : null;
}

/** Identifiant d'un compte supprimé, reçu du temps réel. Retourne `null` s'il est mal formé. */
export function parseRemovedAccount(data: unknown): string | null {
  return isRecord(data) && typeof data.account_id === "string" ? data.account_id : null;
}

/** Valide un message reçu de l'API ou du temps réel. Retourne `null` s'il est mal formé. */
export function parseMessage(data: unknown): ChatMessage | null {
  if (
    !isRecord(data) ||
    !isRecord(data.author) ||
    typeof data.id !== "string" ||
    typeof data.position !== "number" ||
    (data.author.id !== null && typeof data.author.id !== "string") ||
    typeof data.author.display_name !== "string" ||
    !isRole(data.author.role) ||
    (data.body !== null && typeof data.body !== "string") ||
    typeof data.sent_at !== "string" ||
    typeof data.edited !== "boolean" ||
    (data.deleted_by !== null && !isRole(data.deleted_by))
  ) {
    return null;
  }
  return {
    id: data.id,
    position: data.position,
    author: {
      id: data.author.id,
      displayName: data.author.display_name,
      role: data.author.role,
    },
    body: data.body,
    sentAt: data.sent_at,
    edited: data.edited,
    deletedBy: data.deleted_by,
    roll: data.roll === undefined || data.roll === null ? null : parseRoll(data.roll),
    isNotice: typeof data.notice === "string",
    channel: parseChannel(data.channel),
    pinned: data.pinned === true,
    recipientId: typeof data.recipient_id === "string" ? data.recipient_id : null,
  };
}

export function requireMessage(data: unknown): ChatMessage {
  const message = parseMessage(data);
  if (message === null) {
    throw new ApiError(502, "internal_error");
  }
  return message;
}

function parseHistory(data: unknown): HistoryPage {
  if (!isRecord(data) || !Array.isArray(data.messages) || typeof data.has_more !== "boolean") {
    throw new ApiError(502, "internal_error");
  }
  return { messages: data.messages.map(requireMessage), hasMore: data.has_more };
}

/** Rubrique, et interlocuteur d'un échange privé. */
export interface Target {
  readonly channel: Channel;
  readonly peerId?: string;
}

/** Charge une page d'historique d'un fil : la plus récente, ou celle qui précède `before`. */
export function fetchHistory(target: Target, before?: number): Promise<HistoryPage> {
  const query = new URLSearchParams({ channel: target.channel });
  if (target.peerId !== undefined) {
    query.set("peer", target.peerId);
  }
  if (before !== undefined) {
    query.set("before", String(before));
  }
  return apiRequest(`/api/chat/messages?${query.toString()}`, { parse: parseHistory });
}

/**
 * Envoie un message. Rejouer l'appel avec le même `clientToken` ne crée pas de
 * doublon : c'est ce qui permet de retenter après une coupure.
 */
export function sendMessage(
  clientToken: string,
  body: string,
  target: Target,
): Promise<ChatMessage> {
  return apiRequest("/api/chat/messages", {
    method: "POST",
    body: {
      client_token: clientToken,
      body,
      channel: target.channel,
      recipient_id: target.peerId,
    },
    parse: requireMessage,
  });
}

export function editMessage(id: string, body: string): Promise<ChatMessage> {
  return apiRequest(`/api/chat/messages/${id}`, {
    method: "PATCH",
    body: { body },
    parse: requireMessage,
  });
}

export function deleteMessage(id: string): Promise<ChatMessage> {
  return apiRequest(`/api/chat/messages/${id}`, { method: "DELETE", parse: requireMessage });
}
