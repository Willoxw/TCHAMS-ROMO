"use client";

import {
  type ChangeEvent,
  type CSSProperties,
  type FormEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { PlayerIndex, PuzzleSize, RoomState } from "../lib/puzzle";
import { apiFetch } from "../lib/mock-api";
import Snowfall from "./Snowfall";

type Screen = "home" | "room";
type RoomResponse = { code: string; state: RoomState; updatedAt?: string };
type ActionPayload = Record<string, string | number>;

const sizes: PuzzleSize[] = [6, 7, 8];
const notes = [659.25, 783.99, 987.77, 783.99, 880, 1046.5, 783.99];

function Snowflake({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 2v20M3.34 7l17.32 10M3.34 17 20.66 7M8 4.3 12 7l4-2.7M8 19.7l4-2.7 4 2.7M4.4 10.1 8.8 11l-1.2-4.2M19.6 13.9l-4.4-.9 1.2 4.2M4.4 13.9l4.4-.9-1.2 4.2m12-3.3-4.4.9 1.2 4.2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function HeartIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M20.8 8.7c0 5.2-8.8 10.1-8.8 10.1S3.2 13.9 3.2 8.7A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.8 2.3Z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function ArrowIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function UploadIcon() {
  return (
    <svg width="25" height="25" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function RoomMark() {
  return (
    <span className="brand-mark" aria-hidden="true">
      <Snowflake size={21} />
      <span className="brand-heart"><HeartIcon size={10} /></span>
    </span>
  );
}

function preparePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) {
      reject(new Error("Choisis un fichier image pour continuer."));
      return;
    }

    const source = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const side = 800;
      const canvas = document.createElement("canvas");
      canvas.width = side;
      canvas.height = side;
      const context = canvas.getContext("2d");
      if (!context) {
        URL.revokeObjectURL(source);
        reject(new Error("Cette photo n’a pas pu être préparée."));
        return;
      }
      const cropSide = Math.min(image.naturalWidth, image.naturalHeight);
      const cropX = (image.naturalWidth - cropSide) / 2;
      const cropY = (image.naturalHeight - cropSide) / 2;
      context.drawImage(image, cropX, cropY, cropSide, cropSide, 0, 0, side, side);
      URL.revokeObjectURL(source);
      resolve(canvas.toDataURL("image/jpeg", 0.78));
    };
    image.onerror = () => {
      URL.revokeObjectURL(source);
      reject(new Error("Cette photo n’a pas pu être ouverte."));
    };
    image.src = source;
  });
}

