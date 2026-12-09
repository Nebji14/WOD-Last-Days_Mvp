"use client";

/**
 * Recherche et choix d'un GIF : un clic l'envoie aussitôt dans le chat.
 *
 * Sans texte, les GIF du moment sont proposés. La recherche part après une
 * courte pause dans la frappe, pour ménager le quota de la source.
 */
import { useEffect, useState } from "react";

import { ApiError } from "@/shared/api/client";
import { errorLabel, labels } from "@/shared/i18n";

import { type Gif, searchGifs } from "../extrasApi";

const TYPING_PAUSE_MS = 400;

interface GifPickerProps {
  readonly onPick: (url: string) => void;
}

type Result =
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly gifs: readonly Gif[] }
  | { readonly status: "error"; readonly code: string };

export function GifPicker({ onPick }: GifPickerProps) {
  const text = labels.chat;
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<Result>({ status: "loading" });

  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      setResult({ status: "loading" });
      searchGifs(query.trim()).then(
        (gifs) => active && setResult({ status: "ready", gifs }),
        (error: unknown) =>
          active &&
          setResult({
            status: "error",
            code: error instanceof ApiError ? error.code : "internal_error",
          }),
      );
    }, TYPING_PAUSE_MS);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [query]);

  return (
    <div className="flex w-[340px] flex-col gap-2 p-2">
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        maxLength={50}
        autoFocus
        aria-label={text.gifSearch}
        placeholder={text.gifSearch}
        className="border-line bg-field text-ink focus:border-gold h-8 rounded-xs border px-2 text-[15px] outline-none placeholder:italic"
      />
      <div className="grid h-[240px] grid-cols-3 content-start gap-1 overflow-y-auto [scrollbar-width:thin]">
        {result.status === "loading" && (
          <p className="text-ink-faint col-span-3 text-sm italic">{text.gifLoading}</p>
        )}
        {result.status === "error" && (
          <p className="text-danger col-span-3 text-sm">{errorLabel(result.code)}</p>
        )}
        {result.status === "ready" && result.gifs.length === 0 && (
          <p className="text-ink-faint col-span-3 text-sm italic">{text.gifNone}</p>
        )}
        {result.status === "ready" &&
          result.gifs.map((gif) => (
            <button
              key={gif.id}
              type="button"
              onClick={() => onPick(gif.url)}
              title={gif.title}
              className="h-[76px] cursor-pointer overflow-hidden rounded-xs bg-black/40 hover:ring-2 hover:ring-[var(--color-gold)]"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- aperçu servi par GIPHY */}
              <img
                src={gif.preview}
                alt={gif.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className="size-full object-cover"
              />
            </button>
          ))}
      </div>
      <p className="text-ink-faint text-right text-[11px] italic">{text.gifCredit}</p>
    </div>
  );
}
