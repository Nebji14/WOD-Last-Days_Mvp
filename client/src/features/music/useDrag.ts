"use client";

/**
 * Déplacement d'un panneau flottant par sa poignée, sans sortir de la fenêtre.
 *
 * La position passe par le DOM et non par un attribut `style`, interdit par la
 * politique de sécurité du contenu.
 */
import { type PointerEvent, type RefObject, useCallback, useMemo, useRef } from "react";

interface DragStart {
  readonly pointerX: number;
  readonly pointerY: number;
  readonly rect: DOMRect;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export interface DragHandlers {
  readonly onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  readonly onPointerUp: () => void;
  readonly onPointerCancel: () => void;
}

interface Drag {
  /** À poser sur le panneau à déplacer. */
  readonly panel: RefObject<HTMLElement | null>;
  readonly handlers: DragHandlers;
  /** Remet le panneau à sa place d'origine. */
  readonly reset: () => void;
}

export function useDrag(): Drag {
  const panel = useRef<HTMLElement>(null);
  const offset = useRef({ x: 0, y: 0 });
  const start = useRef<DragStart | null>(null);

  const reset = useCallback(() => {
    offset.current = { x: 0, y: 0 };
    const element = panel.current;
    if (element !== null) {
      element.style.translate = "";
    }
  }, []);

  const handlers = useMemo<DragHandlers>(
    () => ({
      onPointerDown: (event) => {
        if (panel.current === null) {
          return;
        }
        event.currentTarget.setPointerCapture(event.pointerId);
        start.current = {
          pointerX: event.clientX,
          pointerY: event.clientY,
          rect: panel.current.getBoundingClientRect(),
        };
      },
      onPointerMove: (event) => {
        const from = start.current;
        const element = panel.current;
        if (from === null || element === null) {
          return;
        }
        const { rect } = from;
        const left = clamp(
          rect.left + event.clientX - from.pointerX,
          0,
          window.innerWidth - rect.width,
        );
        const top = clamp(
          rect.top + event.clientY - from.pointerY,
          0,
          window.innerHeight - rect.height,
        );
        const current = element.getBoundingClientRect();
        offset.current = {
          x: offset.current.x + left - current.left,
          y: offset.current.y + top - current.top,
        };
        element.style.translate = `${offset.current.x}px ${offset.current.y}px`;
      },
      onPointerUp: () => {
        start.current = null;
      },
      onPointerCancel: () => {
        start.current = null;
      },
    }),
    [],
  );

  return { panel, handlers, reset };
}
