"use client";

/**
 * Médaillon qu'un clic agrandit, pour celui qui clique seulement.
 *
 * Sans portrait, il n'y a rien à agrandir : le médaillon reste un simple
 * décor. La vue agrandie se ferme par Échap, par un clic ou par son bouton.
 */
import { useEffect, useRef, useState } from "react";

import { fill, labels } from "@/shared/i18n";

import { usePortraitUrl } from "../usePortraitUrl";
import { Portrait } from "./Portrait";

interface ZoomablePortraitProps {
  readonly portrait: string | null;
  readonly name: string;
  /** Position, taille et taille de texte du médaillon. */
  readonly className: string;
}

export function ZoomablePortrait({ portrait, name, className }: ZoomablePortraitProps) {
  const [open, setOpen] = useState(false);

  if (portrait === null) {
    return <Portrait portrait={null} name={name} className={className} />;
  }
  const hint = fill(labels.portraitZoom.open, { name });
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={hint}
        aria-label={hint}
        className={`cursor-zoom-in rounded-full transition hover:brightness-125 ${className}`}
      >
        <Portrait portrait={portrait} name={name} className="size-full" />
      </button>
      {open && <PortraitZoom portrait={portrait} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}

interface PortraitZoomProps {
  readonly portrait: string;
  readonly name: string;
  readonly onClose: () => void;
}

function PortraitZoom({ portrait, name, onClose }: PortraitZoomProps) {
  const url = usePortraitUrl(portrait);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (element !== null && !element.open) {
      element.showModal();
    }
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-label={name}
      onClose={onClose}
      onClick={() => dialog.current?.close()}
      className="animate-chat-content m-auto max-h-none max-w-none cursor-zoom-out bg-transparent p-0 backdrop:bg-black/80 backdrop:backdrop-blur-sm"
    >
      <figure className="flex flex-col items-center gap-3">
        {url !== null && (
          // eslint-disable-next-line @next/next/no-img-element -- image locale déjà chargée
          <img
            src={url}
            alt={name}
            className="border-gold max-h-[78vh] max-w-[78vw] rounded-md border-2 object-contain shadow-[0_0_40px_rgb(0_0_0/0.9)]"
          />
        )}
        <figcaption className="font-display text-gold text-sm font-bold tracking-[3px]">
          {name}
        </figcaption>
        <button
          type="button"
          className="font-display text-ink-muted hover:text-ink cursor-pointer text-[10px] font-bold tracking-[2px]"
        >
          {labels.portraitZoom.close}
        </button>
      </figure>
    </dialog>
  );
}
