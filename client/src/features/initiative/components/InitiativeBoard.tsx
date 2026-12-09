"use client";

/**
 * Encart d'initiative, en haut au centre de la table.
 *
 * - Affiché : toute la table voit l'ordre du tour, chaque ligne arrivant à son
 *   tour ; le premier à agir est mis en avant. Le MJ le ferme pour tous ; un
 *   joueur le masque pour lui seul, jusqu'au prochain ordre affiché.
 * - Avant l'affichage : le MJ seul voit les jets reçus se ranger, puis les
 *   montre à tous d'un clic quand chacun a lancé.
 *
 * Chacun déplace l'encart par sa barre de titre et peut le réduire à cette
 * seule barre, qui annonce alors qui agit en premier.
 */
import { type ReactNode, useState } from "react";

import { Portrait } from "@/features/characters/components/Portrait";
import { fill, labels } from "@/shared/i18n";
import { useDrag } from "@/shared/ui/useDrag";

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
const WINDOW_BUTTON =
  "text-ink-muted hover:text-ink flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[14px] hover:bg-white/10";

interface InitiativeBoardProps {
  readonly board: InitiativeBoard;
  readonly isGm: boolean;
}

/** Empreinte de l'ordre affiché : un nouvel ordre fait réapparaître l'encart masqué. */
function signature(board: InitiativeBoard): string {
  return board.entries.map((entry) => `${entry.characterId}:${entry.total}`).join("|");
}

export function InitiativeBoardView({ board, isGm }: InitiativeBoardProps) {
  const [hidden, setHidden] = useState<string | null>(null);
  if (board.entries.length === 0 && !board.shown) {
    return null;
  }
  if (board.shown) {
    if (!isGm && hidden === signature(board)) {
      return null;
    }
    return <ShownBoard board={board} isGm={isGm} onHide={() => setHidden(signature(board))} />;
  }
  return isGm ? <PendingBoard board={board} /> : null;
}

interface FloatingProps {
  readonly title: string;
  readonly tone: string;
  readonly frame: string;
  /** Résumé montré dans la barre une fois l'encart réduit. */
  readonly summary: string;
  /** Bouton de fermeture : pour tous chez le MJ, pour soi chez un joueur. */
  readonly closer: ReactNode;
  readonly children: ReactNode;
}

/** Fenêtre flottante : barre de titre qui sert de poignée, réduction, fermeture. */
function Floating({ title, tone, frame, summary, closer, children }: FloatingProps) {
  const text = labels.dice.initiativeBoard;
  const { panel, handlers } = useDrag();
  const [minimized, setMinimized] = useState(false);

  return (
    <section
      ref={panel}
      aria-label={title}
      className={`animate-toast-in bg-night/95 fixed inset-x-0 top-24 z-[55] mx-auto rounded-md border shadow-[0_16px_40px_rgb(0_0_0/0.85)] ${frame}`}
    >
      <header className="flex items-center gap-1 py-1 pr-1.5 pl-4">
        <div
          {...handlers}
          title={text.move}
          className="flex min-w-0 flex-1 cursor-move touch-none items-baseline gap-3 py-1.5 select-none"
        >
          <h2 className={`font-display shrink-0 text-[12px] font-bold tracking-[3px] ${tone}`}>
            ⚔ {title}
          </h2>
          {minimized && <span className="text-ink-muted truncate text-sm italic">{summary}</span>}
        </div>
        <button
          type="button"
          onClick={() => setMinimized((current) => !current)}
          aria-expanded={!minimized}
          aria-label={minimized ? text.restore : text.minimize}
          title={minimized ? text.restore : text.minimize}
          className={WINDOW_BUTTON}
        >
          {minimized ? "▢" : "–"}
        </button>
        {closer}
      </header>
      {!minimized && <div className="px-5 pb-4">{children}</div>}
    </section>
  );
}

function ShownBoard({
  board,
  isGm,
  onHide,
}: InitiativeBoardProps & { readonly onHide: () => void }) {
  const text = labels.dice.initiativeBoard;
  const first = board.entries[0];
  return (
    <Floating
      title={text.title}
      tone="text-gold"
      frame="border-gold w-[min(420px,calc(100vw-32px))] shadow-[0_0_40px_rgb(201_176_106/0.25),0_16px_40px_rgb(0_0_0/0.85)]"
      summary={first === undefined ? text.empty : fill(text.first, { name: first.name })}
      closer={isGm ? <CloseForAll /> : <HideButton onHide={onHide} />}
    >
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
    </Floating>
  );
}

function PendingBoard({ board }: { readonly board: InitiativeBoard }) {
  const text = labels.dice.initiativeBoard;
  const count = fill(text.pendingCount, { count: board.entries.length });
  return (
    <Floating
      title={text.pendingTitle}
      tone="text-copper-light"
      frame="border-copper w-[min(380px,calc(100vw-32px))]"
      summary={count}
      closer={<CloseForAll />}
    >
      <div className="flex flex-col gap-2">
        <span className="text-ink-muted text-sm italic">{count}</span>
        <p className="text-ink text-[15px]">
          {board.entries.map((entry) => `${entry.name} ${entry.total}`).join(" · ")}
        </p>
        <ShowToAll />
      </div>
    </Floating>
  );
}

/** Lance une commande du MJ ; un échec est seulement journalisé, l'encart suit le serveur. */
function useGmCommand(): readonly [boolean, (action: () => Promise<void>) => void] {
  const [busy, setBusy] = useState(false);
  function run(action: () => Promise<void>): void {
    setBusy(true);
    action()
      .catch((error: unknown) => console.warn("Initiative non changée", error))
      .finally(() => setBusy(false));
  }
  return [busy, run] as const;
}

function ShowToAll() {
  const [busy, run] = useGmCommand();
  return (
    <div className="flex justify-end">
      <button
        type="button"
        disabled={busy}
        onClick={() => run(showInitiative)}
        className={`${GM_BUTTON} border-gold text-gold`}
      >
        {labels.dice.initiativeBoard.show}
      </button>
    </div>
  );
}

function CloseForAll() {
  const text = labels.dice.initiativeBoard;
  const [busy, run] = useGmCommand();
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => run(closeInitiative)}
      aria-label={text.closeHint}
      title={text.closeHint}
      className={`${WINDOW_BUTTON} hover:text-danger`}
    >
      ✕
    </button>
  );
}

function HideButton({ onHide }: { readonly onHide: () => void }) {
  const text = labels.dice.initiativeBoard;
  return (
    <button
      type="button"
      onClick={onHide}
      aria-label={text.hide}
      title={text.hide}
      className={WINDOW_BUTTON}
    >
      ✕
    </button>
  );
}
