"use client";

/**
 * Barre d'actions d'un message, posée en haut à droite de la ligne.
 *
 * Elle flotte au-dessus du texte au lieu de s'ajouter dessous : la ligne ne
 * grandit pas au survol, et le dernier message garde ses actions visibles sans
 * avoir à faire défiler l'historique.
 */
import type { ReactNode } from "react";

interface MessageActionsProps {
  readonly children: ReactNode;
}

const BAR =
  "border-gold/50 absolute -top-2.5 right-0 z-10 hidden items-center gap-3 rounded-sm border bg-[#1e1813] px-2 py-1 shadow-[0_4px_10px_rgb(0_0_0/0.6)] group-focus-within:flex group-hover:flex";

export const ACTION_BUTTON =
  "font-display cursor-pointer text-[9px] font-bold tracking-[1.5px] hover:brightness-125";

export function MessageActions({ children }: MessageActionsProps) {
  return <div className={BAR}>{children}</div>;
}
