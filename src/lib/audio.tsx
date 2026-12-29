import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import jul from "@/assets/audio/nuit-dhiver-1-jul.mp3";
import firstSnow from "@/assets/audio/nuit-dhiver-2-first-snow.mp3";
import winterWaltz from "@/assets/audio/nuit-dhiver-3-winter-waltz.mp3";

/*
 * Musique : trois morceaux libres de droits (Scott Buckley, CC BY 4.0), intégrés
 * au projet et enchaînés en boucle. Un seul bouton « Son ON/OFF », mémorisé.
 * Le démarrage a lieu au premier toucher ou clic (règles des navigateurs mobiles).
 */
export const TRACKS = [
  { src: jul, title: "Jul", artist: "Scott Buckley" },
  { src: firstSnow, title: "First Snow", artist: "Scott Buckley" },
  { src: winterWaltz, title: "Winter Waltz", artist: "Scott Buckley" },
];

const PREF_KEY = "mat2.sound.v1";
const MUSIC_VOLUME = 0.46;

export type ChimeKind = "select" | "swap" | "win" | "shared" | "denied";

function readPref(): boolean {
  try {
    return localStorage.getItem(PREF_KEY) !== "off";
  } catch {
    return true;
  }
}

class AudioEngine {
  enabled = readPref();
  unlocked = false;
  onTrack: ((index: number) => void) | null = null;

  private els: HTMLAudioElement[] = [];
  private index = 0;
  private volumeTimer: number | null = null;
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;

  constructor() {
    if (typeof Audio === "undefined") return;
    this.els = TRACKS.map((track, i) => {
      const el = new Audio(track.src);
      el.preload = i === 0 ? "auto" : "metadata";
      el.volume = 0;
      el.addEventListener("ended", () => this.next());
      return el;
    });
  }

  /** À appeler depuis un geste utilisateur (clic, toucher, touche). */
  unlock = (): void => {
    if (this.unlocked) {
      if (this.enabled) this.ensurePlaying();
      return;
    }
    this.unlocked = true;
    this.ensureAudioContext();
    if (this.enabled) this.ensurePlaying();
  };

  setEnabled = (value: boolean): void => {
    this.enabled = value;
    try {
      localStorage.setItem(PREF_KEY, value ? "on" : "off");
    } catch {
      /* préférence non persistée */
    }
    if (value) {
      if (!this.unlocked) this.unlock();
      this.ensurePlaying();
    } else {
      this.pause();
    }
  };

