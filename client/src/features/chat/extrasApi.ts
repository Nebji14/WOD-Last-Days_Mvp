/** Appels API des épingles et de la recherche de GIF du chat. */
import { ApiError, apiRequest, isRecord } from "@/shared/api/client";

import { type ChatMessage, requireMessage } from "./api";

export interface Pins {
  /** Épinglés par le MJ, visibles de tous. */
  readonly shared: readonly ChatMessage[];
  /** Épinglés par le lecteur, pour lui seul. */
  readonly mine: readonly ChatMessage[];
}

export interface Gif {
  readonly id: string;
  readonly title: string;
  /** Adresse envoyée dans le message. */
  readonly url: string;
  /** Aperçu léger, pour la grille de choix. */
  readonly preview: string;
  readonly width: number;
  readonly height: number;
}

function parsePins(data: unknown): Pins {
  if (!isRecord(data) || !Array.isArray(data.shared) || !Array.isArray(data.mine)) {
    throw new ApiError(502, "internal_error");
  }
  return { shared: data.shared.map(requireMessage), mine: data.mine.map(requireMessage) };
}

function parseGif(data: unknown): Gif | null {
  if (
    !isRecord(data) ||
    typeof data.id !== "string" ||
    typeof data.title !== "string" ||
    typeof data.url !== "string" ||
    typeof data.preview !== "string" ||
    typeof data.width !== "number" ||
    typeof data.height !== "number"
  ) {
    return null;
  }
  const { id, title, url, preview, width, height } = data;
  return { id, title, url, preview, width, height };
}

function parseGifs(data: unknown): readonly Gif[] {
  if (!Array.isArray(data)) {
    throw new ApiError(502, "internal_error");
  }
  return data.map(parseGif).filter((gif): gif is Gif => gif !== null);
}

export function fetchPins(): Promise<Pins> {
  return apiRequest("/api/chat/pins", { parse: parsePins });
}

/** Épingle pour toute la table si le lecteur est le MJ, pour lui seul sinon. */
export function setPinned(messageId: string, pinned: boolean): Promise<void> {
  return apiRequest(`/api/chat/messages/${messageId}/pin`, { method: pinned ? "PUT" : "DELETE" });
}

/** Cherche des GIF ; sans texte, ceux du moment. */
export function searchGifs(query: string): Promise<readonly Gif[]> {
  const params = new URLSearchParams({ q: query });
  return apiRequest(`/api/chat/gifs?${params.toString()}`, { parse: parseGifs });
}
