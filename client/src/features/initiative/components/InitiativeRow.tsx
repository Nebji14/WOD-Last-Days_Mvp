"use client";

/**
 * Ligne de l'ordre d'initiative. Le personnage dont c'est le tour est mis en
 * surbrillance ; chez le MJ, la ligne est un bouton qui lui donne la main.
 */
import { Portrait } from "@/features/characters/components/Portrait";
import { fill, labels } from "@/shared/i18n";

import type { InitiativeEntry } from "../api";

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

const ROW =
  "flex w-full items-center gap-3 rounded-sm border px-3 py-1.5 text-left transition-[background-color,border-color,box-shadow] duration-300";
const ACTIVE = "border-gold bg-gold/15 shadow-[0_0_16px_rgb(201_176_106/0.3)]";
const IDLE = "border-line bg-black/30";

interface InitiativeRowProps {
  readonly entry: InitiativeEntry;
  readonly index: number;
  readonly active: boolean;
  /** Présent chez le MJ seulement : donne la main à ce personnage. */
  readonly onPick?: () => void;
  readonly busy?: boolean;
}

export function InitiativeRow({ entry, index, active, onPick, busy = false }: InitiativeRowProps) {
  const text = labels.dice.initiativeBoard;
  const tone = active ? ACTIVE : IDLE;
  const content = <RowContent entry={entry} index={index} active={active} />;
  return (
    <li
      aria-current={active ? "step" : undefined}
      className={`animate-seat-in [animation-fill-mode:both] ${DELAYS[Math.min(index, DELAYS.length - 1)]}`}
    >
      {onPick === undefined ? (
        <div className={`${ROW} ${tone}`}>{content}</div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={onPick}
          title={active ? text.current : fill(text.pick, { name: entry.name })}
          className={`${ROW} ${tone} cursor-pointer hover:brightness-125 disabled:cursor-wait`}
        >
          {content}
        </button>
      )}
    </li>
  );
}

function RowContent({ entry, index, active }: Omit<InitiativeRowProps, "onPick" | "busy">) {
  const text = labels.dice.initiativeBoard;
  return (
    <>
      <span
        className={`font-display w-5 text-right text-sm font-bold ${active ? "text-gold" : "text-ink-muted"}`}
      >
        {active ? "▶" : index + 1}
      </span>
      <Portrait portrait={entry.portrait} name={entry.name} className="size-9 text-[13px]" />
      <span className="text-ink-bright min-w-0 flex-1 truncate text-lg font-semibold">
        {entry.name}
        {entry.isNpc && (
          <span className="font-display text-copper ml-2 text-[9px] tracking-[2px]">
            {text.npc}
          </span>
        )}
      </span>
      <span className={`font-display text-2xl font-black ${active ? "text-gold" : "text-ink"}`}>
        {entry.total}
      </span>
    </>
  );
}
