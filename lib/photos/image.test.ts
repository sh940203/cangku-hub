import { describe, expect, it } from "vitest";
import { checkUpload, isPhotoKey, MAX_PHOTO_BYTES, newPhotoKey, photoTypeOfKey, sniffImage } from "./image";

const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0]);
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);

describe("sniffImage", () => {
  it("detects JPEG and PNG by their bytes", () => {
    expect(sniffImage(jpeg)).toBe("image/jpeg");
    expect(sniffImage(png)).toBe("image/png");
  });
  it("rejects anything else", () => {
    expect(sniffImage(new TextEncoder().encode("<svg></svg>"))).toBeNull();
    expect(sniffImage(new Uint8Array([0x47, 0x49, 0x46, 0x38]))).toBeNull(); // GIF
    expect(sniffImage(new Uint8Array())).toBeNull();
  });
});

describe("photo keys", () => {
  it("are 128 random bits with the right extension", () => {
    const k = newPhotoKey("image/jpeg");
    expect(k).toMatch(/^p\/[0-9a-f]{32}\.jpg$/);
    expect(isPhotoKey(k)).toBe(true);
    expect(newPhotoKey("image/png")).toMatch(/\.png$/);
    expect(newPhotoKey("image/jpeg")).not.toBe(k);
  });
  it("reject path tricks", () => {
    expect(isPhotoKey("p/../../etc/passwd")).toBe(false);
    expect(isPhotoKey(`p/${"a".repeat(32)}.jpg/../x`)).toBe(false);
    expect(isPhotoKey(`x/${"a".repeat(32)}.jpg`)).toBe(false);
  });
  it("map back to a content type", () => {
    expect(photoTypeOfKey(`p/${"a".repeat(32)}.png`)).toBe("image/png");
    expect(photoTypeOfKey(`p/${"a".repeat(32)}.jpg`)).toBe("image/jpeg");
  });
});

describe("checkUpload", () => {
  it("accepts a JPEG under 2 MB", () => {
    expect(checkUpload(jpeg)).toEqual({ ok: true, type: "image/jpeg" });
  });
  it("rejects empty, oversized and non-image uploads", () => {
    expect(checkUpload(new Uint8Array()).ok).toBe(false);
    const big = new Uint8Array(MAX_PHOTO_BYTES + 1);
    big.set(jpeg);
    expect(checkUpload(big)).toMatchObject({ ok: false, error: expect.stringContaining("2 MB") });
    expect(checkUpload(new TextEncoder().encode("hello")).ok).toBe(false);
  });
});
