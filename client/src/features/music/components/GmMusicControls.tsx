"use client";

/**
 * Commandes du MJ dans l'encart de musique de la table.
 *
 * Elles agissent pour toute la table, comme celles de la fenêtre Musique ; le
 * volume, lui, reste propre à chacun.
 */
import { labels } from "@/shared/i18n";

import { pauseMusic, resumeMusic, showVideo, skipTrack, stopMusic } from "../api";
import type { HeardMusic } from "../model";

const CONTROL =
  "font-display text-ink border-line-strong flex-1 cursor-pointer rounded-xs border bg-black/30 px-1.5 py-1.5 text-[9px] font-bold tracking-[1.5px] hover:brightness-125";
const HIDE_VIDEO =
  "from-blood-from to-blood-to border-blood-line font-display text-ink-bright h-9 cursor-pointer rounded-xs border bg-linear-to-b text-[11px] font-bold tracking-[2.5px] shadow-[0_0_16px_rgb(216_53_44/0.33)] hover:brightness-110";

/** Lance une commande ; un échec est seulement journalisé, l'état suit la table. */
function command(action: () => Promise<void>, failure: string): void {
  action().catch((error: unknown) => console.warn(failure, error));
}

export function GmMusicControls({ heard }: { readonly heard: HeardMusic }) {
  const text = labels.musicTool;
  const { playing, playId, videoShown } = heard.now;

  return (
    <>
      <div className="flex gap-1.5">
        <button
          type="button"
          onClick={() => command(playing ? pauseMusic : resumeMusic, "Lecture non changée")}
          className={`${CONTROL} border-gold text-gold`}
        >
          {playing ? text.pause : text.resume}
        </button>
        <button
          type="button"
          onClick={() => command(() => skipTrack(playId), "Morceau non passé")}
          className={CONTROL}
        >
          {text.next}
        </button>
        <button
          type="button"
          onClick={() => command(stopMusic, "Musique non arrêtée")}
          className={CONTROL}
        >
          {text.stop}
        </button>
      </div>
      {videoShown && (
        <button
          type="button"
          onClick={() => command(() => showVideo(false), "Vidéo non rangée")}
          className={HIDE_VIDEO}
        >
          {labels.tableMusic.hideVideo}
        </button>
      )}
    </>
  );
}
