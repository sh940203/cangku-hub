// Pure helpers for product photos: key format and upload checks. No storage access.

/** Shopee rejects images over 2 MB; the phone compresses well below this. */
export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_PHOTOS_PER_DRAFT = 9; // Shopee: cover + 8

export type PhotoType = "image/jpeg" | "image/png";

/** Detects JPEG / PNG from the file's first bytes; never trusts the declared content type. */
export function sniffImage(bytes: Uint8Array): PhotoType | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (bytes.length >= 8 && png.every((b, i) => bytes[i] === b)) return "image/png";
  return null;
}

const KEY = /^p\/[a-z0-9]{32}\.(jpg|png)$/;

/**
 * Object key with 128 random bits, so a public photo URL cannot be guessed. The key carries nothing about
 * the product or the user.
 */
export function newPhotoKey(type: PhotoType, random: () => Uint8Array = () => crypto.getRandomValues(new Uint8Array(16))) {
  const hex = [...random()].map((b) => b.toString(16).padStart(2, "0")).join("");
  return `p/${hex}.${type === "image/png" ? "png" : "jpg"}`;
}

export const isPhotoKey = (key: string) => KEY.test(key);
export const photoTypeOfKey = (key: string): PhotoType => (key.endsWith(".png") ? "image/png" : "image/jpeg");

export type UploadCheck = { ok: true; type: PhotoType } | { ok: false; error: string };

export function checkUpload(bytes: Uint8Array): UploadCheck {
  if (bytes.length === 0) return { ok: false, error: "照片是空的，請重新選擇。" };
  if (bytes.length > MAX_PHOTO_BYTES) return { ok: false, error: "照片超過 2 MB，請重新選擇。" };
  const type = sniffImage(bytes);
  if (!type) return { ok: false, error: "只接受 JPG 或 PNG 照片。" };
  return { ok: true, type };
}
