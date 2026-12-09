/**
 * Champ de saisie accompagné de son intitulé complet, au-dessus.
 *
 * Les champs de la fiche sont étroits : un texte d'aide placé dans le champ y
 * serait coupé. L'intitulé passe à la ligne plutôt que d'être tronqué.
 */
import type { ReactNode } from "react";

interface FieldCaptionProps {
  readonly caption: string;
  /** Largeur du bloc (classes Tailwind). */
  readonly className?: string;
  readonly children: ReactNode;
}

export const FIELD_CAPTION = "text-ink-muted mb-0.5 block text-[13px] leading-[15px] italic";

export function FieldCaption({ caption, className = "", children }: FieldCaptionProps) {
  return (
    <label className={`block ${className}`}>
      <span className={FIELD_CAPTION}>{caption}</span>
      {children}
    </label>
  );
}
