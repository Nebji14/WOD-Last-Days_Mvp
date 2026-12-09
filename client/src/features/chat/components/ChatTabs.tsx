"use client";

/**
 * Onglets du chat déroulé : la table, et les messages du MJ à tous.
 *
 * Un voyant rouge respire sur l'onglet qui a des messages non lus.
 */
import { labels } from "@/shared/i18n";

import { useChatAlerts } from "../alerts";
import type { Channel } from "../api";

interface ChatTabsProps {
  readonly active: Channel;
  readonly gmTabLabel: string;
  readonly onSelect: (channel: Channel) => void;
}

export function ChatTabs({ active, gmTabLabel, onSelect }: ChatTabsProps) {
  const unread = useChatAlerts((state) => state.unread);
  const tabs: readonly { channel: Channel; label: string }[] = [
    { channel: "table", label: labels.chat.title },
    { channel: "gm", label: gmTabLabel },
  ];

  return (
    <div role="tablist" aria-label={labels.chat.tabsLabel} className="flex min-w-0 gap-3">
      {tabs.map(({ channel, label }) => (
        <button
          key={channel}
          type="button"
          role="tab"
          aria-selected={active === channel}
          onClick={() => onSelect(channel)}
          className={`font-display relative flex cursor-pointer items-center gap-1.5 truncate text-[10px] font-bold tracking-[2.5px] transition ${
            active === channel
              ? channel === "gm"
                ? "text-copper-light"
                : "text-gold"
              : "text-ink-faint hover:text-ink-muted"
          }`}
        >
          {label}
          {active !== channel && unread[channel] > 0 && <UnreadLight count={unread[channel]} />}
        </button>
      ))}
    </div>
  );
}

/** Voyant des messages non lus, avec leur nombre pour les lecteurs d'écran. */
export function UnreadLight({ count }: { readonly count: number }) {
  const label = count === 1 ? labels.chat.unreadOne : `${count} ${labels.chat.unreadMany}`;
  return (
    <span role="status" aria-label={label} title={label} className="flex items-center">
      <span className="animate-unread-glow bg-danger block size-2 rounded-full" />
    </span>
  );
}
