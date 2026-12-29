import { useRef, useState } from "react";

import { cn } from "@/utils/cn";

export interface BoardProps {
  photoUrl: string | null;
  /** côté du puzzle (6, 7 ou 8) */
  n: number;
  /** order[position] = index de la pièce d'origine */
  order: number[] | null;
  /** pièce tenue par moi (index de position), ou null */
  selected: number | null;
  /** pièce verrouillée par l'autre joueur (Puzzle ensemble) */
  locked?: { tile: number; by: string } | null;
  interactive: boolean;
  /** true quand la pièce est à sa bonne place : léger liseré doré */
  hint?: boolean;
  myTone?: "gold" | "rose";
  onSelect: (tile: number | null) => void;
  onSwap: (a: number, b: number) => void;
  onDenied?: () => void;
  ariaLabel: string;
}

/*
 * Plateau de puzzle : grille carrée, pièces positionnées en absolu pour glisser
 * d'une case à l'autre. Téléphone : toucher deux pièces. PC : clic ou glisser-déposer.
 */
export function Board({
  photoUrl,
  n,
  order,
  selected,
  locked = null,
  interactive,
  hint = true,
  myTone = "gold",
  onSelect,
  onSwap,
  onDenied,
  ariaLabel,
}: BoardProps) {
  const dragFrom = useRef<number | null>(null);
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);

  const ringSelected =
    myTone === "rose"
      ? "shadow-[0_0_0_3px_rgba(237,163,173,0.95),0_12px_30px_-8px_rgba(0,0,0,0.8)]"
      : "shadow-[0_0_0_3px_rgba(232,207,154,0.95),0_12px_30px_-8px_rgba(0,0,0,0.8)]";

  const handleTap = (pos: number) => {
    if (!interactive) return;
    if (locked && locked.tile === pos) {
      onDenied?.();
      return;
    }
    if (selected === null) {
      onSelect(pos);
    } else if (selected === pos) {
      onSelect(null);
    } else {
      onSwap(selected, pos);
    }
  };

  if (!order || order.length !== n * n) {
    return (
      <div
        className="plate relative w-full animate-pulse rounded-[1.35rem] bg-night-800/70"
        style={{ aspectRatio: "1 / 1" }}
        aria-hidden
      />
    );
  }

  const total = n * n;
  const posOfTile = new Array<number>(total);
  for (let pos = 0; pos < total; pos++) posOfTile[order[pos]] = pos;

  return (
    <div
      className="plate relative w-full touch-none select-none overflow-hidden rounded-[1.35rem]"
      style={{ aspectRatio: "1 / 1" }}
      role="group"
      aria-label={ariaLabel}
      onContextMenu={(event) => event.preventDefault()}
    >
      {order.map((_, pos) => {
        const tile = order[pos];
        const col = pos % n;
        const row = Math.floor(pos / n);
        const tCol = tile % n;
        const tRow = Math.floor(tile / n);
        const isSelected = selected === pos;
        const isLocked = locked?.tile === pos;
        const isOver = over === pos;
        const isHome = hint && pos === tile;

        const backgroundPosition = `${n > 1 ? (tCol * 100) / (n - 1) : 50}% ${n > 1 ? (tRow * 100) / (n - 1) : 50}%`;

        return (
          <button
            key={tile}
            type="button"
            disabled={!interactive}
            draggable={interactive && !isLocked}
            aria-label={
              isLocked
                ? `Pièce ${tile + 1}, tenue par ${locked?.by ?? "l'autre joueur"}`
                : isSelected
                  ? `Pièce ${tile + 1}, sélectionnée`
                  : `Pièce ${tile + 1}`
            }
            aria-pressed={isSelected}
            onClick={() => handleTap(pos)}
            onDragStart={(event) => {
              if (!interactive) {
                event.preventDefault();
                return;
              }
              if (isLocked) {
                event.preventDefault();
                onDenied?.();
                return;
              }
              dragFrom.current = pos;
              setDragging(pos);
              event.dataTransfer.effectAllowed = "move";
              try {
                event.dataTransfer.setData("text/plain", String(pos));
              } catch {
                /* certains navigateurs refusent l'écriture */
              }
            }}
            onDragEnd={() => {
              dragFrom.current = null;
              setDragging(null);
              setOver(null);
            }}
            onDragOver={(event) => {
              if (!interactive || dragFrom.current === null) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = "move";
              if (over !== pos) setOver(pos);
            }}
            onDragLeave={() => {
              if (over === pos) setOver(null);
            }}
            onDrop={(event) => {
              if (!interactive) return;
              event.preventDefault();
              const from = dragFrom.current;
              dragFrom.current = null;
              setDragging(null);
              setOver(null);
              if (from === null || from === pos) return;
              if (isLocked) {
                onDenied?.();
                return;
              }
              onSwap(from, pos);
            }}
            className={cn(
              "absolute left-0 top-0 m-0 appearance-none border-0 bg-night-800 bg-no-repeat p-0 outline-none",
              "shadow-[inset_0_0_0_1px_rgba(7,21,16,0.34)]",
              "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
              interactive ? "cursor-pointer" : "cursor-default",
              isHome && !isSelected && !isLocked && "shadow-[inset_0_0_0_1px_rgba(232,207,154,0.5)]",
              dragging === pos && "opacity-45",
              isOver && "brightness-125",
              isSelected && `z-10 rounded-[0.45rem] ${ringSelected}`,
              isLocked && "z-10 rounded-[0.45rem] shadow-[0_0_0_3px_rgba(237,163,173,0.95),0_12px_30px_-8px_rgba(0,0,0,0.8)]",
            )}
            style={{
              width: `${100 / n}%`,
              height: `${100 / n}%`,
              transform: `translate(${col * 100}%, ${row * 100}%)`,
              backgroundImage: photoUrl ? `url("${photoUrl}")` : undefined,
              backgroundSize: `${n * 100}% ${n * 100}%`,
              backgroundPosition,
              opacity: dragging === pos ? 0.45 : 1,
            }}
          >
            {isLocked ? (
              <span className="pointer-events-none absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-night-900/80 text-rose shadow-[0_2px_8px_rgba(0,0,0,0.6)] sm:h-6 sm:w-6">
                <svg viewBox="0 0 24 24" fill="none" className="h-3 w-3 sm:h-3.5 sm:w-3.5" aria-hidden>
                  <rect x="5.5" y="10.5" width="13" height="9.5" rx="2.4" stroke="currentColor" strokeWidth="1.8" />
                  <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
              </span>
            ) : null}
          </button>
        );
      })}

      {!photoUrl ? (
        <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-night-900/75 text-[0.62rem] uppercase tracking-[0.28em] text-cream/60">
          Photo en route…
        </div>
      ) : null}
    </div>
  );
}
