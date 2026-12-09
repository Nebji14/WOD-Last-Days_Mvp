"use client";

/**
 * Bouton « Épingler » d'un message.
 *
 * Le MJ épingle pour toute la table ; un joueur épingle pour lui seul, et ne
 * peut pas retirer une épingle du MJ.
 */
import { useState } from "react";

import { labels } from "@/shared/i18n";

import type { ChatMessage } from "../api";
import { pinState, usePinsStore } from "../pinsStore";
import { ICON_BUTTON } from "./MessageActions";

interface PinButtonProps {
  readonly message: ChatMessage;
  readonly viewerIsGm: boolean;
}

export function PinButton({ message, viewerIsGm }: PinButtonProps) {
  const text = labels.chat;
  const shared = usePinsStore((state) => state.shared);
  const mine = usePinsStore((state) => state.mine);
  const toggle = usePinsStore((state) => state.toggle);
  const [busy, setBusy] = useState(false);
  const state = pinState({ shared, mine }, message.id);

  if (message.isNotice || (!viewerIsGm && state === "shared")) {
    return null;
  }
  const pinned = viewerIsGm ? state === "shared" : state === "mine";
  const label = pinned ? text.unpin : viewerIsGm ? text.pinForAll : text.pin;
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => {
        setBusy(true);
        toggle(message.id, !pinned)
          .catch((error: unknown) => console.warn("Épingle non changée", error))
          .finally(() => setBusy(false));
      }}
      aria-label={label}
      title={label}
      className={`${ICON_BUTTON} ${pinned ? "bg-gold/15" : ""}`}
    >
      📌
    </button>
  );
}
