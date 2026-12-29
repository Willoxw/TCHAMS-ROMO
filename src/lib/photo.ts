/*
 * Préparation des photos : lecture (y compris HEIC d'iPhone), orientation EXIF,
 * recadrage carré centré et compression JPEG.
 */
export type PhotoErrorCode = "empty" | "type" | "heic" | "decode" | "encode";

export class PhotoError extends Error {
  code: PhotoErrorCode;

  constructor(code: PhotoErrorCode, message: string) {
    super(message);
    this.name = "PhotoError";
    this.code = code;
  }
}

export interface PreparedPhoto {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  bytes: number;
}

const HEIC_NAME = /\.(heic|heif)$/i;
const HEIC_TYPE = /image\/hei[cf]/i;

export const PHOTO_MAX_SIZE = 900;

function isHeic(file: File): boolean {
  return HEIC_TYPE.test(file.type) || HEIC_NAME.test(file.name);
}

function loadImageIntoElement(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      if (img.naturalWidth > 0 && img.naturalHeight > 0) resolve(img);
      else reject(new Error("empty-image"));
    };
    img.onerror = () => reject(new Error("image-load-error"));
    img.src = url;
  });
}

function drawSquare(
  source: CanvasImageSource,
  sw: number,
  sh: number,
  size: number,
): HTMLCanvasElement {
  const side = Math.min(sw, sh);
  const sx = Math.floor((sw - side) / 2);
  const sy = Math.floor((sh - side) / 2);
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new PhotoError("decode", "Impossible de préparer la photo sur cet appareil.");
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, sx, sy, side, side, 0, 0, size, size);
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new PhotoError("encode", "La photo n'a pas pu être compressée. Essayez une autre image."));
      },
      "image/jpeg",
      quality,
    );
  });
}

/** Lit un fichier image, le recadre au carré et le compresse en JPEG. */
export async function preparePhoto(file: File, size = PHOTO_MAX_SIZE, quality = 0.82): Promise<PreparedPhoto> {
  if (!file || file.size === 0) {
    throw new PhotoError("empty", "Ce fichier semble vide. Choisissez une autre photo.");
  }
  const looksLikeImage = (file.type && file.type.startsWith("image/")) || HEIC_NAME.test(file.name);
  if (!looksLikeImage) {
    throw new PhotoError("type", "Ce fichier n'est pas une image. Choisissez une photo (JPEG, PNG ou WebP).");
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    let img: HTMLImageElement;
    try {
      img = await loadImageIntoElement(objectUrl);
    } catch (error) {
      if (isHeic(file)) {
        throw new PhotoError(
          "heic",
          "Cette photo est au format HEIC (iPhone) et ce navigateur ne sait pas l'ouvrir. Dans Réglages › Appareil photo › Formats, choisissez « Le plus compatible », ou envoyez la photo en JPEG (par exemple en la partageant par e-mail ou AirDrop).",
        );
      }
      throw new PhotoError(
        "decode",
        "Impossible d'ouvrir cette photo. Essayez une autre image, de préférence en JPEG ou PNG.",
      );
    }

    const canvas = drawSquare(img, img.naturalWidth, img.naturalHeight, size);
    const blob = await canvasToBlob(canvas, quality);
    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    return { blob, dataUrl, width: size, height: size, bytes: blob.size };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/** Recadre au carré une image déjà accessible par URL (photo de démonstration). */
export async function squareDataUrlFromUrl(
  url: string,
  size = PHOTO_MAX_SIZE,
  quality = 0.82,
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  try {
    const img = await loadImageIntoElement(url);
    const canvas = drawSquare(img, img.naturalWidth, img.naturalHeight, size);
    return canvas.toDataURL("image/jpeg", quality);
  } catch {
    return null;
  }
}

/** Redimensionne une image (data URL ou URL) — utilisé pour les vignettes de résultat. */
export async function squareThumbUrl(url: string, size = 640, quality = 0.8): Promise<string> {
  return (await squareDataUrlFromUrl(url, size, quality)) ?? url;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}
