import { useEffect, useRef } from "react";

/**
 * Neige tombante animée (canvas).
 * Deux couches : une couche arrière derrière le contenu et une couche
 * avant clairsemée au-dessus pour un effet de profondeur.
 * Quelques flocons en forme de cœur, clin d'œil à William & Nolwenn.
 */

type Flake = {
  x: number;
  y: number;
  radius: number;
  speed: number;
  swayAmplitude: number;
  swaySpeed: number;
  phase: number;
  opacity: number;
  heart: boolean;
  sprite: number;
};

const SPRITE_RADII = [1.4, 2.4, 3.8, 5.6];

function makeFlakeSprite(radius: number): HTMLCanvasElement {
  const size = Math.ceil(radius * 4);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const gradient = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.45, "rgba(255,255,255,0.85)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  ctx.fill();
  return canvas;
}

function makeHeartSprite(): HTMLCanvasElement {
  const size = 26;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;
  const cx = size / 2;
  const cy = size / 2 + 1;
  const s = 5.2;
  ctx.fillStyle = "rgba(233,150,160,0.9)";
  ctx.shadowColor = "rgba(233,150,160,0.8)";
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * 0.9);
  ctx.bezierCurveTo(cx - s * 1.9, cy - s * 0.4, cx - s * 0.9, cy - s * 1.5, cx, cy - s * 0.55);
  ctx.bezierCurveTo(cx + s * 0.9, cy - s * 1.5, cx + s * 1.9, cy - s * 0.4, cx, cy + s * 0.9);
  ctx.closePath();
  ctx.fill();
  return canvas;
}

function createFlakes(count: number, width: number, height: number, front: boolean): Flake[] {
  const flakes: Flake[] = [];
  for (let i = 0; i < count; i += 1) {
    const depth = Math.random(); // 0 = loin, 1 = proche
    flakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: front ? 1.6 + depth * 3.4 : 0.8 + depth * 4.4,
      speed: front ? 26 + depth * 46 : 14 + depth * 52,
      swayAmplitude: 14 + depth * 34,
      swaySpeed: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      opacity: front ? 0.28 + depth * 0.4 : 0.35 + depth * 0.6,
      heart: !front && Math.random() < 0.045,
      sprite: Math.floor(Math.random() * SPRITE_RADII.length),
    });
  }
  return flakes;
}

function useSnowLayer(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  front: boolean,
) {
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const sprites = SPRITE_RADII.map(makeFlakeSprite);
    const heartSprite = makeHeartSprite();

    let width = 0;
    let height = 0;
    let flakes: Flake[] = [];
    let raf = 0;
    let last = performance.now();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = front
        ? Math.min(46, Math.floor((width * height) / 26000))
        : Math.min(230, Math.floor((width * height) / 8200));
      flakes = createFlakes(count, width, height, front);
      if (reduced) draw(0);
    };

    const draw = (time: number) => {
      ctx.clearRect(0, 0, width, height);
      const wind = Math.sin(time * 0.00011) * 22 + Math.sin(time * 0.000037) * 14;
      for (const flake of flakes) {
        const sway = Math.sin(time * 0.001 * flake.swaySpeed + flake.phase) * flake.swayAmplitude;
        const x = flake.x + sway + wind * (flake.radius / 5);
        const y = flake.y;
        ctx.globalAlpha = flake.opacity;
        if (flake.heart) {
          ctx.drawImage(heartSprite, x - 13, y - 13);
        } else {
          const sprite = sprites[flake.sprite];
          const size = sprite.width * (flake.radius / SPRITE_RADII[flake.sprite]);
          ctx.drawImage(sprite, x - size / 2, y - size / 2, size, size);
        }
      }
      ctx.globalAlpha = 1;
    };

    const tick = (time: number) => {
      const dt = Math.min((time - last) / 1000, 0.05);
      last = time;
      for (const flake of flakes) {
        flake.y += flake.speed * dt;
        if (flake.y > height + 12) {
          flake.y = -12;
          flake.x = Math.random() * width;
        }
      }
      draw(time);
      raf = window.requestAnimationFrame(tick);
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reduced) {
      raf = window.requestAnimationFrame(tick);
    }

    return () => {
      window.removeEventListener("resize", resize);
      window.cancelAnimationFrame(raf);
    };
  }, [canvasRef, front]);
}

export default function Snowfall() {
  const backRef = useRef<HTMLCanvasElement>(null);
  const frontRef = useRef<HTMLCanvasElement>(null);
  useSnowLayer(backRef, false);
  useSnowLayer(frontRef, true);

  return (
    <>
      <canvas
        ref={backRef}
        aria-hidden="true"
        className="snowfall snowfall-back"
      />
      <canvas
        ref={frontRef}
        aria-hidden="true"
        className="snowfall snowfall-front"
      />
    </>
  );
}
