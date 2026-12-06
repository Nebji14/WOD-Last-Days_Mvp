"use client";

/**
 * Musique de la table, pour tous.
 *
 * Le MJ seul commande la lecture : chacun ne règle que son volume, la musique
 * reste affichée et suit la table. Le navigateur exige un clic avant de jouer
 * du son : chacun l'active une fois. Le lecteur vit hors de la scène mise à
 * l'échelle, car il doit garder une taille minimale et rester visible. Côté
 * joueur, l'encart est réduit et n'annonce pas le morceau.
 *
 * Quand le MJ montre la vidéo, elle passe en grand comme une image montrée :
 * la table est voilée et en pause, et seul le MJ la range. Le même lecteur
 * change de taille, rien n'est rechargé.
 */
import { useEffect, useRef, useState } from "react";

import { labels } from "@/shared/i18n";
import type { RealtimeClient } from "@/shared/realtime/client";
import { PauseBanner } from "@/shared/ui/PauseBanner";

import { showVideo, skipTrack } from "../api";
import type { HeardMusic } from "../model";
import { useDrag } from "../useDrag";
import { useMusicPlayer } from "../useMusicPlayer";
import { useTableMusic } from "../useTableMusic";
import { readVolume, saveVolume } from "../volume";

const PANEL =
  "border-line bg-panel text-ink fixed z-[70] max-w-[calc(100vw-32px)] rounded-md border shadow-[0_8px_32px_rgb(0_0_0/0.6)]";
/** Vidéo en grand au centre ; la largeur suit la hauteur pour ne pas déborder. */
const LARGE =
  "inset-0 m-auto h-fit min-w-[202px] w-[min(960px,calc(100vw-32px),calc((100vh-200px)*16/9))]";
const ACTION =
  "font-display text-ink flex-1 cursor-pointer rounded-xs border px-2 py-1.5 text-[10px] font-bold tracking-[2px] hover:brightness-125";

interface TableMusicProps {
  readonly realtime: RealtimeClient | null;
  readonly isGm: boolean;
}

export function TableMusic({ realtime, isGm }: TableMusicProps) {
  const heard = useTableMusic(realtime);
  const [enabled, setEnabled] = useState(false);

  if (heard === null || heard.now.track === null) {
    return null;
  }
  const { videoShown, track } = heard.now;
  // Le bouton des dés du MJ occupe le coin en bas à gauche. La largeur du joueur
  // laisse au lecteur ses 200 pixels minimum, bordures déduites.
  const corner = isGm ? "bottom-20 left-4 w-[256px]" : "bottom-4 left-4 w-[202px]";
  const place = videoShown ? LARGE : corner;
  const text = labels.tableMusic;
  const title = isGm ? track.title : videoShown ? text.videoTitle : text.discreetTitle;
  return (
    <>
      {videoShown && <VideoVeil />}
      {enabled ? (
        <Player heard={heard} title={title} place={place} isGm={isGm} />
      ) : (
        <SoundOff
          title={title}
          action={videoShown ? text.watch : text.enable}
          place={place}
          onEnable={() => setEnabled(true)}
        />
      )}
    </>
  );
}

/** Voile posé sur toute la table pendant la vidéo : plus rien n'y est cliquable. */
function VideoVeil() {
  return (
    <div
      aria-hidden="true"
      className="animate-pause-veil fixed inset-0 z-[60] flex justify-center bg-black/70 backdrop-blur-md"
    >
      <PauseBanner text={labels.tableMusic.pauseBanner} className="mt-6 h-fit" />
    </div>
  );
}

interface SoundOffProps {
  readonly title: string;
  readonly action: string;
  readonly place: string;
  readonly onEnable: () => void;
}

function SoundOff({ title, action, place, onEnable }: SoundOffProps) {
  const text = labels.tableMusic;

  return (
    <aside aria-label={text.label} className={`${PANEL} ${place} flex flex-col gap-2 p-3`}>
      <p className="truncate text-[16px]" title={title}>
        <span aria-hidden="true" className="text-gold">
          ♪{" "}
        </span>
        {title}
      </p>
      <button type="button" onClick={onEnable} className={`${ACTION} border-gold`}>
        {action}
      </button>
    </aside>
  );
}

interface PlayerProps {
  readonly heard: HeardMusic;
  readonly title: string;
  readonly place: string;
  readonly isGm: boolean;
}

function Player({ heard, title, place, isGm }: PlayerProps) {
  const text = labels.tableMusic;
  const panel = useRef<HTMLElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const [volume, setVolume] = useState(readVolume);
  const { handlers, reset } = useDrag(panel);
  const large = heard.now.videoShown;
  const failed = useMusicPlayer({
    container,
    heard,
    volume,
    // Le MJ passe le morceau pour tous ; le serveur refuserait un joueur.
    onUnplayable: (playId) => {
      if (isGm) {
        skipTrack(playId).catch((error: unknown) => console.warn("Morceau non passé", error));
      }
    },
  });

  // Chaque format a sa place : le déplacement de l'un ne décale pas l'autre.
  useEffect(reset, [large, reset]);

  return (
    <aside ref={panel} aria-label={text.label} className={`${PANEL} ${place}`}>
      <p
        {...handlers}
        title={`${title} · ${text.move}`}
        className="cursor-move touch-none truncate px-3 py-1.5 text-[15px] select-none"
      >
        <span aria-hidden="true" className="text-gold">
          ♪{" "}
        </span>
        {title}
      </p>
      <div
        ref={container}
        className={`min-h-[200px] w-full bg-black [&>iframe]:size-full ${
          large ? "aspect-video" : "h-[200px]"
        }`}
      />
      {failed && (
        <p role="status" className="text-danger px-3 pt-2 text-sm italic">
          {text.failed}
        </p>
      )}
      <div className="flex flex-col gap-2 px-3 py-2">
        <input
          type="range"
          min={0}
          max={100}
          value={volume}
          aria-label={text.volume}
          onChange={(event) => {
            const next = Number(event.target.value);
            setVolume(next);
            saveVolume(next);
          }}
          className="accent-gold w-full min-w-0"
        />
        {isGm && large && (
          <button
            type="button"
            onClick={() => {
              showVideo(false).catch((error: unknown) => console.warn("Vidéo non rangée", error));
            }}
            className="from-blood-from to-blood-to border-blood-line font-display text-ink-bright h-9 cursor-pointer rounded-xs border bg-linear-to-b text-[11px] font-bold tracking-[2.5px] shadow-[0_0_16px_rgb(216_53_44/0.33)] hover:brightness-110"
          >
            {text.hideVideo}
          </button>
        )}
      </div>
    </aside>
  );
}
