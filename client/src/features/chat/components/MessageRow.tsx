"use client";

/**
 * Ligne de message du chat.
 *
 * - Nom du MJ en cuivre, nom d'un joueur en or ; mention « (modifié) » si besoin.
 * - Un message supprimé sous les yeux du lecteur laisse une trace pendant
 *   {@link DELETED_TRACE_MS} ms, puis disparaît pour ne pas encombrer le chat.
 *   Un message déjà supprimé au chargement n'est pas affiché.
 * - « Modifier » et « Supprimer » apparaissent au survol, dans une barre
 *   d'icônes au coin de la ligne : sur ses propres
 *   messages pour un joueur, sur tous pour le MJ. Le serveur revérifie ce droit.
 *   Un jet de dés se supprime mais ne se modifie pas.
 * - « Épingler » est offert à tous : pour toute la table quand c'est le MJ,
 *   pour soi seul sinon. Un message épinglé par le MJ porte une punaise.
 * - L'annonce d'un départ n'a pas d'auteur ; seul le MJ peut la supprimer.
 * - Un jet de dés reste masqué tant que les dés roulent à la table.
 */
import { type FormEvent, useEffect, useState } from "react";

import { ApiError } from "@/shared/api/client";
import { errorLabel, labels } from "@/shared/i18n";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";

import { RollMessage } from "@/features/dice/components/RollMessage";
import { useDiceStore } from "@/features/dice/store";

import { type ChatMessage, deleteMessage, editMessage, MESSAGE_MAX_LENGTH } from "../api";
import { conversationOf } from "../conversation";
import { chatStoreOf } from "../store";
import { ACTION_BUTTON, ICON_BUTTON, MessageActions } from "./MessageActions";
import { PinButton } from "./PinButton";
import { MessageBody } from "./MessageBody";

interface MessageRowProps {
  readonly message: ChatMessage;
  /** Le lecteur peut modifier et supprimer ce message. */
  readonly canModerate: boolean;
  /** `false` dans l'aperçu du chat replié : aucune action. */
  readonly interactive: boolean;
  /** Le lecteur est le MJ : ses épingles valent pour toute la table. */
  readonly viewerIsGm?: boolean;
  /** Compte du lecteur : range un message privé dans le bon échange. */
  readonly viewerId?: string;
}

type Mode = "idle" | "editing" | "confirming";

/** Durée d'affichage de la trace d'un message supprimé. */
const DELETED_TRACE_MS = 5000;

export function AuthorName({ message }: { readonly message: ChatMessage }) {
  if (message.isNotice) {
    return null;
  }
  return (
    <span className={message.author.role === "gm" ? "text-gm" : "text-gold"}>
      {message.author.id === null ? labels.chat.formerPlayer : message.author.displayName} :{" "}
    </span>
  );
}

