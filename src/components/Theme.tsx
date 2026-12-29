import { useEffect, useRef, type ReactNode } from "react";

import chalet from "@/assets/chalet.jpg";
import { useAudio } from "@/lib/audio";
import type { Role } from "@/lib/types";
import { cn } from "@/utils/cn";

/* ------------------------------------------------------------------ */
/* Icônes                                                              */
/* ------------------------------------------------------------------ */

export function IconHeart({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M12 20.2S4.8 15.7 4.8 10.4A4.2 4.2 0 0 1 12 7.4a4.2 4.2 0 0 1 7.2 3c0 5.3-7.2 9.8-7.2 9.8Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function IconSparkle({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M12 3.5c.5 4.6 2.4 6.5 7 7-4.6.5-6.5 2.4-7 7-.5-4.6-2.4-6.5-7-7 4.6-.5 6.5-2.4 7-7Z"
        fill="currentColor"
        fillOpacity=".85"
      />
    </svg>
  );
}

export function IconSound({ on, className }: { on: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M4 9.8h3.2L11.5 6v12L7.2 14.2H4a1 1 0 0 1-1-1v-2.4a1 1 0 0 1 1-1Z"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {on ? (
        <>
          <path d="M15 9.2a4.2 4.2 0 0 1 0 5.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
          <path d="M17.8 6.6a8 8 0 0 1 0 10.8" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
        </>
      ) : (
        <path d="M15.5 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      )}
    </svg>
  );
}

export function IconCopy({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="9" y="9" width="10.5" height="10.5" rx="2.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M15 5.6A1.6 1.6 0 0 0 13.4 4H6.6A2.6 2.6 0 0 0 4 6.6v6.8A1.6 1.6 0 0 0 5.6 15" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconCheck({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M5 12.8l4.3 4.2L19 7.4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconArrowLeft({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M19 12H5m0 0 5.6-5.6M5 12l5.6 5.6" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconLock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="5.5" y="10.5" width="13" height="9.5" rx="2.4" stroke="currentColor" strokeWidth="1.5" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function IconClock({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <circle cx="12" cy="12" r="8.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M12 7.4V12l3 2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

export function IconCrown({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path
        d="M4 17.5 3 7.5l5 3.4L12 4.5l4 6.4 5-3.4-1 10H4Z"
        stroke="currentColor"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <path d="M4.6 20.4h14.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconRefresh({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M19.5 12a7.5 7.5 0 1 1-2.4-5.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M19.8 4.6v4.2h-4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconGrid({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <rect x="4" y="4" width="6.4" height="6.4" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <rect x="13.6" y="4" width="6.4" height="6.4" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <rect x="4" y="13.6" width="6.4" height="6.4" rx="1.4" stroke="currentColor" strokeWidth="1.3" />
      <path d="M14 17h6m-3-3v6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

export function IconSend({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden className={className}>
      <path d="M20.5 3.8 3.9 9.9l6 2.5 2.4 6.2 8.2-14.8Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="m9.9 12.4 4.4-4.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Fond « Nuit d'hiver »                                              */
/* ------------------------------------------------------------------ */

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STAR_COLORS = ["#f4efe3", "#e8cf9a", "#eda3ad", "#ffffff"];

const STARS = (() => {
  const rnd = mulberry32(20251224);
  return Array.from({ length: 64 }, () => ({
    left: rnd() * 100,
    top: rnd() * 78,
    size: 1 + rnd() * 2,
    delay: rnd() * 6,
    duration: 3.2 + rnd() * 4.6,
    color: STAR_COLORS[Math.floor(rnd() * STAR_COLORS.length)],
    opacity: 0.3 + rnd() * 0.55,
    halo: rnd() > 0.72,
  }));
})();

export function NightBackdrop() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#071510_0%,#0a1f16_46%,#0e2a1e_100%)]" />

      {/* Halos discrets : verts, roses et dorés */}
      <div className="absolute -left-28 -top-32 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(147,203,161,0.22),transparent_66%)] blur-2xl" />
      <div className="absolute -right-32 top-[16%] h-[26rem] w-[26rem] animate-glow rounded-full bg-[radial-gradient(circle,rgba(237,163,173,0.17),transparent_66%)] blur-2xl" />
      <div className="absolute -bottom-40 left-1/2 h-[30rem] w-[40rem] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(220,184,126,0.16),transparent_66%)] blur-3xl" />
      <div className="absolute left-[8%] top-[46%] h-64 w-64 rounded-full bg-[radial-gradient(circle,rgba(220,184,126,0.09),transparent_70%)] blur-2xl" />

      {/* Étoiles scintillantes */}
      <div className="absolute inset-0">
        {STARS.map((star, i) => (
          <span
            key={i}
            className="absolute rounded-full"
            style={{
              left: `${star.left}%`,
              top: `${star.top}%`,
              width: `${star.size}px`,
              height: `${star.size}px`,
              backgroundColor: star.color,
              opacity: star.opacity,
              boxShadow: star.halo ? `0 0 7px ${star.color}` : undefined,
              animation: `twinkle ${star.duration}s ease-in-out ${star.delay}s infinite`,
            }}
          />
        ))}
      </div>

      {/* Monogramme W × N en filigrane */}
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="monogram translate-y-[-2%] whitespace-nowrap text-[38vw] sm:text-[24rem]">W × N</span>
      </div>

      {/* Brume basse + vignettage */}
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(180deg,transparent,rgba(5,16,12,0.6))]" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_42%,rgba(3,10,8,0.55)_100%)]" />
      <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold/30 to-transparent" />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Neige animée (canvas, 3 profondeurs, quelques flocons en cœur)     */
/* ------------------------------------------------------------------ */

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  amp: number;
  phase: number;
  alpha: number;
  heart: boolean;
  color: string;
  depth: number;
}

function makeFlake(w: number, h: number): Flake {
  const depth = Math.random();
  const r = 0.6 + depth * depth * 2.6;
  const palette = depth > 0.68 ? ["244,239,227", "232,207,154", "237,163,173"] : ["244,239,227", "232,207,154"];
  const heart = Math.random() < 0.075 && depth > 0.42;
  return {
    x: Math.random() * w,
    y: Math.random() * h,
    r: heart ? Math.max(2.2, r * 0.92) : r,
    vy: 12 + depth * depth * 62,
    amp: 6 + depth * 26,
    phase: Math.random() * Math.PI * 2,
    alpha: 0.2 + depth * 0.5,
    heart,
    color: palette[Math.floor(Math.random() * palette.length)],
    depth,
  };
}

function paintHeart(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.34);
  ctx.bezierCurveTo(-s, -s * 0.42, -s * 0.52, -s * 1.12, 0, -s * 0.46);
  ctx.bezierCurveTo(s * 0.52, -s * 1.12, s, -s * 0.42, 0, s * 0.34);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function SnowLayer() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = 0;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      const dpr = Math.min(1.6, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(86, Math.max(34, (width * height) / 20000)));
      if (flakes.length === 0) flakes = Array.from({ length: count }, () => makeFlake(width, height));
      else if (Math.abs(flakes.length - count) > 12) flakes = Array.from({ length: count }, () => makeFlake(width, height));
    };

    const draw = (t: number, dt: number, moving: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const time = t / 1000;
      const wind = Math.sin(t * 0.00013) * 9 + Math.sin(t * 0.00031 + 1.7) * 4.5;
      for (const f of flakes) {
        if (moving) {
          f.y += f.vy * dt;
          f.x += Math.sin(time * 0.55 + f.phase) * f.amp * dt + wind * (0.25 + f.depth) * dt;
          if (f.y > height + 26) {
            f.y = -20;
            f.x = Math.random() * width;
          }
          if (f.x < -34) f.x = width + 24;
          else if (f.x > width + 34) f.x = -24;
        }
        const edge = Math.min(1, f.y / 46, Math.max(0, (height - f.y) / 46));
        ctx.globalAlpha = f.alpha * Math.max(0, edge);
        ctx.fillStyle = `rgb(${f.color})`;
        if (f.heart) {
          paintHeart(ctx, f.x, f.y, f.r * 2.6, Math.sin(time * 0.7 + f.phase) * 0.24);
        } else {
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    };

    resize();

    if (reduceMotion) {
      draw(0, 0, false);
    } else {
      const frame = (t: number) => {
        const dt = Math.min(0.05, (t - last) / 1000 || 0.016);
        last = t;
        draw(t, dt, true);
        raf = window.requestAnimationFrame(frame);
      };
      raf = window.requestAnimationFrame(frame);
    }

    window.addEventListener("resize", resize);
    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className="pointer-events-none fixed inset-0 z-30 h-full w-full" />;
}

/* ------------------------------------------------------------------ */
/* Illustration du chalet enneigé                                      */
/* ------------------------------------------------------------------ */

export function ChaletBanner({
  className,
  height = "h-44 sm:h-56",
  children,
}: {
  className?: string;
  height?: string;
  children?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "relative w-full overflow-hidden rounded-[1.5rem] border border-gold/25 shadow-[0_34px_90px_-46px_rgba(0,0,0,0.95)]",
        className,
      )}
    >
      <img
        src={chalet}
        alt="Un chalet enneigé, illuminé pour Noël, au cœur d'une forêt de sapins"
        className={cn("w-full object-cover", height)}
        draggable={false}
      />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(7,21,16,0.1)_0%,rgba(7,21,16,0.12)_45%,rgba(7,21,16,0.88)_100%)]" />
      <div className="pointer-events-none absolute inset-0 rounded-[1.5rem] shadow-[inset_0_0_70px_rgba(7,21,16,0.75)]" />
      {children ? <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">{children}</div> : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Habillage commun                                                    */
/* ------------------------------------------------------------------ */

export function Ornament({ className, label }: { className?: string; label?: string }) {
  return (
    <div className={cn("flex items-center justify-center gap-3", className)}>
      <span className="h-px w-9 bg-gradient-to-r from-transparent to-gold/50 sm:w-16" />
      {label ? <span className="eyebrow whitespace-nowrap">{label}</span> : <IconSparkle className="h-3 w-3 text-gold/70" />}
      <IconHeart className="h-3 w-3 shrink-0 text-rose/80" />
      {label ? <IconSparkle className="h-3 w-3 text-gold/60" /> : null}
      <span className="h-px w-9 bg-gradient-to-l from-transparent to-gold/50 sm:w-16" />
    </div>
  );
}

export function Card({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return <Tag className={cn("glass w-full min-w-0 p-5 sm:p-7", className)}>{children}</Tag>;
}

export function InitialBadge({ role, size = "md" }: { role: Role; size?: "sm" | "md" | "lg" }) {
  const dim = size === "sm" ? "h-8 w-8 text-lg" : size === "lg" ? "h-14 w-14 text-3xl" : "h-11 w-11 text-2xl";
  const tone =
    role === "william"
      ? "border-gold/55 bg-gold/12 text-gold-light"
      : "border-rose/55 bg-rose/12 text-rose";
  return (
    <span
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full border font-display font-medium leading-none shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]",
        dim,
        tone,
      )}
    >
      {role === "william" ? "W" : "N"}
    </span>
  );
}

export function SoundToggle() {
  const { enabled, toggle, trackTitle } = useAudio();
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      title={enabled ? `Son activé — ${trackTitle}` : "Son coupé"}
      className={cn(
        "flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-2 text-[0.56rem] font-medium uppercase tracking-[0.12em] transition active:scale-95 sm:gap-2 sm:px-3 sm:text-[0.63rem] sm:tracking-[0.18em]",
        enabled
          ? "border-gold/45 bg-gold/12 text-gold-light shadow-[0_0_24px_-10px_rgba(232,207,154,0.9)]"
          : "border-cream/15 bg-night-800/50 text-cream/50",
      )}
    >
      <IconSound on={enabled} className="h-3.5 w-3.5" />
      <span>{enabled ? "Son ON" : "Son OFF"}</span>
    </button>
  );
}

export function TopBar({
  code,
  onExit,
  demo,
}: {
  code?: string | null;
  onExit?: () => void;
  demo?: boolean;
}) {
  return (
    <header className="safe-top safe-x relative z-20 mx-auto flex w-full max-w-5xl items-center justify-between gap-3 pb-2">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="relative grid h-9 w-9 shrink-0 place-items-center rounded-full border border-gold/40 bg-night-800/60 text-gold shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
          <IconHeart className="h-4 w-4" />
          <span className="absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full bg-rose shadow-[0_0_6px_rgba(237,163,173,0.9)]" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-[1.02rem] leading-none tracking-wide text-cream sm:text-[1.06rem]">
            <span className="sm:hidden">Morceaux</span>
            <span className="hidden sm:inline">Morceaux à deux</span>
          </p>
          <p className="mt-1 truncate text-[0.54rem] font-medium uppercase tracking-[0.22em] text-gold/70 sm:text-[0.58rem] sm:tracking-[0.3em]">
            {code ? `Salon ${code}` : "Noël à deux"}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {demo ? (
          <span
            title="Sans clés Supabase, l'autre joueur est simulé dans ce navigateur."
            className="hidden rounded-full border border-fir/30 bg-fir/10 px-2.5 py-1.5 text-[0.58rem] font-medium uppercase tracking-[0.2em] text-fir sm:inline"
          >
            Démo
          </span>
        ) : null}
        {onExit ? (
          <button
            type="button"
            onClick={onExit}
            className="shrink-0 rounded-full border border-gold/20 px-2.5 py-2 text-[0.56rem] font-medium uppercase tracking-[0.12em] text-cream/70 transition hover:border-gold/50 hover:text-cream active:scale-95 sm:px-3 sm:text-[0.63rem] sm:tracking-[0.18em]"
          >
            Quitter
          </button>
        ) : null}
        <SoundToggle />
      </div>
    </header>
  );
}

export function Shell({
  children,
  wide,
  code,
  onExit,
  demo,
}: {
  children: ReactNode;
  wide?: boolean;
  code?: string | null;
  onExit?: () => void;
  demo?: boolean;
}) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-x-clip">
      <NightBackdrop />
      <SnowLayer />
      <TopBar code={code} onExit={onExit} demo={demo} />
      <main
        className={cn(
          "safe-x relative z-10 mx-auto flex w-full flex-1 flex-col pt-1 pb-[max(1.5rem,env(safe-area-inset-bottom))]",
          wide ? "max-w-5xl" : "max-w-2xl",
        )}
      >
        {children}
      </main>
    </div>
  );
}

export function ProgressBar({
  value,
  tone = "gold",
  className,
}: {
  value: number;
  tone?: "gold" | "rose" | "fir";
  className?: string;
}) {
  const fill =
    tone === "rose"
      ? "from-rose/80 via-rose to-rose/70"
      : tone === "fir"
        ? "from-fir/70 via-fir to-fir/70"
        : "from-gold/70 via-gold-light to-gold/70";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-night-950/60", className)}>
      <div
        className={cn("h-full rounded-full bg-gradient-to-r transition-[width] duration-500 ease-out", fill)}
        style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
      />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <div className={cn("h-px w-full bg-gradient-to-r from-transparent via-gold/20 to-transparent", className)} />;
}
