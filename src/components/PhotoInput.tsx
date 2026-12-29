import { useRef, useState } from "react";

import { cn } from "@/utils/cn";

/** Sélecteur de photo : galerie/appareil sur mobile, glisser-déposer sur ordinateur. */
export function PhotoInput({
  onPick,
  busy,
  label = "Choisir une photo",
  compact = false,
  disabled = false,
}: {
  onPick: (file: File) => void;
  busy?: boolean;
  label?: string;
  compact?: boolean;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);

  return (
    <div
      className={cn(
        "rounded-2xl border border-dashed p-3 transition-colors sm:p-4",
        over ? "border-gold bg-gold/10" : "border-gold/25 bg-night-800/30",
      )}
      onDragOver={(event) => {
        if (disabled || busy) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (disabled || busy) return;
        event.preventDefault();
        setOver(false);
        const file = event.dataTransfer.files?.[0];
        if (file) onPick(file);
      }}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onPick(file);
          event.target.value = "";
        }}
      />
      <button
        type="button"
        className="btn btn-gold w-full"
        disabled={disabled || busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? "Préparation de la photo…" : label}
      </button>
      {!compact ? (
        <p className="mt-2 text-center text-[0.72rem] leading-relaxed text-cream/50">
          Recadrée au carré et compressée automatiquement. Sur ordinateur, vous pouvez aussi glisser une image ici.
        </p>
      ) : null}
    </div>
  );
}
