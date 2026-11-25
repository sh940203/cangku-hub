import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { Db } from "@/db";
import { locations } from "@/db/schema";
import { createTestDb } from "@/lib/test/db";
import { appendPhoto, createDraft, deleteDraft, getDraft, listDrafts, removePhoto, setCover, updateDraft } from "./drafts";

let db: Db;
let cleanup: () => void;
beforeEach(async () => ({ db, cleanup } = await createTestDb()));
afterEach(() => cleanup());

const key = (n: number) => `p/${String(n).padStart(32, "0")}.jpg`;

describe("listing drafts", () => {
  it("creates an empty draft and saves its fields", async () => {
    const [loc] = await db.insert(locations).values({ code: "4F-S-01", floor: "4F", zone: "S" }).returning();
    const id = await createDraft(db);
    expect(await getDraft(db, id)).toMatchObject({ photoKeys: [], status: "draft", kind: null, shippingChannels: [] });
    await updateDraft(db, id, {
      referenceText: "https://example.com/item",
      notes: "鋅合金 手柄",
      weightG: 1750,
      lengthCm: 124,
      widthCm: 28,
      heightCm: 7.5,
      locationId: loc.id,
      kind: "weapon",
      shippingChannels: ["30005", "30015"],
    });
    expect(await getDraft(db, id)).toMatchObject({
      notes: "鋅合金 手柄",
      weightG: 1750,
      heightCm: 7.5,
      locationId: loc.id,
      kind: "weapon",
      shippingChannels: ["30005", "30015"],
    });
    expect((await listDrafts(db)).map((d) => d.id)).toEqual([id]);
  });

  it("appends photos in order up to nine", async () => {
    const id = await createDraft(db);
    for (let i = 1; i <= 9; i++) expect(await appendPhoto(db, id, key(i))).toBe(true);
    expect(await appendPhoto(db, id, key(10))).toBe(false);
    expect((await getDraft(db, id))!.photoKeys).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map(key));
    expect(await appendPhoto(db, 999, key(1))).toBe(false);
  });

  it("parallel uploads never exceed the limit", async () => {
    const id = await createDraft(db);
    const results = await Promise.all(Array.from({ length: 12 }, (_, i) => appendPhoto(db, id, key(i))));
    expect(results.filter(Boolean)).toHaveLength(9);
    expect((await getDraft(db, id))!.photoKeys).toHaveLength(9);
  });

  it("sets the cover and removes photos", async () => {
    const id = await createDraft(db);
    for (const n of [1, 2, 3]) await appendPhoto(db, id, key(n));
    await setCover(db, id, key(3));
    expect((await getDraft(db, id))!.photoKeys).toEqual([key(3), key(1), key(2)]);
    expect(await removePhoto(db, id, key(1))).toBe(true);
    expect(await removePhoto(db, id, key(1))).toBe(false);
    expect((await getDraft(db, id))!.photoKeys).toEqual([key(3), key(2)]);
  });

  it("deleting a draft returns its photo keys", async () => {
    const id = await createDraft(db);
    await appendPhoto(db, id, key(1));
    expect(await deleteDraft(db, id)).toEqual([key(1)]);
    expect(await getDraft(db, id)).toBeNull();
    expect(await deleteDraft(db, id)).toEqual([]);
  });
});
