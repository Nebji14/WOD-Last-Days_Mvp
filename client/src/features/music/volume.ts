"use client";

/**
 * Volume personnel, retenu par le navigateur d'une séance à l'autre.
 *
 * Il ne concerne que cet écran : le MJ le règle aussi bien depuis la table que
 * depuis sa fenêtre Musique, et les deux restent d'accord grâce à l'événement
 * `storage`, émis dans les autres fenêtres du même site.
 */
import { useEffect, useState } from "react";

const STORAGE_KEY = "hunter:music-volume";
const DEFAULT_VOLUME = 50;

function parseVolume(stored: string | null): number {
  const volume = stored === null ? DEFAULT_VOLUME : Number(stored);
  return volume >= 0 && volume <= 100 ? volume : DEFAULT_VOLUME;
}

function readVolume(): number {
  try {
    return parseVolume(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    // Stockage bloqué par le navigateur : le volume par défaut convient.
    return DEFAULT_VOLUME;
  }
}

function saveVolume(volume: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(volume));
  } catch (error) {
    console.warn("Volume non retenu", error);
  }
}

/** Volume personnel partagé entre les fenêtres ouvertes de ce navigateur. */
export function usePersonalVolume(): readonly [number, (volume: number) => void] {
  const [volume, setVolume] = useState(readVolume);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) {
        setVolume(parseVolume(event.newValue));
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const change = (next: number) => {
    setVolume(next);
    saveVolume(next);
  };
  return [volume, change] as const;
}
