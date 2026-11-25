// Photo storage. Production: the R2 bucket bound as PHOTOS (public through its own URL, see README).
// `next dev` and tests run without Cloudflare bindings, so photos go to the local .photos/ folder instead.
import { isPhotoKey, type PhotoType } from "./image";

type R2Like = {
  put(key: string, value: Uint8Array, options?: { httpMetadata?: { contentType?: string; cacheControl?: string } }): Promise<unknown>;
  get(key: string): Promise<{ arrayBuffer(): Promise<ArrayBuffer>; httpMetadata?: { contentType?: string } } | null>;
  delete(keys: string | string[]): Promise<void>;
};

export type PhotoStore = {
  put(key: string, bytes: Uint8Array, type: PhotoType): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(keys: readonly string[]): Promise<void>;
};

/** The PHOTOS binding on Workers; undefined when not running on Workers (next dev, tests). */
async function r2Bucket(): Promise<R2Like | null | undefined> {
  let env: { PHOTOS?: R2Like };
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    env = getCloudflareContext().env as unknown as { PHOTOS?: R2Like };
  } catch {
    return undefined;
  }
  return env.PHOTOS ?? null;
}

function r2Store(bucket: R2Like): PhotoStore {
  return {
    async put(key, bytes, type) {
      await bucket.put(key, bytes, { httpMetadata: { contentType: type, cacheControl: "public, max-age=31536000, immutable" } });
    },
    async get(key) {
      const obj = await bucket.get(key);
      return obj ? new Uint8Array(await obj.arrayBuffer()) : null;
    },
    async delete(keys) {
      if (keys.length) await bucket.delete([...keys]);
    },
  };
}

async function folderStore(): Promise<PhotoStore> {
  const fs = await import("node:fs/promises");
  const path = await import("node:path");
  const root = path.resolve(process.env.PHOTOS_DIR ?? ".photos");
  const file = (key: string) => {
    if (!isPhotoKey(key)) throw new Error(`bad photo key: ${key}`);
    return path.join(root, key);
  };
  return {
    async put(key, bytes) {
      await fs.mkdir(path.dirname(file(key)), { recursive: true });
      await fs.writeFile(file(key), bytes);
    },
    async get(key) {
      try {
        return new Uint8Array(await fs.readFile(file(key)));
      } catch {
        return null;
      }
    },
    async delete(keys) {
      await Promise.all(keys.map((k) => fs.rm(file(k), { force: true })));
    },
  };
}

/** On Workers without the PHOTOS binding (R2 not set up yet). */
export class PhotoStoreMissing extends Error {
  constructor() {
    super("照片儲存空間還沒設定好（R2）。");
  }
}

export async function getPhotoStore(): Promise<PhotoStore> {
  const bucket = await r2Bucket();
  if (bucket) return r2Store(bucket);
  if (bucket === null) throw new PhotoStoreMissing();
  return folderStore();
}

/** Public URL of a photo for platform templates; null until PHOTOS_PUBLIC_URL is configured. */
export function publicPhotoUrl(key: string): string | null {
  const base = process.env.PHOTOS_PUBLIC_URL;
  return base ? `${base.replace(/\/+$/, "")}/${key}` : null;
}
