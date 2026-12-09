"use client";

/**
 * Barre d'onglets du chat déroulé : la table, la rubrique du MJ, puis un onglet
 * par échange privé ouvert, et le bouton « Privé » qui en ouvre un nouveau.
 *
 * L'onglet actif se fond dans le panneau, comme un classeur. Un voyant rouge
 * respire sur l'onglet qui a des messages non lus. La barre défile de côté
 * quand les onglets ne tiennent plus.
 */
import { useId } from "react";

import { fill, labels } from "@/shared/i18n";

import { unreadOf, useChatAlerts } from "../alerts";
import { type Contact, type ConversationKey, privateKey } from "../conversation";
import { usePrivateTabs } from "../privateTabs";

interface ChatTabsProps {
  readonly active: ConversationKey;
  readonly gmTabLabel: string;
  /** Interlocuteurs possibles, le lecteur exclu. */
  readonly contacts: readonly Contact[];
  readonly onSelect: (key: ConversationKey) => void;
}

const TAB =
  "font-display relative -mb-px flex h-[34px] shrink-0 cursor-pointer items-center gap-1.5 rounded-t-md border border-b-0 px-3 text-[10px] font-bold tracking-[2px] whitespace-nowrap transition";
const ACTIVE = "border-line bg-[rgb(14_11_10)] text-gold";
const IDLE =
  "border-transparent bg-white/[0.03] text-ink-muted hover:bg-white/[0.07] hover:text-ink";

export function ChatTabs({ active, gmTabLabel, contacts, onSelect }: ChatTabsProps) {
  const text = labels.chat;
  const unread = useChatAlerts((state) => state.unread);
  const peers = usePrivateTabs((state) => state.peers);
  const close = usePrivateTabs((state) => state.close);
  const nameOf = (id: string): string =>
    contacts.find((contact) => contact.id === id)?.name ?? text.privateFormer;

  function closeTab(peerId: string): void {
    close(peerId);
    if (active === privateKey(peerId)) {
      onSelect("table");
    }
  }

  const fixed: readonly { key: ConversationKey; label: string; tone: string }[] = [
    { key: "table", label: labels.chat.title, tone: "" },
    { key: "gm", label: `✉ ${gmTabLabel}`, tone: "text-copper-light" },
  ];

  return (
    <div className="border-line flex items-end gap-1 border-b px-2 pt-1.5">
      <div
        role="tablist"
        aria-label={text.tabsLabel}
        className="flex min-w-0 flex-1 items-end gap-1 overflow-x-auto [scrollbar-width:none]"
      >
        {fixed.map(({ key, label, tone }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={active === key}
            onClick={() => onSelect(key)}
            className={`${TAB} ${active === key ? `${ACTIVE} ${tone}` : IDLE}`}
          >
            {label}
            {active !== key && unreadOf(unread, key) > 0 && (
              <UnreadLight count={unreadOf(unread, key)} />
            )}
          </button>
        ))}
        {peers.map((peerId) => {
          const key = privateKey(peerId);
          const name = nameOf(peerId);
          return (
            <div
              key={key}
              className={`${TAB} pr-1 ${active === key ? `${ACTIVE} text-ink-bright` : IDLE}`}
            >
              <button
                type="button"
                role="tab"
                aria-selected={active === key}
                onClick={() => onSelect(key)}
                className="flex cursor-pointer items-center gap-1.5 normal-case"
              >
                <span aria-hidden="true">🔒</span>
                <span className="max-w-[96px] truncate text-[13px] tracking-normal">{name}</span>
                {active !== key && unreadOf(unread, key) > 0 && (
                  <UnreadLight count={unreadOf(unread, key)} />
                )}
              </button>
              <button
                type="button"
                onClick={() => closeTab(peerId)}
                aria-label={fill(text.privateClose, { name })}
                title={fill(text.privateClose, { name })}
                className="text-ink-faint hover:text-ink flex size-5 cursor-pointer items-center justify-center rounded-sm text-[11px] hover:bg-white/10"
              >
                ✕
              </button>
            </div>
          );
        })}
      </div>
      <NewPrivate contacts={contacts} onPick={(id) => onSelect(privateKey(id))} />
    </div>
  );
}

/** Bouton « Privé » : choisit l'interlocuteur d'un nouvel échange privé. */
function NewPrivate({
  contacts,
  onPick,
}: {
  readonly contacts: readonly Contact[];
  readonly onPick: (peerId: string) => void;
}) {
  const text = labels.chat;
  const menuId = useId();
  const open = usePrivateTabs((state) => state.open);

  return (
    <>
      <button
        type="button"
        popoverTarget={menuId}
        aria-label={text.privateNew}
        title={text.privateNew}
        className="font-display text-gold border-gold/50 bg-gold/10 hover:bg-gold/20 mb-1 flex h-7 [anchor-name:--chat-new-private] shrink-0 cursor-pointer items-center gap-1 rounded-md border px-2 text-[9px] font-bold tracking-[1.5px] transition"
      >
        <span aria-hidden="true" className="text-[13px]">
          🔒
        </span>
        {text.privateButton}
      </button>
      <div
        id={menuId}
        popover="auto"
        className="border-gold/40 inset-auto m-0 mt-1.5 w-[240px] [position-anchor:--chat-new-private] [top:anchor(bottom)] [right:anchor(right)] rounded-lg border bg-[rgb(20_16_13/0.98)] p-2 shadow-[0_14px_40px_rgb(0_0_0/0.85)]"
      >
        <p className="font-display text-gold px-2 pt-1 pb-2 text-[10px] font-bold tracking-[2px]">
          {text.privateNewTitle.toUpperCase()}
        </p>
        {contacts.length === 0 ? (
          <p className="text-ink-faint px-2 pb-2 text-sm italic">{text.privateNone}</p>
        ) : (
          <ul className="flex flex-col">
            {contacts.map((contact) => (
              <li key={contact.id}>
                <button
                  type="button"
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  onClick={() => {
                    open(contact.id);
                    onPick(contact.id);
                  }}
                  className="text-ink hover:bg-gold/10 flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-left text-[16px]"
                >
                  <span aria-hidden="true">🔒</span>
                  <span className="min-w-0 flex-1 truncate">{contact.name}</span>
                  {contact.isGm && (
                    <span className="font-display text-copper text-[9px] tracking-[2px]">
                      {text.privateGm}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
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
