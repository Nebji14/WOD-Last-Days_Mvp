"use client";

/**
 * Choix d'un emoji, ajouté au message en cours d'écriture.
 *
 * Une courte sélection suffit à la table : pas de bibliothèque à charger.
 */
import { labels } from "@/shared/i18n";

const EMOJIS = [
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
  "💀",
  "👻",
  "🧛",
  "🧟",
  "🐺",
  "🦇",
  "🕷️",
  "🩸",
  "🔪",
  "🗡️",
  "🔫",
  "💣",
  "🔥",
  "⚡",
  "🌙",
  "🕯️",
  "⚰️",
  "🪦",
  "🗝️",
  "🔦",
  "📜",
  "🎲",
  "🍺",
  "☕",
  "👍",
  "👎",
  "👏",
  "🙏",
  "💪",
  "🤝",
  "✌️",
  "🤞",
  "👀",
  "❤️",
  "💔",
  "✅",
  "❌",
  "❓",
  "❗",
  "💯",
  "🎉",
  "🏃",
  "🚗",
  "📌",
] as const;

interface EmojiPickerProps {
  readonly onPick: (emoji: string) => void;
}

export function EmojiPicker({ onPick }: EmojiPickerProps) {
  return (
    <div role="group" aria-label={labels.chat.emojiTitle} className="grid grid-cols-10 gap-0.5 p-2">
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onPick(emoji)}
          aria-label={emoji}
          className="size-7 cursor-pointer rounded-xs text-[18px] leading-7 hover:bg-white/10"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
