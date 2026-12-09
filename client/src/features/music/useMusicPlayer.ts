"use client";

/**
 * Lecteur d'un participant, calé sur la lecture commune.
 *
 * Seul le MJ met en pause, reprend ou change de morceau : chacun règle
 * seulement son volume. Une pause venue du lecteur lui-même (clic sur l'image)
 * est annulée aussitôt, et la lecture reprend là où en est la table.
 *
 * La musique démarre seule. Si le navigateur refuse le son tant que la page
 * n'a reçu aucun clic, elle joue muette, et le son vient au premier clic ou à
 * la première touche, où que ce soit.
 */
import { type RefObject, useEffect, useRef, useState } from "react";

import type { HeardMusic } from "./model";
import { expectedPosition, needsSeek } from "./sync";
import {
  mountPlayer,
  PLAYER_CUED,
  PLAYER_PAUSED,
  PLAYER_PLAYING,
  PLAYER_UNSTARTED,
  type YouTubePlayer,
} from "./youtubePlayer";

const CHECK_INTERVAL_MS = 3000;
/** Délai laissé au lecteur pour démarrer avant de conclure à un son refusé. */
const AUTOPLAY_GRACE_MS = 1500;

/** Dernier état appliqué au lecteur. */
interface Applied {
  readonly playId: number;
  readonly playing: boolean;
}

interface MusicPlayerOptions {
  readonly container: RefObject<HTMLDivElement | null>;
  readonly heard: HeardMusic;
  /** Volume personnel, de 0 à 100. */
  readonly volume: number;
  /** Le morceau de cette lecture ne se joue chez personne. */
  readonly onUnplayable: (playId: number) => void;
}

/** Remet le lecteur en lecture à la position de la table, si la table joue. */
function followTable(player: YouTubePlayer, heard: HeardMusic): void {
  if (!heard.now.playing) {
    return;
  }
  const position = expectedPosition(heard, performance.now());
  if (needsSeek(player.getCurrentTime(), position)) {
    player.seekTo(position, true);
  }
  player.playVideo();
}

interface MusicPlayerState {
  /** Le lecteur est en échec sur cet écran. */
  readonly failed: boolean;
  /** Le navigateur attend un clic pour donner le son. */
  readonly muted: boolean;
}

export function useMusicPlayer(options: MusicPlayerOptions): MusicPlayerState {
  const { container, heard, volume, onUnplayable } = options;
  const [player, setPlayer] = useState<YouTubePlayer | null>(null);
  const [failedPlayId, setFailedPlayId] = useState<number | null>(null);
  const [muted, setMuted] = useState(false);
  const applied = useRef<Applied | null>(null);
  const latest = useRef({ heard, onUnplayable });

  useEffect(() => {
    latest.current = { heard, onUnplayable };
  }, [heard, onUnplayable]);

  useEffect(() => {
    const element = container.current;
    const track = latest.current.heard.now.track;
    if (element === null || track === null) {
      return;
    }
    const playId = (): number => latest.current.heard.now.playId;
    let mounted: YouTubePlayer | null = null;
    const unmount = mountPlayer(element, track.videoId, {
      onReady: (ready) => {
        mounted = ready;
        setPlayer(ready);
      },
      onUnplayable: () => {
        setFailedPlayId(playId());
        latest.current.onUnplayable(playId());
      },
      onFailure: () => setFailedPlayId(playId()),
      // La pause demandée par le MJ arrive avec `playing` à faux : rien à reprendre.
      onPaused: () => {
        if (mounted !== null) {
          followTable(mounted, latest.current.heard);
        }
      },
    });
    return () => {
      unmount();
      applied.current = null;
      setPlayer(null);
    };
  }, [container]);

  // Applique chaque commande du MJ.
  useEffect(() => {
    const { now } = heard;
    if (player === null || now.track === null) {
      return;
    }
    const previous = applied.current;
    const position = expectedPosition(heard, performance.now());
    if (previous === null || previous.playId !== now.playId) {
      const start = { videoId: now.track.videoId, startSeconds: position };
      if (now.playing) {
        player.loadVideoById(start);
      } else {
        player.cueVideoById(start);
      }
    } else if (!now.playing) {
      const state = player.getPlayerState();
      player.pauseVideo();
      // Se déplacer dans une vidéo jamais lancée la démarrerait.
      const started = state !== PLAYER_CUED && state !== PLAYER_UNSTARTED;
      if (started && needsSeek(player.getCurrentTime(), position)) {
        player.seekTo(position, true);
      }
    } else {
      if (needsSeek(player.getCurrentTime(), position)) {
        player.seekTo(position, true);
      }
      if (!previous.playing) {
        player.playVideo();
      }
    }
    applied.current = { playId: now.playId, playing: now.playing };
  }, [heard, player]);

  useEffect(() => {
    if (player !== null && !muted) {
      player.unMute();
      player.setVolume(volume);
    }
  }, [player, volume, muted]);

  // Son refusé : la musique joue muette jusqu'au premier geste sur la page.
  // YouTube peut aussi couper le son lui-même pour lancer la vidéo malgré tout.
  useEffect(() => {
    if (player === null) {
      return;
    }
    const timer = window.setTimeout(() => {
      const table = latest.current.heard;
      if (table.now.playing && (player.getPlayerState() !== PLAYER_PLAYING || player.isMuted())) {
        player.mute();
        followTable(player, table);
        setMuted(true);
      }
    }, AUTOPLAY_GRACE_MS);
    return () => window.clearTimeout(timer);
  }, [player, heard.now.playId]);

  useEffect(() => {
    if (player === null || !muted) {
      return;
    }
    const wake = (): void => {
      player.unMute();
      followTable(player, latest.current.heard);
      setMuted(false);
    };
    window.addEventListener("pointerdown", wake, { once: true, capture: true });
    window.addEventListener("keydown", wake, { once: true, capture: true });
    return () => {
      window.removeEventListener("pointerdown", wake, { capture: true });
      window.removeEventListener("keydown", wake, { capture: true });
    };
  }, [player, muted]);

  // Rattrape un lecteur en retard (publicité) ou arrêté alors que la table joue.
  useEffect(() => {
    if (player === null) {
      return;
    }
    const timer = window.setInterval(() => {
      const current = latest.current.heard;
      const state = player.getPlayerState();
      if (state === PLAYER_PLAYING || state === PLAYER_PAUSED) {
        followTable(player, current);
      }
    }, CHECK_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [player]);

  return { failed: failedPlayId === heard.now.playId, muted };
}
