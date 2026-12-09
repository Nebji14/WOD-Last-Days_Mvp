"use client";

/**
 * Encart qui propose au lanceur d'ajouter sa Volonté au jet qu'il vient de
 * finir : trois dés de plus, lancés seuls, dont les réussites s'ajoutent.
 *
 * Une barre se vide pendant le délai ; l'encart disparaît ensuite de lui-même.
 */
import { useEffect, useState } from "react";

import { ApiError } from "@/shared/api/client";
import { errorLabel, labels } from "@/shared/i18n";

import { addWillpower } from "../api";
import { OFFER_MS, useWillpowerOffer } from "../willpowerOffer";

export function WillpowerOffer() {
  const roll = useWillpowerOffer((state) => state.roll);
  if (roll === null) {
    return null;
  }
  return <OfferCard key={roll.id} rollId={roll.id} />;
}

function OfferCard({ rollId }: { readonly rollId: string }) {
  const text = labels.dice;
  const dismiss = useWillpowerOffer((state) => state.dismiss);
  const [busy, setBusy] = useState(false);
  const [errorCode, setErrorCode] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(dismiss, OFFER_MS);
    return () => window.clearTimeout(timer);
  }, [dismiss]);

  function add(): void {
    setBusy(true);
    addWillpower(rollId).then(dismiss, (error: unknown) => {
      setBusy(false);
      setErrorCode(error instanceof ApiError ? error.code : "internal_error");
    });
  }

  return (
    <aside
      role="alertdialog"
      aria-label={text.willpowerOffer}
      className="animate-toast-in border-gold bg-night fixed top-[112px] left-1/2 z-[65] flex w-[340px] -translate-x-1/2 flex-col gap-2 overflow-hidden rounded-md border px-4 pt-3 pb-0 shadow-[0_0_30px_rgb(201_176_106/0.35),0_12px_30px_rgb(0_0_0/0.8)]"
    >
      <p className="font-display text-gold text-[12px] font-bold tracking-[2.5px]">
        {text.willpowerOffer}
      </p>
      <p className="text-ink-muted text-sm italic">{text.willpowerOfferHint}</p>
      {errorCode !== null && <p className="text-danger text-sm">{errorLabel(errorCode)}</p>}
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={add}
          autoFocus
          className="font-display cursor-pointer rounded-xs border border-[#D8352C] bg-gradient-to-b from-[#B3261F] to-[#7A1512] px-4 py-2 text-[11px] font-bold tracking-[2px] text-white shadow-[0_0_16px_rgb(179_38_31/0.45)] hover:brightness-110 disabled:cursor-wait disabled:opacity-60"
        >
          {text.willpowerOfferAdd}
        </button>
        <button
          type="button"
          onClick={dismiss}
          className="text-ink-muted hover:text-ink cursor-pointer text-sm italic"
        >
          {text.willpowerOfferSkip}
        </button>
      </div>
      <span
        aria-hidden="true"
        className="animate-offer-drain bg-gold -mx-4 mt-2 block h-1 origin-left"
      />
    </aside>
  );
}
