"use client";

/**
 * Chat de la table, avec la rubrique des messages du MJ.
 *
 * Replié : en bas à droite, avec les derniers messages de la table et la
 * saisie. Déroulé : le panneau s'agrandit vers le haut, montre les épingles,
 * tout l'historique et les actions sur les messages, avec un onglet par
 * rubrique. Seul le MJ écrit dans sa rubrique ; chacun de ses messages y fait
 * vibrer et sonner le chat des joueurs. Un voyant signale les messages non lus.
 */
import { useEffect, useState } from "react";

import { fill, labels } from "@/shared/i18n";

import { useChatAlerts } from "../alerts";
import type { Channel } from "../api";
import { playGmRing } from "../ringtone";
import { chatStoreOf, useChatStore } from "../store";
import { ChatComposer } from "./ChatComposer";
import { ChatHistory } from "./ChatHistory";
import { ChatTabs, UnreadLight } from "./ChatTabs";
import { MessageRow } from "./MessageRow";
import { PinnedStrip } from "./PinnedStrip";

interface ChatPanelProps {
  readonly viewerId: string;
  readonly viewerIsGm: boolean;
  /** Nom affiché du MJ, qui donne son nom à sa rubrique. */
  readonly gmName: string;
}

/** Nombre de messages gardés dans l'aperçu replié ; le cadre masque ceux qui dépassent. */
const PREVIEW_COUNT = 6;

/** « MESSAGES D'AXEL », « MESSAGES DE TOM » : élision devant une voyelle. */
function gmTabLabel(gmName: string): string {
  const name = gmName.toUpperCase();
  const template = /^[AEIOUYÀÂÉÈÊÎÔÛ]/.test(name) ? labels.chat.gmTabElided : labels.chat.gmTab;
  return fill(template, { name });
}

/**
 * Fait sonner et vibrer le chat à chaque message du MJ dans sa rubrique.
 *
 * @returns l'état de la vibration et la fonction qui l'arrête en fin d'animation.
 */
function useGmRing(): readonly [boolean, () => void] {
  const ring = useChatAlerts((state) => state.ring);
  const [buzzing, setBuzzing] = useState(false);
  const [heard, setHeard] = useState(ring);
  if (ring !== heard) {
    setHeard(ring);
    setBuzzing(ring > 0);
  }
  useEffect(() => {
    if (ring > 0) {
      void playGmRing();
    }
  }, [ring]);
  return [buzzing, () => setBuzzing(false)] as const;
}

export function ChatPanel({ viewerId, viewerIsGm, gmName }: ChatPanelProps) {
  const text = labels.chat;
  const [expanded, setExpanded] = useState(false);
  const [channel, setChannel] = useState<Channel>("table");
  const unread = useChatAlerts((state) => state.unread);
  const markRead = useChatAlerts((state) => state.markRead);
  const [buzzing, stopBuzzing] = useGmRing();
  const tableMessages = useChatStore((state) => state.messages);
  const tablePending = useChatStore((state) => state.pending);
  const useActive = chatStoreOf(channel);
  const messages = useActive((state) => state.messages);
  const pending = useActive((state) => state.pending);
  const send = useActive((state) => state.send);
  const sendToTable = useChatStore((state) => state.send);
  const gmLabel = gmTabLabel(gmName);

  // La rubrique regardée est lue, y compris ce qui y arrive pendant qu'on la regarde.
  useEffect(() => {
    if (expanded) {
      markRead(channel);
    }
  }, [expanded, channel, unread, markRead]);

  function open(target: Channel): void {
    setChannel(target);
    setExpanded(true);
  }

  return (
    <section
      aria-label={text.title}
      onPointerDown={() => !expanded && markRead("table")}
      onAnimationEnd={(event) => event.target === event.currentTarget && stopBuzzing()}
      className={`border-line absolute right-4 bottom-3.5 z-20 flex flex-col overflow-hidden rounded-md border transition-[width,height,box-shadow,background-color] duration-[450ms] ease-[cubic-bezier(0.2,0.8,0.2,1)] motion-reduce:transition-none ${
        buzzing ? "animate-phone-buzz" : ""
      } ${
        expanded
          ? "h-[calc(100%-126px)] w-[384px] bg-[rgb(14_11_10/0.98)] shadow-[0_16px_40px_rgb(0_0_0/0.87)]"
          : "h-[212px] w-[290px] bg-[rgb(14_11_10/0.96)] shadow-[0_10px_24px_rgb(0_0_0/0.67)]"
      }`}
    >
      <header
        className={`border-line-soft flex shrink-0 items-center justify-between gap-3 border-b ${
          expanded ? "h-[38px] pr-3.5 pl-4" : "h-[34px] pr-2.5 pl-3.5"
        }`}
      >
        {expanded ? (
          <ChatTabs active={channel} gmTabLabel={gmLabel} onSelect={setChannel} />
        ) : (
          <div className="flex min-w-0 items-center gap-2.5">
            <h2 className="font-display text-gold text-[11px] font-bold tracking-[3px]">
              {text.title}
            </h2>
            {unread.table > 0 && <UnreadLight count={unread.table} />}
            {unread.gm > 0 && (
              <button
                type="button"
                onClick={() => open("gm")}
                className="font-display text-copper-light flex cursor-pointer items-center gap-1.5 truncate text-[9px] font-bold tracking-[1.5px]"
              >
                ✉ {gmLabel}
                <UnreadLight count={unread.gm} />
              </button>
            )}
          </div>
        )}
        <button
          type="button"
          onClick={() => setExpanded((current) => !current)}
          aria-expanded={expanded}
          className="font-display text-ink-muted hover:text-ink flex shrink-0 cursor-pointer items-center gap-1.5 text-[9px] font-bold tracking-[2px]"
        >
          {expanded ? text.collapse : text.expand}
          <svg
            viewBox="0 0 10 6"
            aria-hidden="true"
            className={`h-1.5 w-2.5 transition-transform duration-300 ${expanded ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
          >
            <path d="M1 5l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </header>

      {expanded ? (
        <>
          <PinnedStrip viewerIsGm={viewerIsGm} />
          <ChatHistory
            key={channel}
            channel={channel}
            messages={messages}
            pending={pending}
            viewerId={viewerId}
            viewerIsGm={viewerIsGm}
          />
        </>
      ) : (
        <div className="animate-chat-content flex min-h-0 flex-1 flex-col justify-end gap-[5px] overflow-hidden px-3.5 pt-2 pb-2.5">
          {tableMessages.slice(-PREVIEW_COUNT).map((message) => (
            <MessageRow
              key={message.id}
              message={message}
              canModerate={false}
              interactive={false}
            />
          ))}
          {tablePending.map((item) => (
            <p key={item.clientToken} className="text-ink-muted text-[15px] leading-[18px] italic">
              {item.body}
            </p>
          ))}
        </div>
      )}

      {expanded && channel === "gm" && !viewerIsGm ? (
        <p className="text-ink-faint mx-4 mb-3 text-sm italic">
          {fill(text.gmOnly, { name: gmName })}
        </p>
      ) : (
        <ChatComposer
          onSend={expanded ? send : sendToTable}
          className={expanded ? "mx-3 mb-3 h-9" : "mx-2.5 mb-2.5 h-[34px]"}
        />
      )}
    </section>
  );
}
