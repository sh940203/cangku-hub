// Listing drafts (上架草稿): photos and facts collected on the phone before any product exists.
import { and, desc, eq, sql } from "drizzle-orm";
import type { Db } from "@/db";
import { type LISTING_KINDS, listingDrafts } from "@/db/schema";
import { MAX_PHOTOS_PER_DRAFT } from "@/lib/photos/image";

export class DraftError extends Error {}

export type DraftFields = {
  referenceText: string | null;
  notes: string | null;
  weightG: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  locationId: number | null;
  kind: (typeof LISTING_KINDS)[number] | null;
  shippingChannels: string[];
};

export async function createDraft(db: Db): Promise<number> {
  const [d] = await db.insert(listingDrafts).values({}).returning({ id: listingDrafts.id });
  return d.id;
}

export async function getDraft(db: Db, id: number) {
  const [d] = await db.select().from(listingDrafts).where(eq(listingDrafts.id, id));
  return d ?? null;
}

export function listDrafts(db: Db) {
  return db.select().from(listingDrafts).orderBy(desc(listingDrafts.updatedAt), desc(listingDrafts.id));
}

export async function updateDraft(db: Db, id: number, fields: DraftFields) {
  const res = await db
    .update(listingDrafts)
    .set({ ...fields, updatedAt: new Date() })
    .where(eq(listingDrafts.id, id))
    .returning({ id: listingDrafts.id });
  if (res.length === 0) throw new DraftError("找不到這份草稿。");
}

/**
 * Appends a photo key in one statement, only while the draft has room, so parallel uploads cannot
 * overshoot the limit. Returns false when the draft is missing or full.
 */
export async function appendPhoto(db: Db, id: number, key: string): Promise<boolean> {
  const res = await db
    .update(listingDrafts)
    .set({
      photoKeys: sql`json_insert(${listingDrafts.photoKeys}, '$[#]', ${key})`,
      updatedAt: new Date(),
    })
    .where(and(eq(listingDrafts.id, id), sql`json_array_length(${listingDrafts.photoKeys}) < ${MAX_PHOTOS_PER_DRAFT}`))
    .returning({ id: listingDrafts.id });
  return res.length > 0;
}

/** Removes a photo from the draft; returns whether it was there (the caller deletes the object). */
export async function removePhoto(db: Db, id: number, key: string): Promise<boolean> {
  const d = await getDraft(db, id);
  if (!d || !d.photoKeys.includes(key)) return false;
  await db
    .update(listingDrafts)
    .set({ photoKeys: d.photoKeys.filter((k) => k !== key), updatedAt: new Date() })
    .where(eq(listingDrafts.id, id));
  return true;
}

/** Moves a photo to the front: the first photo is the platform cover image. */
export async function setCover(db: Db, id: number, key: string) {
  const d = await getDraft(db, id);
  if (!d || !d.photoKeys.includes(key)) throw new DraftError("找不到這張照片。");
  await db
    .update(listingDrafts)
    .set({ photoKeys: [key, ...d.photoKeys.filter((k) => k !== key)], updatedAt: new Date() })
    .where(eq(listingDrafts.id, id));
}

/** Deletes the draft; returns its photo keys so the caller can delete the objects. */
export async function deleteDraft(db: Db, id: number): Promise<string[]> {
  const [d] = await db.delete(listingDrafts).where(eq(listingDrafts.id, id)).returning({ photoKeys: listingDrafts.photoKeys });
  return d?.photoKeys ?? [];
}
