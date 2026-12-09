import { describe, expect, it } from "vitest";

import { isGifUrl, parseRichText } from "./richText";

describe("parseRichText", () => {
  it("garde un texte sans adresse tel quel", () => {
    expect(parseRichText("Bonsoir à tous")).toEqual([{ kind: "text", text: "Bonsoir à tous" }]);
  });

  it("transforme une adresse en lien, sans la ponctuation finale", () => {
    expect(parseRichText("Regarde https://example.com/page, vite.")).toEqual([
      { kind: "text", text: "Regarde " },
      { kind: "link", url: "https://example.com/page" },
      { kind: "text", text: ", vite." },
    ]);
  });

  it("affiche un GIF de GIPHY en image", () => {
    const url = "https://media.giphy.com/media/abc/giphy.gif";
    expect(parseRichText(url)).toEqual([{ kind: "gif", url }]);
  });

  it("n'accepte aucun autre schéma que http et https", () => {
    expect(parseRichText("javascript:alert(1)")).toEqual([
      { kind: "text", text: "javascript:alert(1)" },
    ]);
  });
});

describe("isGifUrl", () => {
  it("refuse une image hors de GIPHY ou sans HTTPS", () => {
    expect(isGifUrl("https://evil.example/a.gif")).toBe(false);
    expect(isGifUrl("http://media.giphy.com/media/a/giphy.gif")).toBe(false);
    expect(isGifUrl("https://media.giphy.com.evil.example/a.gif")).toBe(false);
  });
});
