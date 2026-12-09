/**
 * Découpe le texte d'un message en morceaux : texte, liens et GIF.
 *
 * Seules les adresses http et https deviennent des liens. Un GIF de GIPHY
 * s'affiche en image ; toute autre adresse reste un lien, jamais une image.
 */

export type RichPart =
  | { readonly kind: "text"; readonly text: string }
  | { readonly kind: "link"; readonly url: string }
  | { readonly kind: "gif"; readonly url: string };

const URL_PATTERN = /https?:\/\/[^\s<>"]+/g;
/** Ponctuation collée à la fin d'une adresse, qui appartient à la phrase. */
const TRAILING = /[.,;:!?)\]}'»]+$/;
const GIF_URL = /^https:\/\/(media\d?|i)\.giphy\.com\/[A-Za-z0-9/._-]+$/;
const MAX_URL_LENGTH = 500;

/** Indique si `url` est un GIF servi par GIPHY, le seul hébergeur d'images accepté. */
export function isGifUrl(url: string): boolean {
  return url.length <= MAX_URL_LENGTH && GIF_URL.test(url.split("?", 1)[0] ?? "");
}

export function parseRichText(body: string): readonly RichPart[] {
  const parts: RichPart[] = [];
  let cursor = 0;
  for (const match of body.matchAll(URL_PATTERN)) {
    const raw = match[0];
    const url = raw.replace(TRAILING, "");
    const start = match.index;
    if (start > cursor) {
      parts.push({ kind: "text", text: body.slice(cursor, start) });
    }
    parts.push({ kind: isGifUrl(url) ? "gif" : "link", url });
    cursor = start + url.length;
  }
  if (cursor < body.length) {
    parts.push({ kind: "text", text: body.slice(cursor) });
  }
  return parts;
}
