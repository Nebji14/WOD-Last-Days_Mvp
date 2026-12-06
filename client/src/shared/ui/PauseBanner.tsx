/** Bandeau qui annonce la pause de la table, quand le MJ montre une image ou une vidéo. */

interface PauseBannerProps {
  readonly text: string;
  readonly className?: string;
}

export function PauseBanner({ text, className = "" }: PauseBannerProps) {
  return (
    <p
      className={`border-copper font-display text-ink-bright flex items-center gap-3 rounded-full border bg-black/60 px-5 py-2 text-[11px] font-bold tracking-[2.5px] ${className}`}
    >
      <span aria-hidden="true" className="bg-copper size-2 rounded-full" />
      {text}
    </p>
  );
}
