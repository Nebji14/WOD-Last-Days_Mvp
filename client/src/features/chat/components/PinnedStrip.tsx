"use client";

/**
 * Bandeau des messages épinglés, en tête du chat déroulé.
 *
 * Les épingles du MJ, communes à tous, viennent d'abord ; celles du lecteur
 * suivent. Chaque épingle se retire d'un clic, si le lecteur en a le droit.
 */
import { labels } from "@/shared/i18n";

import type { ChatMessage } from "../api";
import { usePinsStore } from "../pinsStore";
import { AuthorName } from "./MessageRow";
import { MessageBody } from "./MessageBody";

interface PinnedStripProps {
  readonly viewerIsGm: boolean;
}

export function PinnedStrip({ viewerIsGm }: PinnedStripProps) {
  const shared = usePinsStore((state) => state.shared);
  const mine = usePinsStore((state) => state.mine);
  if (shared.length === 0 && mine.length === 0) {
    return null;
  }
  return (
    <section
      aria-label={labels.chat.pinnedTitle}
      className="border-line-soft flex max-h-[38%] shrink-0 flex-col gap-1.5 overflow-y-auto border-b bg-[#17120e] px-4 py-2 [scrollbar-width:thin]"
    >
      {shared.map((message) => (
        <PinnedItem key={`s-${message.id}`} message={message} forAll removable={viewerIsGm} />
      ))}
      {mine.map((message) => (
        <PinnedItem key={`m-${message.id}`} message={message} forAll={false} removable />
      ))}
    </section>
  );
}

interface PinnedItemProps {
  readonly message: ChatMessage;
  readonly forAll: boolean;
  readonly removable: boolean;
}

function PinnedItem({ message, forAll, removable }: PinnedItemProps) {
  const text = labels.chat;
  const toggle = usePinsStore((state) => state.toggle);

  return (
    <div className="flex items-start gap-2 text-[14px] leading-[18px]">
      <span
        title={forAll ? text.pinnedForAll : text.pinnedForMe}
        className={forAll ? "" : "opacity-60"}
      >
        📌
      </span>
      <p className="text-ink min-w-0 flex-1 break-words">
        <AuthorName message={message} />
        {message.body !== null && <MessageBody body={message.body} />}
      </p>
      {removable && (
        <button
          type="button"
          onClick={() => {
            toggle(message.id, false).catch((error: unknown) =>
              console.warn("Épingle non retirée", error),
            );
          }}
          title={text.unpin}
          aria-label={text.unpin}
          className="text-ink-muted hover:text-ink cursor-pointer text-xs"
        >
          ✕
        </button>
      )}
    </div>
  );
}
