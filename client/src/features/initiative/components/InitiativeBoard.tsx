"use client";

/**
 * Encart d'initiative, en haut au centre de la table.
 *
 * - Affiché : toute la table voit l'ordre du tour, chaque ligne arrivant à son
 *   tour ; le premier à agir est mis en avant. Le MJ seul peut le fermer.
 * - Avant l'affichage : le MJ seul voit les jets reçus se ranger, puis les
 *   montre à tous d'un clic quand chacun a lancé.
 */
import { useState } from "react";

import { Portrait } from "@/features/characters/components/Portrait";
import { fill, labels } from "@/shared/i18n";

import { closeInitiative, type InitiativeBoard, showInitiative } from "../api";

/** Arrivée décalée des lignes ; au-delà, elles arrivent ensemble. */
const DELAYS = [
  "[animation-delay:0ms]",
  "[animation-delay:120ms]",
  "[animation-delay:240ms]",
  "[animation-delay:360ms]",
  "[animation-delay:480ms]",
  "[animation-delay:600ms]",
  "[animation-delay:720ms]",
  "[animation-delay:840ms]",
] as const;

const GM_BUTTON =
  "font-display cursor-pointer rounded-xs border px-3 py-1.5 text-[10px] font-bold tracking-[2px] hover:brightness-125 disabled:cursor-wait disabled:opacity-50";

interface InitiativeBoardProps {
  readonly board: InitiativeBoard;
  readonly isGm: boolean;
}

export function InitiativeBoardView({ board, isGm }: InitiativeBoardProps) {
  if (board.entries.length === 0 && !board.shown) {
    return null;
  }
  return board.shown ? (
    <ShownBoard board={board} isGm={isGm} />
  ) : isGm ? (
    <PendingBoard board={board} />
  ) : null;
}

function ShownBoard({ board, isGm }: InitiativeBoardProps) {
  const text = labels.dice.initiativeBoard;
  return (
    <section
      aria-label={text.title}
      className="animate-toast-in border-gold bg-night/95 fixed top-24 left-1/2 z-[55] w-[min(420px,calc(100vw-32px))] -translate-x-1/2 rounded-md border px-5 py-4 shadow-[0_0_40px_rgb(201_176_106/0.25),0_16px_40px_rgb(0_0_0/0.85)]"
    >
      <header className="mb-3 flex items-center justify-between gap-3">
        <h2 className="font-display text-gold text-[13px] font-bold tracking-[4px]">
          ⚔ {text.title}
        </h2>
        {isGm && <GmButtons shown />}
      </header>
      {board.entries.length === 0 ? (
        <p className="text-ink-muted italic">{text.empty}</p>
      ) : (
        <ol className="flex flex-col gap-1.5">
          {board.entries.map((entry, index) => (
            <li
              key={entry.characterId}
              className={`animate-seat-in flex items-center gap-3 rounded-sm border px-3 py-1.5 [animation-fill-mode:both] ${
                DELAYS[Math.min(index, DELAYS.length - 1)]
              } ${
                index === 0
                  ? "border-gold bg-gold/15 shadow-[0_0_16px_rgb(201_176_106/0.3)]"
                  : "border-line bg-black/30"
              }`}
            >
              <span className="font-display text-ink-muted w-5 text-right text-sm font-bold">
                {index + 1}
              </span>
              <Portrait
                portrait={entry.portrait}
                name={entry.name}
                className="size-9 text-[13px]"
              />
              <span className="text-ink-bright min-w-0 flex-1 truncate text-lg font-semibold">
                {entry.name}
                {entry.isNpc && (
                  <span className="font-display text-copper ml-2 text-[9px] tracking-[2px]">
                    {text.npc}
                  </span>
                )}
              </span>
              <span
                className={`font-display text-2xl font-black ${index === 0 ? "text-gold" : "text-ink"}`}
              >
                {entry.total}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function PendingBoard({ board }: { readonly board: InitiativeBoard }) {
  const text = labels.dice.initiativeBoard;
  return (
    <section
      aria-label={text.pendingTitle}
      className="border-copper bg-night/95 fixed top-24 left-1/2 z-[55] flex w-[min(380px,calc(100vw-32px))] -translate-x-1/2 flex-col gap-2 rounded-md border px-4 py-3 shadow-[0_12px_30px_rgb(0_0_0/0.8)]"
    >
      <header className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-copper-light text-[11px] font-bold tracking-[3px]">
          {text.pendingTitle}
        </h2>
        <span className="text-ink-muted text-sm italic">
          {fill(text.pendingCount, { count: board.entries.length })}
        </span>
      </header>
      <p className="text-ink text-[15px]">
        {board.entries.map((entry) => `${entry.name} ${entry.total}`).join(" · ")}
      </p>
      <GmButtons shown={false} />
    </section>
  );
}

function GmButtons({ shown }: { readonly shown: boolean }) {
  const text = labels.dice.initiativeBoard;
  const [busy, setBusy] = useState(false);

  function run(action: () => Promise<void>): void {
    setBusy(true);
    action()
      .catch((error: unknown) => console.warn("Initiative non changée", error))
      .finally(() => setBusy(false));
  }

  return (
    <div className="flex justify-end gap-2">
      {!shown && (
        <button
          type="button"
          disabled={busy}
          onClick={() => run(showInitiative)}
          className={`${GM_BUTTON} border-gold text-gold`}
        >
          {text.show}
        </button>
      )}
      <button
        type="button"
        disabled={busy}
        title={text.closeHint}
        onClick={() => run(closeInitiative)}
        className={`${GM_BUTTON} border-line-strong text-ink-muted`}
      >
        {text.close}
      </button>
    </div>
  );
}
