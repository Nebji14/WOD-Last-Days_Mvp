"use client";

/**
 * Texte d'un message, avec ses liens cliquables et ses GIF.
 *
 * Tout passe par des nœuds React : aucun HTML n'est interprété. Un lien s'ouvre
 * dans un nouvel onglet, sans donner la main sur la table à la page ouverte.
 */
import { labels } from "@/shared/i18n";

import { parseRichText } from "../richText";

export function MessageBody({ body }: { readonly body: string }) {
  return (
    <>
      {parseRichText(body).map((part, index) => {
        if (part.kind === "text") {
          return <span key={index}>{part.text}</span>;
        }
        if (part.kind === "link") {
          return (
            <a
              key={index}
              href={part.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-copper-light break-all underline underline-offset-2 hover:brightness-125"
            >
              {part.url}
            </a>
          );
        }
        return (
          // eslint-disable-next-line @next/next/no-img-element -- GIF animé hébergé par GIPHY
          <img
            key={index}
            src={part.url}
            alt={labels.chat.gifAlt}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="my-1 block max-h-[180px] max-w-full rounded-sm"
          />
        );
      })}
    </>
  );
}