export function MessageRow({
  message,
  canModerate,
  interactive,
  viewerIsGm = false,
  viewerId = "",
}: MessageRowProps) {
  const text = labels.chat;
  const [mode, setMode] = useState<Mode>("idle");
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const isDeleted = message.deletedBy !== null;
  const [deletedOnArrival] = useState(isDeleted);
  const [traceExpired, setTraceExpired] = useState(false);
  const rollPlaying = useDiceStore(
    (state) => message.roll !== null && state.hidden.has(message.roll.id),
  );

  useEffect(() => {
    if (!isDeleted || deletedOnArrival) {
      return;
    }
    const timer = window.setTimeout(() => setTraceExpired(true), DELETED_TRACE_MS);
    return () => window.clearTimeout(timer);
  }, [isDeleted, deletedOnArrival]);

  if (rollPlaying) {
    // Le résultat n'arrive dans le chat qu'une fois les dés montrés à la table.
    return null;
  }
  if (isDeleted) {
    if (deletedOnArrival || traceExpired) {
      return null;
    }
    return (
      <p className="text-ink-faint text-sm leading-[17px] font-medium italic">
        ⊘ {message.deletedBy === "gm" ? text.deletedByGm : text.deleted}
      </p>
    );
  }

  /** Applique une action, puis range le message renvoyé par le serveur. */
  async function run(action: () => Promise<ChatMessage>): Promise<void> {
    setBusy(true);
    setErrorCode(null);
    try {
      chatStoreOf(conversationOf(message, viewerId))
        .getState()
        .upsert(await action());
      setMode("idle");
    } catch (error) {
      setErrorCode(error instanceof ApiError ? error.code : "internal_error");
    } finally {
      setBusy(false);
    }
  }

  function handleEdit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault();
    const body = draft.trim();
    if (body === "" || body === message.body) {
      setMode("idle");
      return;
    }
    void run(() => editMessage(message.id, body));
  }

  function cancel(): void {
    setMode("idle");
    setErrorCode(null);
  }

  if (mode === "editing") {
    return (
      <form
        onSubmit={handleEdit}
        className="border-gold/50 flex flex-col gap-1.5 rounded-sm border bg-[#1e1813] px-2.5 py-2"
      >
        <input
          type="text"
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => event.key === "Escape" && cancel()}
          maxLength={MESSAGE_MAX_LENGTH}
          aria-label={text.editLabel}
          disabled={busy}
          autoFocus
          className="border-line bg-panel text-ink focus:border-gold h-7 rounded-xs border px-2 text-[15px] font-medium outline-none"
        />
        {errorCode !== null && <p className="text-danger text-sm">{errorLabel(errorCode)}</p>}
        <div className="flex justify-end gap-[18px]">
          <button type="submit" disabled={busy} className={`${ACTION_BUTTON} text-gold`}>
            {text.save}
          </button>
          <button type="button" onClick={cancel} className={`${ACTION_BUTTON} text-ink-muted`}>
            {text.cancel}
          </button>
        </div>
      </form>
    );
  }

  const showActions = interactive;
  return (
    <div
      className={
        showActions
          ? "group relative -mx-2.5 rounded-sm px-2.5 py-0.5 focus-within:bg-[#1e1813] hover:bg-[#1e1813]"
          : ""
      }
    >
      <p
        className={`text-[15px] leading-[19px] font-medium break-words ${
          message.isNotice ? "text-copper-light italic" : "text-ink"
        }`}
      >
        {message.pinned && (
          <span aria-label={text.pinnedForAll} className="mr-1">
            📌
          </span>
        )}
        <AuthorName message={message} />
        {message.roll !== null ? (
          <RollMessage roll={message.roll} />
        ) : (
          message.body !== null && <MessageBody body={message.body} />
        )}
        {message.edited && <span className="text-ink-muted"> {text.edited}</span>}
      </p>
      {errorCode !== null && <p className="text-danger text-sm">{errorLabel(errorCode)}</p>}
      {showActions && mode === "idle" && (
        <MessageActions>
          <PinButton message={message} viewerIsGm={viewerIsGm && message.channel !== "private"} />
          {canModerate && message.roll === null && !message.isNotice && (
            <button
              type="button"
              onClick={() => {
                setDraft(message.body ?? "");
                setMode("editing");
              }}
              aria-label={text.edit}
              title={text.edit}
              className={`${ICON_BUTTON} text-gold`}
            >
              ✎
            </button>
          )}
          {canModerate && (
            <button
              type="button"
              onClick={() => setMode("confirming")}
              aria-label={text.delete}
              title={text.delete}
              className={`${ICON_BUTTON} text-danger`}
            >
              ✕
            </button>
          )}
        </MessageActions>
      )}
      {showActions && canModerate && (
        <ConfirmDialog
          open={mode === "confirming"}
          title={text.confirmDeleteTitle}
          question={text.confirmDelete}
          confirmLabel={text.delete}
          cancelLabel={text.cancel}
          onConfirm={() => {
            if (!busy) void run(() => deleteMessage(message.id));
          }}
          onCancel={cancel}
        />
      )}
    </div>
  );
}