  private ensureAudioContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (this.ctx) return this.ctx;
    try {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return null;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.9;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
      this.master = null;
    }
    return this.ctx;
  }

  private ensurePlaying(): void {
    if (!this.enabled || !this.unlocked) return;
    const el = this.els[this.index];
    if (!el) return;
    if (el.paused) {
      void el.play().catch(() => {
        /* le navigateur demandera un nouveau geste */
      });
    }
    this.startVolumeLoop();
  }

  private pause(): void {
    for (const el of this.els) el.pause();
    this.stopVolumeLoop();
  }

  private next(): void {
    if (!this.els.length) return;
    const old = this.els[this.index];
    old.pause();
    old.currentTime = 0;
    old.volume = 0;
    this.index = (this.index + 1) % this.els.length;
    const el = this.els[this.index];
    el.currentTime = 0;
    el.volume = 0;
    this.onTrack?.(this.index);
    if (this.enabled && this.unlocked) {
      void el.play().catch(() => undefined);
      this.startVolumeLoop();
    }
  }

  private startVolumeLoop(): void {
    if (this.volumeTimer !== null) return;
    this.volumeTimer = window.setInterval(() => this.tickVolumes(), 90);
  }

  private stopVolumeLoop(): void {
    if (this.volumeTimer !== null) {
      window.clearInterval(this.volumeTimer);
      this.volumeTimer = null;
    }
  }

  private tickVolumes(): void {
    const el = this.els[this.index];
    if (!el) return;
    for (const other of this.els) if (other !== el && !other.paused) other.volume = 0;
    let target = 0;
    if (this.enabled && this.unlocked && !el.paused) {
      const dur = Number.isFinite(el.duration) ? el.duration : 0;
      const fadeIn = Math.min(1, el.currentTime / 2.4);
      const fadeOut = dur > 0 ? Math.min(1, Math.max(0, (dur - el.currentTime) / 3.4)) : 1;
      target = MUSIC_VOLUME * Math.min(fadeIn, fadeOut);
    }
    const nextVolume = el.volume + (target - el.volume) * 0.16;
    el.volume = Math.max(0, Math.min(1, nextVolume));
  }

  private bell(freq: number, when: number, duration: number, peak: number, overtone = 0.3): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    const make = (f: number, g: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, when);
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, g), when + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + duration);
      osc.connect(gain);
      gain.connect(master);
      osc.start(when);
      osc.stop(when + duration + 0.06);
    };
    make(freq, peak);
    make(freq * 2.02, peak * overtone);
  }

  /** Petit tintement cristallin (échanges, sélection, victoire). */
  chime = (kind: ChimeKind): void => {
    if (!this.enabled || !this.unlocked) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;
    try {
      if (ctx.state === "suspended") void ctx.resume();
      const t = ctx.currentTime + 0.02;
      switch (kind) {
        case "select":
          this.bell(1174.7, t, 0.26, 0.028, 0.25);
          break;
        case "swap":
          this.bell(880, t, 0.55, 0.05);
          this.bell(1318.5, t + 0.055, 0.5, 0.035, 0.2);
          break;
        case "denied":
          this.bell(233, t, 0.2, 0.03, 0.1);
          break;
        case "shared":
          this.bell(1046.5, t, 0.7, 0.045);
          this.bell(1318.5, t + 0.1, 0.7, 0.04);
          this.bell(1568, t + 0.2, 0.9, 0.036);
          break;
        case "win":
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
            this.bell(f, t + i * 0.13, 1.7, 0.06 - i * 0.006, 0.35);
          });
          this.bell(261.63, t, 2.6, 0.035, 0.2);
          break;
      }
    } catch {
      /* le tintement est un agrément */
    }
  };
}

const engine = new AudioEngine();

interface AudioApi {
  enabled: boolean;
  toggle: () => void;
  chime: (kind: ChimeKind) => void;
  trackTitle: string;
}

const AudioReactContext = createContext<AudioApi | null>(null);

export function AudioProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState<boolean>(() => readPref());
  const [trackTitle, setTrackTitle] = useState<string>(TRACKS[0].title);

  useEffect(() => {
    engine.onTrack = (i) => setTrackTitle(TRACKS[i]?.title ?? TRACKS[0].title);
    return () => {
      engine.onTrack = null;
    };
  }, []);

  useEffect(() => {
    // La préférence mémorisée est déjà connue du moteur ; on la re-synchronise.
    if (engine.enabled !== enabled) engine.setEnabled(enabled);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const unlock = () => engine.unlock();
    const events: (keyof WindowEventMap)[] = ["pointerdown", "touchstart", "keydown", "click"];
    for (const name of events) window.addEventListener(name, unlock, { passive: true });
    return () => {
      for (const name of events) window.removeEventListener(name, unlock);
    };
  }, []);

  const toggle = useCallback(() => {
    setEnabledState((prev) => {
      const next = !prev;
      engine.setEnabled(next);
      return next;
    });
  }, []);

  const chime = useCallback((kind: ChimeKind) => engine.chime(kind), []);

  const api = useMemo<AudioApi>(() => ({ enabled, toggle, chime, trackTitle }), [enabled, toggle, chime, trackTitle]);

  return <AudioReactContext.Provider value={api}>{children}</AudioReactContext.Provider>;
}

export function useAudio(): AudioApi {
  const ctx = useContext(AudioReactContext);
  if (!ctx) throw new Error("useAudio doit être utilisé dans AudioProvider");
  return ctx;
}
