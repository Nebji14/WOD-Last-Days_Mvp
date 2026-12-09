"use client";

/**
 * Synchronisation du chat avec le serveur.
 *
 * - Chaque événement `chat.message` met à jour le message concerné, dans son
 *   fil : création, modification ou suppression. Un message nouveau d'un
 *   autre participant allume le voyant de son fil ; celui du MJ dans sa
 *   rubrique fait aussi sonner le chat des joueurs. Un message privé reçu
 *   ouvre l'onglet de son auteur.
 * - Un participant qui change de nom affiché est renommé sur ses messages.
 * - Le nom d'un compte supprimé disparaît de ses messages.
 * - À chaque (re)connexion, les messages récents et les épingles sont rechargés
 *   pour rattraper ce qui a été manqué, puis les envois en attente repartent.
 */
import { useEffect } from "react";

import { unlockAudioOnGesture } from "@/shared/audio/context";
import type { RealtimeClient, RealtimeStatus } from "@/shared/realtime/client";

import { useChatAlerts } from "./alerts";
import { type ChatMessage, parseMessage, parseRemovedAccount, parseRenamedAccount } from "./api";
import { type ConversationKey, conversationOf, peerOf } from "./conversation";
import { usePinsStore } from "./pinsStore";
import { usePrivateTabs } from "./privateTabs";
import { chatStoreOf, knownConversations } from "./store";

const PENDING_RETRY_MS = 5000;

/** Range un message reçu et signale sa nouveauté au lecteur. */
function receive(message: ChatMessage, viewerId: string, viewerIsGm: boolean): void {
  const key = conversationOf(message, viewerId);
  const store = chatStoreOf(key).getState();
  const isNew = !store.messages.some((known) => known.id === message.id);
  store.upsert(message);
  usePinsStore.getState().noteMessage(message);
  if (isNew && message.deletedBy === null && message.author.id !== viewerId) {
    const peer = peerOf(key);
    if (peer !== null) {
      usePrivateTabs.getState().open(peer);
    }
    const ring = message.channel === "gm" && !viewerIsGm;
    useChatAlerts.getState().noteIncoming(key, ring);
  }
}

function forEachChannel(action: (key: ConversationKey) => void): void {
  knownConversations().forEach(action);
}

export function useChatSync(
  realtime: RealtimeClient | null,
  status: RealtimeStatus,
  viewerId: string,
  viewerIsGm: boolean,
): void {
  useEffect(() => {
    if (realtime === null) {
      return;
    }
    // La sonnerie arrive sans geste du joueur : le son doit être réveillé avant.
    unlockAudioOnGesture();
    const unsubscribe = realtime.on("chat.message", (data) => {
      const message = parseMessage(data);
      if (message !== null) {
        receive(message, viewerId, viewerIsGm);
      }
    });
    const unsubscribeRename = realtime.on("account.changed", (data) => {
      const renamed = parseRenamedAccount(data);
      if (renamed !== null) {
        forEachChannel((channel) =>
          chatStoreOf(channel).getState().renameAuthor(renamed.id, renamed.displayName),
        );
      }
    });
    const unsubscribeRemoval = realtime.on("account.removed", (data) => {
      const removedId = parseRemovedAccount(data);
      if (removedId !== null) {
        forEachChannel((channel) => chatStoreOf(channel).getState().forgetAuthor(removedId));
      }
    });
    return () => {
      unsubscribe();
      unsubscribeRename();
      unsubscribeRemoval();
      forEachChannel((channel) => chatStoreOf(channel).getState().reset());
      usePinsStore.getState().reset();
      usePrivateTabs.getState().reset();
      useChatAlerts.getState().reset();
    };
  }, [realtime, viewerId, viewerIsGm]);

  useEffect(() => {
    if (status !== "online") {
      return;
    }
    // Un échec est rattrapé à la prochaine reconnexion ; les messages suivants arrivent par le temps réel.
    forEachChannel((channel) => {
      const chat = chatStoreOf(channel).getState();
      void chat.loadLatest().catch(() => undefined);
      void chat.flushPending();
    });
    void usePinsStore
      .getState()
      .load()
      .catch(() => undefined);
  }, [status]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      forEachChannel((channel) => {
        const chat = chatStoreOf(channel).getState();
        if (chat.pending.some((entry) => entry.errorCode === null)) {
          void chat.flushPending();
        }
      });
    }, PENDING_RETRY_MS);
    return () => window.clearInterval(timer);
  }, []);
}
