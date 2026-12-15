// Validation shared by the editor (before upload) and the upload route (authoritative).
export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export const imageTypes = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

export function imageFileError(file: { size: number; type: string }) {
  if (!Object.hasOwn(imageTypes, file.type)) return "Pilih foto JPG, PNG, atau WEBP.";
  if (!Number.isSafeInteger(file.size) || file.size <= 0 || file.size > MAX_IMAGE_BYTES) return "Ukuran foto maksimal 8 MB.";
  return null;
}

/** Trusts file bytes, not the browser-supplied type. Returns the extension or null. */
export function sniffImage(bytes: Uint8Array): "jpg" | "png" | "webp" | null {
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

/** MP3 starts with an ID3 tag or an MPEG audio frame sync. */
export function looksLikeMp3(bytes: Uint8Array) {
  return (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) || (bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0);
}
