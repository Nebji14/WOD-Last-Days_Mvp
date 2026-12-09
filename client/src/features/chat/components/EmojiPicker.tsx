"use client";

/**
 * Choix d'un emoji, ajouté au message en cours d'écriture.
 *
 * Les emojis sont rangés par thème, avec un onglet par thème : une sélection
 * pensée pour la table, sans bibliothèque à charger.
 */
import { useState } from "react";

import { labels } from "@/shared/i18n";

type Group = keyof typeof labels.chat.emojiGroups;

const GROUPS: Readonly<Record<Group, readonly string[]>> = {
  faces: [
    "😀",
    "😂",
    "🤣",
    "😅",
    "😊",
    "😉",
    "😍",
    "😘",
    "😎",
    "🤓",
    "🤔",
    "🤨",
    "😐",
    "🙄",
    "😏",
    "😬",
    "😱",
    "😨",
    "😰",
    "😭",
    "😡",
    "🤬",
    "🤯",
    "🥶",
    "🥵",
    "🤢",
    "😴",
    "🫠",
  ],
  gestures: [
    "👍",
    "👎",
    "👌",
    "🤞",
    "✌️",
    "🤘",
    "👏",
    "🙌",
    "🙏",
    "💪",
    "🫡",
    "🤝",
    "👀",
    "🫣",
    "🤫",
    "🤷",
    "🤦",
    "🙈",
    "❤️",
    "💔",
    "🔥",
    "✨",
    "💯",
    "❓",
    "❗",
    "💤",
  ],
  horror: [
    "💀",
    "☠️",
    "👻",
    "🧛",
    "🧟",
    "🐺",
    "🦇",
    "🕷️",
    "🕸️",
    "🩸",
    "🔪",
    "🗡️",
    "🔫",
    "🪓",
    "⚰️",
    "🪦",
    "🕯️",
    "🌕",
    "🌑",
    "😈",
    "👹",
    "👁️",
    "🧠",
    "🫀",
    "🧪",
    "☣️",
  ],
  table: [
    "🎲",
    "🃏",
    "📜",
    "🗝️",
    "🔦",
    "🧭",
    "🗺️",
    "📖",
    "✝️",
    "🧿",
    "🔮",
    "💊",
    "🍺",
    "☕",
    "🍕",
    "🚗",
    "📞",
    "📷",
    "🎵",
    "⚔️",
    "🛡️",
    "🏚️",
    "⛪",
    "🌲",
    "🌧️",
    "⚡",
  ],
};

const GROUP_ICONS: Readonly<Record<Group, string>> = {
  faces: "😀",
  gestures: "👍",
  horror: "💀",
  table: "🎲",
};

interface EmojiPickerProps {
  readonly onPick: (emoji: string) => void;
}

export function EmojiPicker({ onPick }: EmojiPickerProps) {
  const text = labels.chat;
  const [group, setGroup] = useState<Group>("faces");
  const groups = Object.keys(GROUPS) as Group[];

  return (
    <div className="flex w-[340px] flex-col">
      <div role="tablist" aria-label={text.emojiTitle} className="border-line flex border-b">
        {groups.map((name) => (
          <button
            key={name}
            type="button"
            role="tab"
            aria-selected={group === name}
            title={text.emojiGroups[name]}
            onClick={() => setGroup(name)}
            className={`flex-1 cursor-pointer py-2 text-[20px] transition ${
              group === name
                ? "bg-gold/10 shadow-[inset_0_-2px_0_var(--color-gold)]"
                : "opacity-60 hover:opacity-100"
            }`}
          >
            {GROUP_ICONS[name]}
          </button>
        ))}
      </div>
      <p className="font-display text-ink-muted px-3 pt-2 text-[9px] font-bold tracking-[2px]">
        {text.emojiGroups[group].toUpperCase()}
      </p>
      <div
        role="group"
        aria-label={text.emojiGroups[group]}
        className="grid h-[220px] grid-cols-7 content-start gap-1 overflow-y-auto p-2 [scrollbar-width:thin]"
      >
        {GROUPS[group].map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => onPick(emoji)}
            aria-label={emoji}
            className="flex size-11 cursor-pointer items-center justify-center rounded-md text-[26px] transition hover:scale-110 hover:bg-white/10"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
