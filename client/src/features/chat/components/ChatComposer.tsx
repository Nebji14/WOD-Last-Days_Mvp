"use client";

/**
 * Saisie d'un message : Entrée ou « ENVOYER » l'envoie.
 *
 * Le champ est vidé aussitôt : le message part en attente et n'a jamais à être
 * ressaisi, même si la connexion est coupée. Les boutons 😊 et GIF ouvrent
 * leurs choix au-dessus du chat, dans la couche supérieure de la page, pour ne
 * pas être rognés par le cadre du chat.
 */
import { type FormEvent, useId, useRef, useState } from "react";

import { labels } from "@/shared/i18n";

import { MESSAGE_MAX_LENGTH } from "../api";
import { EmojiPicker } from "./EmojiPicker";
import { GifPicker } from "./GifPicker";

interface ChatComposerProps {
  readonly onSend: (body: string) => void;
  /** Classes de dimension du champ : état replié ou déroulé. */
  readonly className: string;
}

const TOOL =
  "text-ink-muted hover:text-ink hover:bg-white/10 flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center rounded-sm px-1 text-[17px] leading-none transition";
/** Choix posés au-dessus du chat, alignés sur son bord droit, quelle que soit sa taille. */
const POPOVER =
  "border-gold/40 inset-auto right-4 bottom-[64px] m-0 overflow-hidden rounded-lg border bg-[rgb(20_16_13/0.98)] p-0 shadow-[0_14px_40px_rgb(0_0_0/0.85)]";

export function ChatComposer({ onSend, className }: ChatComposerProps) {
  const text = labels.chat;
  const [draft, setDraft] = useState("");
  const [gifOpen, setGifOpen] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const emojiPanel = useRef<HTMLDivElement>(null);
  const gifPanel = useRef<HTMLDivElement>(null);
  const emojiId = useId();
  const gifId = useId();

  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const body = draft.trim();
    if (body === "") {
      return;
    }
    onSend(body);
    setDraft("");
  }

  /** Insère l'emoji là où se trouve le curseur, puis rend la main au champ. */
  function insertEmoji(emoji: string): void {
    const field = input.current;
    const start = field?.selectionStart ?? draft.length;
    const end = field?.selectionEnd ?? draft.length;
    const next = (draft.slice(0, start) + emoji + draft.slice(end)).slice(0, MESSAGE_MAX_LENGTH);
    setDraft(next);
    emojiPanel.current?.hidePopover();
    requestAnimationFrame(() => {
      field?.focus();
      field?.setSelectionRange(start + emoji.length, start + emoji.length);
    });
  }

  function sendGif(url: string): void {
    onSend(url);
    gifPanel.current?.hidePopover();
  }

  return (
    <form
      onSubmit={handleSubmit}
      className={`border-line bg-panel focus-within:border-gold flex shrink-0 items-center gap-0.5 rounded-md border pr-1 ${className}`}
    >
      <input
        ref={input}
        type="text"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        maxLength={MESSAGE_MAX_LENGTH}
        aria-label={text.inputLabel}
        placeholder={text.placeholder}
        autoComplete="off"
        className="text-ink placeholder:text-ink-faint h-full min-w-0 flex-1 bg-transparent pl-2.5 text-[15px] font-medium outline-none placeholder:italic"
      />
      <button
        type="button"
        popoverTarget={emojiId}
        title={text.emojiTitle}
        aria-label={text.emojiTitle}
        className={TOOL}
      >
        😊
      </button>
      <button
        type="button"
        popoverTarget={gifId}
        title={text.gifTitle}
        aria-label={text.gifTitle}
        className={`${TOOL} font-display border-line border text-[9px] font-bold tracking-[1px]`}
      >
        GIF
      </button>
      <button
        type="submit"
        aria-label={text.send}
        title={text.send}
        className="text-copper hover:text-copper-light hover:bg-white/10 flex h-7 w-8 shrink-0 cursor-pointer items-center justify-center rounded-sm text-[16px] transition"
      >
        ➤
      </button>
      <div ref={emojiPanel} id={emojiId} popover="auto" className={POPOVER}>
        <EmojiPicker onPick={insertEmoji} />
      </div>
      <div
        ref={gifPanel}
        id={gifId}
        popover="auto"
        onToggle={(event) => setGifOpen(event.newState === "open")}
        className={POPOVER}
      >
        {gifOpen && <GifPicker onPick={sendGif} />}
      </div>
    </form>
  );
}