export default function PuzzleGame() {
  const [screen, setScreen] = useState<Screen>("home");
  const [roomCode, setRoomCode] = useState("");
  const [room, setRoom] = useState<RoomState | null>(null);
  const [playerIndex, setPlayerIndex] = useState<PlayerIndex | null>(null);
  const [images, setImages] = useState<[string | null, string | null]>([null, null]);
  const [hostName, setHostName] = useState("William");
  const [guestName, setGuestName] = useState("Nolwenn");
  const [inviteName, setInviteName] = useState("Nolwenn");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [pendingAction, setPendingAction] = useState(false);
  const [roomLoading, setRoomLoading] = useState(false);
  const [selectedTile, setSelectedTile] = useState<number | null>(null);
  const [draggedTile, setDraggedTile] = useState<number | null>(null);
  const [soundOn, setSoundOn] = useState(false);
  const audioRef = useRef<AudioContext | null>(null);
  const photoVersionRef = useRef(-1);
  const joinNameRef = useRef<HTMLInputElement>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2800);
  }, []);

  const playBell = useCallback((frequency = 783.99) => {
    if (typeof window === "undefined" || !window.AudioContext) return;
    try {
      const context = audioRef.current ?? new window.AudioContext();
      audioRef.current = context;
      if (context.state === "suspended") void context.resume();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const now = context.currentTime;
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(frequency, now);
      oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.72, now + 0.7);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.055, now + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.8);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(now);
      oscillator.stop(now + 0.82);
    } catch {
      // Audio is an optional, browser-native enhancement.
    }
  }, []);

  useEffect(() => {
    if (!soundOn) return;
    let noteIndex = 0;
    const interval = window.setInterval(() => {
      playBell(notes[noteIndex % notes.length]);
      noteIndex += 1;
    }, 3200);
    return () => window.clearInterval(interval);
  }, [playBell, soundOn]);

  const setRoomAddress = useCallback((code: string) => {
    window.history.pushState({}, "", `/?room=${encodeURIComponent(code)}`);
  }, []);

  const openRoom = useCallback((code: string, index: PlayerIndex, initialState?: RoomState) => {
    const normalized = code.toUpperCase();
    localStorage.setItem(`noel-puzzle-player-${normalized}`, String(index));
    setRoomCode(normalized);
    setPlayerIndex(index);
    setRoom(initialState ?? null);
    setImages([null, null]);
    photoVersionRef.current = -1;
    setSelectedTile(null);
    setError("");
    setScreen("room");
    setRoomAddress(normalized);
  }, [setRoomAddress]);

  useEffect(() => {
    const readAddress = () => {
      const code = new URLSearchParams(window.location.search).get("room");
      if (code) {
        const normalized = code.trim().toUpperCase();
        setRoomCode(normalized);
        setScreen("room");
        const savedPlayer = localStorage.getItem(`noel-puzzle-player-${normalized}`);
        setPlayerIndex(savedPlayer === "0" || savedPlayer === "1" ? Number(savedPlayer) as PlayerIndex : null);
        setRoom(null);
        setImages([null, null]);
        photoVersionRef.current = -1;
        setRoomLoading(true);
      } else {
        setScreen("home");
        setRoomCode("");
        setRoom(null);
        setPlayerIndex(null);
      }
    };

    readAddress();
    window.addEventListener("popstate", readAddress);
    return () => window.removeEventListener("popstate", readAddress);
  }, []);

  useEffect(() => {
    if (screen !== "room" || !roomCode) return;
    let alive = true;
    let fetching = false;

    const refresh = async () => {
      if (fetching) return;
      fetching = true;
      try {
        const response = await apiFetch(`/api/rooms/${encodeURIComponent(roomCode)}`, { cache: "no-store" });
        const data = (await response.json()) as RoomResponse & { error?: string };
        if (!response.ok) {
          if (alive) {
            setError(data.error ?? "Ce salon n’est pas disponible.");
            setRoomLoading(false);
          }
          return;
        }
        if (!alive) return;
        setRoom(data.state);
        setRoomLoading(false);
        setError((current) => current.includes("n’existe pas") ? "" : current);

        if (photoVersionRef.current !== data.state.photoVersion) {
          const photoResponse = await apiFetch(`/api/rooms/${encodeURIComponent(roomCode)}/photos`, { cache: "no-store" });
          const photoData = (await photoResponse.json()) as { images?: [string | null, string | null]; photoVersion?: number };
          if (alive && photoResponse.ok && photoData.images) {
            setImages(photoData.images);
            photoVersionRef.current = photoData.photoVersion ?? data.state.photoVersion;
          }
        }
      } catch {
        if (alive) setRoomLoading(false);
      } finally {
        fetching = false;
      }
    };

    void refresh();
    const interval = window.setInterval(() => void refresh(), 1900);
    return () => {
      alive = false;
      window.clearInterval(interval);
    };
  }, [roomCode, screen]);

  useEffect(() => {
    setSelectedTile(null);
  }, [room?.activeImage]);

  const performAction = useCallback(async (payload: ActionPayload) => {
    if (!roomCode) return null;
    setPendingAction(true);
    setError("");
    try {
      const response = await apiFetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await response.json()) as { state?: RoomState; error?: string };
      if (!response.ok || !data.state) throw new Error(data.error ?? "L’action n’a pas pu être enregistrée.");
      setRoom(data.state);
      if (payload.action === "upload" && typeof payload.playerIndex === "number" && typeof payload.image === "string") {
        setImages((current) => {
          const next: [string | null, string | null] = [...current];
          next[payload.playerIndex as number] = payload.image as string;
          return next;
        });
        photoVersionRef.current = data.state.photoVersion;
      }
      if (payload.action === "move" && soundOn) {
        const imageIndex = Number(payload.imageIndex) as PlayerIndex;
        if (data.state.boards[imageIndex]?.solved) {
          playBell(1046.5);
          window.setTimeout(() => playBell(1318.5), 170);
        } else {
          playBell(659.25);
        }
      }
      return data.state;
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : "Une erreur est survenue.");
      return null;
    } finally {
      setPendingAction(false);
    }
  }, [playBell, roomCode, soundOn]);

  const createRoom = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsLoading(true);
    setError("");
    try {
      const response = await apiFetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: hostName.trim() || "William" }),
      });
      const data = (await response.json()) as RoomResponse & { error?: string };
      if (!response.ok) throw new Error(data.error ?? "Le salon n’a pas pu être créé.");
      openRoom(data.code, 0, data.state);
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Le salon n’a pas pu être créé.");
    } finally {
      setIsLoading(false);
    }
  };

  const joinRoomWithCode = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = joinCode.trim().toUpperCase();
    if (!normalized) {
      setError("Entre le code reçu pour rejoindre le salon.");
      return;
    }
    setIsLoading(true);
    setError("");
    try {
      const response = await apiFetch(`/api/rooms/${encodeURIComponent(normalized)}`, { cache: "no-store" });
      const roomData = (await response.json()) as RoomResponse & { error?: string };
      if (!response.ok) throw new Error(roomData.error ?? "Ce code ne correspond à aucun salon.");
      const savedPlayer = localStorage.getItem(`noel-puzzle-player-${normalized}`);
      if (savedPlayer === "0" || savedPlayer === "1") {
        openRoom(normalized, Number(savedPlayer) as PlayerIndex, roomData.state);
      } else {
        const joinResponse = await apiFetch(`/api/rooms/${encodeURIComponent(normalized)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "join", name: guestName.trim() || "Nolwenn" }),
        });
        const joined = (await joinResponse.json()) as { state?: RoomState; error?: string };
        if (!joinResponse.ok || !joined.state) throw new Error(joined.error ?? "Impossible de rejoindre ce salon.");
        openRoom(normalized, 1, joined.state);
      }
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Impossible de rejoindre ce salon.");
    } finally {
      setIsLoading(false);
    }
  };

  const joinFromInvitation = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!roomCode) return;
    setIsLoading(true);
    setError("");
    try {
      const response = await apiFetch(`/api/rooms/${encodeURIComponent(roomCode)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "join", name: inviteName.trim() || "Nolwenn" }),
      });
      const data = (await response.json()) as { state?: RoomState; error?: string };
      if (!response.ok || !data.state) throw new Error(data.error ?? "Impossible de rejoindre ce salon.");
      localStorage.setItem(`noel-puzzle-player-${roomCode}`, "1");
      setPlayerIndex(1);
      setRoom(data.state);
      setInviteName(data.state.players[1].name);
    } catch (joinError) {
      setError(joinError instanceof Error ? joinError.message : "Impossible de rejoindre ce salon.");
    } finally {
      setIsLoading(false);
    }
  };

  const handlePhoto = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || playerIndex === null) return;
    setIsUploading(true);
    setError("");
    try {
      const photo = await preparePhoto(file);
      await performAction({ action: "upload", playerIndex, image: photo });
    } catch (photoError) {
      setError(photoError instanceof Error ? photoError.message : "La photo n’a pas pu être envoyée.");
    } finally {
      setIsUploading(false);
    }
  };

  const shareInvite = async () => {
    if (!roomCode) return;
    const url = `${window.location.origin}/?room=${encodeURIComponent(roomCode)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "Notre puzzle de Noël", text: "Un petit puzzle à faire à deux 🎄", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      showToast("Lien d’invitation copié, à toi de jouer 💌");
    } catch {
      try {
        await navigator.clipboard.writeText(url);
        showToast("Lien copié dans le presse-papiers 💌");
      } catch {
        setError(`Copie ce lien pour inviter ton partenaire : ${url}`);
      }
    }
  };

  const goHome = () => {
    window.history.pushState({}, "", "/");
    setScreen("home");
    setRoomCode("");
    setRoom(null);
    setPlayerIndex(null);
    setImages([null, null]);
    setError("");
    setSelectedTile(null);
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    if (next) playBell(783.99);
  };

  const movePieces = async (from: number, to: number) => {
    if (!room || playerIndex === null || pendingAction || from === to) return;
    setSelectedTile(null);
    await performAction({ action: "move", playerIndex, imageIndex: room.activeImage, from, to });
  };

  const handleTileClick = (position: number) => {
    if (pendingAction) return;
    if (selectedTile === null) {
      setSelectedTile(position);
    } else if (selectedTile === position) {
      setSelectedTile(null);
    } else {
      void movePieces(selectedTile, position);
    }
  };

  const handleTileKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, position: number) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleTileClick(position);
    }
  };

  const handleDragStart = (event: React.DragEvent<HTMLButtonElement>, position: number) => {
    setDraggedTile(position);
    event.dataTransfer.effectAllowed = "move";
    event.dataTransfer.setData("text/plain", String(position));
  };

  const handleDrop = (event: React.DragEvent<HTMLButtonElement>, position: number) => {
    event.preventDefault();
    const from = Number(event.dataTransfer.getData("text/plain")) || draggedTile;
    if (from !== null) void movePieces(from, position);
    setDraggedTile(null);
  };

  const roomState = room;
  const activeBoard = roomState?.boards[roomState.activeImage];
  const correctPieces = activeBoard?.tiles.reduce((total, tile, index) => total + (tile === index ? 1 : 0), 0) ?? 0;
  const totalPieces = roomState ? roomState.size * roomState.size : 0;
  const progress = totalPieces > 0 ? Math.round((correctPieces / totalPieces) * 100) : 0;
  const activePhoto = roomState ? images[roomState.activeImage] : null;

  if (screen === "room") {
    return (
      <main className="app-frame room-frame">
        <Snowfall />
        <div className="ambient ambient-left" aria-hidden="true" />
        <div className="ambient ambient-right" aria-hidden="true" />
        <header className="topbar room-topbar">
          <button className="wordmark" type="button" onClick={goHome} aria-label="Retour à l’accueil">
            <RoomMark />
            <span className="wordmark-text">Morceaux <i>à deux</i></span>
          </button>
          <div className="room-top-actions">
            <button className={`sound-button ${soundOn ? "sound-active" : ""}`} type="button" onClick={toggleSound} aria-pressed={soundOn}>
              <span className="sound-glyph">♫</span><span>{soundOn ? "Carillon activé" : "Activer le carillon"}</span>
            </button>
            <button className="top-back" type="button" onClick={goHome}>Accueil <span>↗</span></button>
          </div>
        </header>

        {roomLoading && !roomState ? (
          <section className="loading-room">
            <div className="loading-snow"><Snowflake size={28} /></div>
            <p>On prépare votre petit salon…</p>
          </section>
        ) : !roomState ? (
          <section className="not-found-card">
            <span className="not-found-icon"><Snowflake size={25} /></span>
            <p className="eyebrow">OUH LÀ, UN FLOCON S’EST PERDU</p>
            <h1>Ce salon est introuvable.</h1>
            <p>Vérifie le lien ou demande un nouveau code à ton partenaire.</p>
            {error && <p className="inline-error">{error}</p>}
            <button className="button button-primary" type="button" onClick={goHome}>Retour à l’accueil <ArrowIcon /></button>
          </section>
        ) : (
          <div className="room-content">
            <section className="room-heading">
              <div className="room-heading-copy">
                <p className="eyebrow"><span className="live-dot" /> VOTRE PETIT SALON DE NOËL</p>
                <h1>Les souvenirs <em>se recollent</em></h1>
                <p className="room-lead">Un puzzle, deux photos et beaucoup de douceur. Le plateau se met à jour chez vous deux.</p>
              </div>
              <div className="invite-card">
                <div className="invite-card-top"><span>VOTRE CODE D’INVITATION</span><span className="invite-lock">✳</span></div>
                <div className="invite-code-row"><strong>{roomCode}</strong><button type="button" onClick={shareInvite} aria-label="Partager le lien d’invitation">Partager <ArrowIcon size={15} /></button></div>
                <p>À envoyer à ton partenaire pour jouer ensemble.</p>
              </div>
            </section>

            <section className="couple-bar" aria-label="Joueurs du salon">
              <div className="couple-avatars">
                {roomState.players.map((player, index) => (
                  <div className="couple-person" key={`${player.name}-${index}`}>
                    <span className={`avatar avatar-${index} ${player.joined ? "avatar-online" : "avatar-waiting"}`}>
                      {player.name.slice(0, 1).toUpperCase() || (index === 0 ? "W" : "N")}
                      <i />
                    </span>
                    <span className="couple-name">{player.name || (index === 0 ? "William" : "Nolwenn")}</span>
                    <span className="couple-status">{player.joined ? "dans le salon" : "à inviter"}</span>
                  </div>
                ))}
              </div>
              <div className="couple-message"><HeartIcon size={18} /><span>À deux, c’est encore plus joli.</span></div>
            </section>

            {error && <div className="notice-error" role="alert"><span>✳</span>{error}<button type="button" onClick={() => setError("")} aria-label="Fermer le message">×</button></div>}

            {playerIndex === null ? (
              <section className="join-invite-card">
                <div className="join-invite-art"><span>♥</span><span>✳</span><span>✧</span></div>
                <div className="join-invite-copy">
                  <p className="eyebrow">TU AS REÇU UNE INVITATION</p>
                  <h2>Il manque juste <em>toi.</em></h2>
                  <p>Rejoins le salon pour envoyer ta photo et commencer le puzzle ensemble.</p>
                </div>
                <form className="join-invite-form" onSubmit={joinFromInvitation}>
                  <label htmlFor="invite-name">Ton prénom</label>
                  <input id="invite-name" ref={joinNameRef} value={inviteName} maxLength={24} onChange={(event) => setInviteName(event.target.value)} placeholder="Nolwenn" />
                  <button className="button button-primary" type="submit" disabled={isLoading}>{isLoading ? "On t’accueille…" : "Rejoindre le salon"}<ArrowIcon /></button>
                </form>
              </section>
            ) : !roomState.started ? (
              <>
                <section className="lobby-intro">
                  <div className="lobby-step"><span>01</span><i /> <span>02</span><i /> <span>03</span></div>
                  <div><p className="eyebrow">LE PETIT RITUEL</p><h2>Chacun apporte <em>son image.</em></h2></div>
                  <p>Choisissez une photo qui vous fait sourire. On la transforme en un vrai défi à résoudre ensemble.</p>
                </section>

                <section className="photo-upload-grid">
                  {roomState.players.map((player, index) => {
                    const isThisPlayer = playerIndex === index;
                    const isReady = player.photoReady && Boolean(images[index]);
                    return (
                      <article className={`photo-upload-card ${isThisPlayer ? "photo-card-yours" : ""} ${isReady ? "photo-card-ready" : ""}`} key={`photo-${index}`}>
                        <div className="photo-card-head"><span className="photo-step">0{index + 1}</span><span className={`photo-state ${isReady ? "ready-state" : ""}`}>{isReady ? "PHOTO REÇUE" : player.joined ? "À AJOUTER" : "EN ATTENTE"}</span></div>
                        <div className={`photo-preview ${images[index] ? "has-photo" : ""}`} style={images[index] ? { backgroundImage: `url("${images[index]}")` } : undefined}>
                          {!images[index] && <div className="photo-placeholder"><span className="placeholder-flower"><Snowflake size={29} /></span><span>une image<br />à partager</span></div>}
                          {images[index] && <span className="photo-preview-caption">PHOTO DE {player.name.toUpperCase()}</span>}
                        </div>
                        <div className="photo-card-bottom">
                          <div><span className="photo-owner-label">L’IMAGE DE</span><h3>{player.name}</h3></div>
                          {isThisPlayer ? (
                            <label className={`button upload-button ${isReady ? "upload-ready" : ""} ${isUploading ? "button-busy" : ""}`} htmlFor={`upload-photo-${index}`}>
                              <input id={`upload-photo-${index}`} type="file" accept="image/*" onChange={handlePhoto} disabled={isUploading} />
                              {isUploading ? <span className="mini-spinner" /> : isReady ? <span className="check-mark">✓</span> : <UploadIcon />}
                              <span>{isUploading ? "Envoi…" : isReady ? "Changer" : "Ajouter ma photo"}</span>
                            </label>
                          ) : (
                            <span className={`partner-wait ${isReady ? "partner-ready" : ""}`}>
                              {isReady ? <><span>✓</span> Reçue</> : player.joined ? "À son tour" : "À inviter"}
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </section>

                <section className="difficulty-card">
                  <div className="difficulty-copy"><span className="difficulty-star">✳</span><div><p className="eyebrow">À VOUS DE CHOISIR</p><h3>Votre niveau de défi</h3><p>Pas de petit 5×5 ici… chaque photo a sa propre grille.</p></div></div>
                  <div className="difficulty-options" role="group" aria-label="Niveau de difficulté">
                    {sizes.map((size) => (
                      <button key={size} type="button" className={`difficulty-option ${roomState.size === size ? "difficulty-selected" : ""}`} disabled={roomState.started || playerIndex !== 0 || pendingAction} onClick={() => void performAction({ action: "difficulty", playerIndex: 0, size })}>
                        <strong>{size}×{size}</strong><span>{size === 6 ? "36 pièces" : size === 7 ? "49 pièces" : "64 pièces"}</span>
                      </button>
                    ))}
                  </div>
                  <p className="difficulty-note">{playerIndex === 0 ? "Tu peux changer la grille tant que les photos ne sont pas toutes prêtes." : "William règle la difficulté avant le départ."}</p>
                </section>

                <div className="waiting-note"><div className="waiting-ornament">✧</div><p>{roomState.players.every((player) => player.joined && player.photoReady) ? "On mélange les pièces…" : "Le puzzle s’ouvrira tout seul quand vos deux photos seront là."}</p><span>Deux photos · Deux petits défis · Un joli moment ensemble</span></div>
              </>
            ) : (
              <>
                <section className="game-intro">
                  <div><p className="eyebrow"><span className="live-dot" /> VOUS JOUEZ ENSEMBLE</p><h2>Un morceau <em>après l’autre.</em></h2><p>Choisissez une pièce, puis sa place : les échanges sont partagés en direct entre vos deux écrans.</p></div>
                  <div className="game-size-stamp"><strong>{roomState.size}×{roomState.size}</strong><span>{totalPieces} PIÈCES</span></div>
                </section>

                <section className="puzzle-stage">
                  <aside className="puzzle-sidebar">
                    <div className="puzzle-sidebar-heading"><p className="eyebrow">VOS DEUX SOUVENIRS</p><span className="photo-count">02</span></div>
                    <div className="photo-switcher">
                      {roomState.players.map((player, index) => (
                        <button className={`photo-switch ${roomState.activeImage === index ? "photo-switch-active" : ""}`} type="button" key={`switch-${index}`} onClick={() => { setSelectedTile(null); if (roomState.activeImage !== index) void performAction({ action: "select-image", playerIndex, imageIndex: index }); }}>
                          <span className="switch-thumb" style={images[index] ? { backgroundImage: `url("${images[index]}")` } : undefined}>{!images[index] && <Snowflake size={16} />}</span>
                          <span className="switch-copy"><strong>{player.name}</strong><small>{roomState.boards[index].solved ? "Puzzle terminé ✨" : `${roomState.boards[index].moves} échange${roomState.boards[index].moves === 1 ? "" : "s"}`}</small></span>
                          <span className="switch-arrow">{roomState.activeImage === index ? "↗" : "›"}</span>
                        </button>
                      ))}
                    </div>
                    <div className="progress-card">
                      <div className="progress-heading"><span>NOTRE AVANCÉE</span><strong>{progress}%</strong></div>
                      <div className="progress-track"><span style={{ width: `${progress}%` }} /></div>
                      <p>{correctPieces} bonnes pièces sur {totalPieces}</p>
                    </div>
                    <div className="players-score-card">
                      <p className="eyebrow">VOS PETITES CONTRIBUTIONS</p>
                      {roomState.players.map((player, index) => <div className="player-score-row" key={`score-${index}`}><span className={`score-dot score-dot-${index}`} /><span>{player.name}</span><strong>{activeBoard?.playerMoves[index] ?? 0}</strong></div>)}
                    </div>
                    <div className="how-to-card"><span className="how-to-icon">✳</span><div><strong>Un échange à la fois</strong><p>Sur téléphone : touche une pièce, puis celle avec laquelle tu veux l’échanger. Sur ordinateur, tu peux aussi glisser-déposer.</p></div></div>
                  </aside>

                  <div className="puzzle-main">
                    <div className="puzzle-main-top"><div><span className="puzzle-kicker">LE SOUVENIR DE</span><h3>{roomState.players[roomState.activeImage].name}</h3></div><div className="moves-pill"><span>↔</span> {activeBoard?.moves ?? 0} échanges</div></div>
                    <div className={`board-wrap ${activeBoard?.solved ? "board-complete" : ""}`}>
                      {activeBoard?.solved && <div className="solved-banner"><span>✧</span><div><strong>Votre souvenir est recomposé !</strong><small>Un très joli travail d’équipe.</small></div><HeartIcon size={19} /></div>}
                      <div className="board-frame">
                        {activePhoto && activeBoard ? (
                          <div className="puzzle-board" style={{ "--puzzle-size": roomState.size } as CSSProperties} aria-label={`Puzzle ${roomState.size} par ${roomState.size}`}>
                            {activeBoard.tiles.map((piece, position) => {
                              const column = piece % roomState.size;
                              const row = Math.floor(piece / roomState.size);
                              const tileStyle: CSSProperties = {
                                backgroundImage: `url("${activePhoto}")`,
                                backgroundSize: `${roomState.size * 100}% ${roomState.size * 100}%`,
                                backgroundPosition: `${(column / (roomState.size - 1)) * 100}% ${(row / (roomState.size - 1)) * 100}%`,
                              };
                              const isCorrect = piece === position;
                              return (
                                <button
                                  className={`puzzle-tile ${selectedTile === position ? "tile-selected" : ""} ${isCorrect ? "tile-correct" : ""} ${draggedTile === position ? "tile-dragging" : ""}`}
                                  type="button"
                                  key={`${roomState.activeImage}-${position}-${piece}`}
                                  style={tileStyle}
                                  aria-label={`Case ${position + 1} sur ${totalPieces}, pièce ${piece + 1}${isCorrect ? ", bien placée" : ""}`}
                                  aria-pressed={selectedTile === position}
                                  disabled={pendingAction || activeBoard.solved}
                                  draggable={!pendingAction && !activeBoard.solved}
                                  onClick={() => handleTileClick(position)}
                                  onKeyDown={(event) => handleTileKeyDown(event, position)}
                                  onDragStart={(event) => handleDragStart(event, position)}
                                  onDragEnd={() => setDraggedTile(null)}
                                  onDragOver={(event) => event.preventDefault()}
                                  onDrop={(event) => handleDrop(event, position)}
                                />
                              );
                            })}
                          </div>
                        ) : (
                          <div className="board-loading"><span className="loading-snow"><Snowflake size={28} /></span><p>On retrouve les morceaux…</p></div>
                        )}
                      </div>
                      <div className="board-bottom-line"><span><i /> SYNCHRONISÉ ENTRE VOS DEUX ÉCRANS</span><button type="button" onClick={() => { if (window.confirm("Mélanger à nouveau toutes les pièces de cette photo ?")) void performAction({ action: "reset", playerIndex: playerIndex ?? 0, imageIndex: roomState.activeImage }); }}>Mélanger à nouveau <span>↻</span></button></div>
                    </div>
                    <div className="puzzle-romance-note"><span className="note-line" /><HeartIcon size={16} /><span>Chaque pièce vous rapproche un peu.</span><HeartIcon size={16} /><span className="note-line" /></div>
                  </div>
                </section>
                {roomState.boards.every((board) => board.solved) && <section className="double-solved"><span>🎄</span><div><strong>Vos deux souvenirs sont recomposés !</strong><p>Un Noël, deux belles images, une équipe imbattable.</p></div><span>♥</span></section>}
              </>
            )}
            <footer className="room-footer"><span>FAIT AVEC <HeartIcon size={12} /> POUR WILLIAM & NOLWENN</span><span>Un petit jeu, un grand souvenir.</span></footer>
          </div>
        )}
        {toast && <div className="toast-message" role="status"><HeartIcon size={16} />{toast}</div>}
      </main>
    );
  }

  return (
    <main className="app-frame home-frame">
      <Snowfall />
      <div className="ambient ambient-left" aria-hidden="true" />
      <div className="ambient ambient-right" aria-hidden="true" />
      <header className="topbar">
        <a className="wordmark" href="#debut" onClick={(event) => event.preventDefault()}>
          <RoomMark />
          <span className="wordmark-text">Morceaux <i>à deux</i></span>
        </a>
        <nav className="main-nav" aria-label="Navigation principale"><a href="#notre-jeu">Le jeu</a><a href="#comment">Comment ça marche</a><span className="nav-edition"><span /> ÉDITION DE NOËL</span></nav>
        <button className={`sound-button ${soundOn ? "sound-active" : ""}`} type="button" onClick={toggleSound} aria-pressed={soundOn}><span className="sound-glyph">♫</span><span>{soundOn ? "Carillon activé" : "Le carillon"}</span></button>
      </header>

      <section className="hero-section" id="debut">
        <div className="hero-copy">
          <p className="eyebrow hero-eyebrow"><span className="eyebrow-snow"><Snowflake size={15} /></span> POUR WILLIAM & NOLWENN <span className="eyebrow-separator">✳</span> UN NOËL À DEUX</p>
          <h1>À deux,<br /><em>même sous</em><br />la neige<span className="hero-period">.</span></h1>
          <p className="hero-description">Deux photos qui vous ressemblent. Un puzzle un peu corsé. Et ce petit moment rien qu’à vous, où chaque pièce vous rapproche.</p>
          <div className="hero-action-row"><a className="button button-primary hero-cta" href="#notre-jeu">Créer notre salon <ArrowIcon /></a><span className="hero-sparkle"><Snowflake size={17} /> une invitation à partager</span></div>
          <div className="hero-couple-proof"><div className="mini-couple"><span>W</span><HeartIcon size={14} /><span>N</span></div><div><strong>Votre histoire, pièce après pièce.</strong><small>À jouer ensemble, où que vous soyez.</small></div></div>
        </div>
        <div className="hero-art" role="img" aria-label="Un chalet illuminé dans une forêt enneigée à Noël">
          <div className="art-top-label"><span><i /> LE PETIT JEU DE WILLIAM & NOLWENN</span><Snowflake size={17} /></div>
          <div className="art-note"><span className="art-note-icon"><HeartIcon size={18} /></span><span>Un souvenir,<br /><em>en 36 morceaux.</em></span></div>
          <div className="art-bottom"><span>UNE SOIRÉE<br />À REFAIRE</span><span className="art-bottom-mark">W <i>×</i> N</span><span>ÉDITION<br />D’HIVER · 01</span></div>
          <span className="art-star art-star-one">✳</span><span className="art-star art-star-two">✧</span><span className="art-star art-star-three">✦</span>
        </div>
        <div className="hero-side-note"><span className="side-note-line" /> NOËL, À VOTRE FAÇON</div>
      </section>

      {error && <div className="home-error" role="alert"><span>✳</span>{error}<button type="button" onClick={() => setError("")} aria-label="Fermer le message">×</button></div>}

      <div className="feature-ribbon" id="comment">
        <div className="ribbon-item"><span className="ribbon-icon">01</span><div><strong>Chacun sa photo</strong><small>Vos souvenirs font le jeu.</small></div></div>
        <span className="ribbon-sparkle">✳</span>
        <div className="ribbon-item"><span className="ribbon-icon ribbon-icon-rose">02</span><div><strong>Un vrai défi à deux</strong><small>36, 49 ou 64 pièces.</small></div></div>
        <span className="ribbon-sparkle">✳</span>
        <div className="ribbon-item"><span className="ribbon-icon ribbon-icon-green">03</span><div><strong>En direct, partout</strong><small>Sur téléphone ou ordinateur.</small></div></div>
      </div>

      <section className="play-section" id="notre-jeu">
        <div className="play-section-heading"><div><p className="eyebrow"><span className="tiny-heart"><HeartIcon size={14} /></span> VOTRE PETIT RITUEL DE NOËL</p><h2>Prêts à jouer <em>à deux ?</em></h2></div><p className="section-heading-note">Créez un salon, partagez le lien…<br />et gardez les mains au chaud. <span>❄</span></p></div>
        <div className="play-cards">
          <article className="play-card create-card">
            <div className="play-card-top"><span className="card-index">01</span><span className="card-label">LE PREMIER PETIT PAS</span><span className="card-snow"><Snowflake size={18} /></span></div>
            <div className="card-title-row"><div><p className="eyebrow">POUR COMMENCER</p><h3>Ouvrir <em>notre salon.</em></h3></div><span className="card-corner-icon"><span>✧</span></span></div>
            <p className="card-description">Tu crées le salon, puis tu envoies l’invitation à ton partenaire. Chacun ajoute ensuite sa photo.</p>
            <form onSubmit={createRoom} className="create-form">
              <label htmlFor="host-name">Ton prénom</label>
              <div className="input-with-icon"><span className="input-initial">{hostName.slice(0, 1).toUpperCase() || "W"}</span><input id="host-name" value={hostName} maxLength={24} onChange={(event) => setHostName(event.target.value)} placeholder="William" /></div>
              <button className="button button-primary button-full" type="submit" disabled={isLoading}>{isLoading ? <><span className="mini-spinner" /> On prépare le salon…</> : <>Créer mon salon privé <ArrowIcon /></>}</button>
            </form>
            <div className="card-footnote"><span>✳</span> Un lien privé à partager avec Nolwenn.</div>
          </article>

          <article className="play-card join-card">
            <div className="play-card-top"><span className="card-index card-index-rose">02</span><span className="card-label">DÉJÀ INVITÉ·E ?</span><span className="card-snow card-snow-rose"><HeartIcon size={17} /></span></div>
            <div className="card-title-row"><div><p className="eyebrow">ON T’ATTENDAIT</p><h3>Retrouver <em>son salon.</em></h3></div><span className="card-corner-icon card-corner-rose"><span>♥</span></span></div>
            <p className="card-description">Entre le code reçu et rejoins ton partenaire. Une fois dans le salon, ajoute ta propre photo.</p>
            <form onSubmit={joinRoomWithCode} className="join-form">
              <label htmlFor="guest-name">Ton prénom</label>
              <div className="input-with-icon"><span className="input-initial input-initial-rose">{guestName.slice(0, 1).toUpperCase() || "N"}</span><input id="guest-name" value={guestName} maxLength={24} onChange={(event) => setGuestName(event.target.value)} placeholder="Nolwenn" /></div>
              <label htmlFor="room-code">Code du salon</label>
              <input className="code-input" id="room-code" value={joinCode} maxLength={8} onChange={(event) => setJoinCode(event.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} placeholder="EX. 8F2A1C" autoCapitalize="characters" />
              <button className="button button-outline button-full" type="submit" disabled={isLoading}>{isLoading ? <><span className="mini-spinner" /> On te retrouve…</> : <>Rejoindre le salon <ArrowIcon /></>}</button>
            </form>
            <div className="card-footnote card-footnote-rose"><span>♥</span> Votre partie se synchronise en direct.</div>
          </article>
        </div>
      </section>

      <footer className="home-footer"><span className="footer-brand"><RoomMark /> Morceaux à deux</span><span>Un peu de neige. Beaucoup de vous. <HeartIcon size={13} /></span><span>POUR WILLIAM & NOLWENN · NOËL AVEC AMOUR</span></footer>
      {toast && <div className="toast-message" role="status"><HeartIcon size={16} />{toast}</div>}
    </main>
  );
}
