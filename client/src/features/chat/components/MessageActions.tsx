"use client";

/**
 * Barre d'actions d'un message, accrochée au coin haut droit de la ligne.
 *
 * Des boutons icônes, nommés par une bulle d'aide : la barre reste étroite et
 * ne couvre pas le texte. Elle flotte au lieu de s'ajouter dessous : la ligne
 * ne grandit pas au survol, et le dernier message garde ses actions visibles
 * sans avoir à faire défiler l'historique.
 */
import type { ReactNode } from "react";

interface MessageActionsProps {
  readonly children: ReactNode;
}

const BAR =
  "border-gold/50 absolute -top-4 right-1 z-10 hidden items-center gap-1 rounded-md border bg-[#1e1813] p-1 shadow-[0_4px_12px_rgb(0_0_0/0.7)] group-focus-within:flex group-hover:flex";

/** Bouton texte : enregistrer ou annuler une modification. */
export const ACTION_BUTTON =
  "font-display cursor-pointer text-[10px] font-bold tracking-[1.5px] hover:brightness-125";

/** Bouton icône de la barre ; son nom passe par `aria-label` et `title`. */
export const ICON_BUTTON =
  "flex size-8 cursor-pointer items-center justify-center rounded-sm text-[16px] leading-none transition-colors hover:bg-white/10 disabled:cursor-wait disabled:opacity-50";

export function MessageActions({ children }: MessageActionsProps) {
  return <div className={BAR}>{children}</div>;
}
