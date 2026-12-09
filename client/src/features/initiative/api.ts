/** Appels API de l'encart d'initiative. */
import { ApiError, apiRequest, isRecord } from "@/shared/api/client";

export interface InitiativeEntry {
  readonly characterId: string;
  readonly name: string;
  readonly total: number;
  readonly isNpc: boolean;
  /** Image de la forme qui a lancé ; `null` sans image visible. */
  readonly portrait: string | null;
}

export interface InitiativeBoard {
  /** Affiché à toute la table ; sinon, liste en cours que seul le MJ reçoit. */
  readonly shown: boolean;
  /** Dans l'ordre du tour. */
  readonly entries: readonly InitiativeEntry[];
}

function parseEntry(data: unknown): InitiativeEntry {
  if (
    !isRecord(data) ||
    typeof data.character_id !== "string" ||
    typeof data.name !== "string" ||
    typeof data.total !== "number" ||
    typeof data.is_npc !== "boolean" ||
    (data.portrait !== null && typeof data.portrait !== "string")
  ) {
    throw new ApiError(502, "internal_error");
  }
  return {
    characterId: data.character_id,
    name: data.name,
    total: data.total,
    isNpc: data.is_npc,
    portrait: data.portrait,
  };
}

function parseBoard(data: unknown): InitiativeBoard {
  if (!isRecord(data) || typeof data.shown !== "boolean" || !Array.isArray(data.entries)) {
    throw new ApiError(502, "internal_error");
  }
  return { shown: data.shown, entries: data.entries.map(parseEntry) };
}

export function fetchInitiative(): Promise<InitiativeBoard> {
  return apiRequest("/api/initiative", { parse: parseBoard });
}

/** Le MJ affiche l'ordre à toute la table. */
export function showInitiative(): Promise<void> {
  return apiRequest("/api/initiative/show", { method: "POST" });
}

/** Le MJ ferme l'encart et efface les jets. */
export function closeInitiative(): Promise<void> {
  return apiRequest("/api/initiative", { method: "DELETE" });
}
