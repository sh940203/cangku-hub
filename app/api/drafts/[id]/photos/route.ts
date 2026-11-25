import type { NextRequest } from "next/server";
import { getDb } from "@/db";
import { appendPhoto, getDraft } from "@/lib/listing/drafts";
import { checkUpload, MAX_PHOTO_BYTES, MAX_PHOTOS_PER_DRAFT, newPhotoKey } from "@/lib/photos/image";
import { getPhotoStore, PhotoStoreMissing } from "@/lib/photos/storage";

const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Adds one photo (raw JPEG/PNG body, already compressed on the phone) to a draft. */
export async function POST(req: NextRequest, ctx: RouteContext<"/api/drafts/[id]/photos">) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return fail(404, "找不到這份草稿。");
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_PHOTO_BYTES) return fail(413, "照片超過 2 MB，請重新選擇。");
  const bytes = new Uint8Array(await req.arrayBuffer());
  const check = checkUpload(bytes);
  if (!check.ok) return fail(400, check.error);

  const db = getDb();
  const draft = await getDraft(db, id);
  if (!draft) return fail(404, "找不到這份草稿。");
  if (draft.photoKeys.length >= MAX_PHOTOS_PER_DRAFT) return fail(409, `每份草稿最多 ${MAX_PHOTOS_PER_DRAFT} 張照片。`);

  let store;
  try {
    store = await getPhotoStore();
  } catch (e) {
    if (e instanceof PhotoStoreMissing) return fail(503, e.message);
    throw e;
  }
  const key = newPhotoKey(check.type);
  await store.put(key, bytes, check.type);
  if (!(await appendPhoto(db, id, key))) {
    await store.delete([key]);
    return fail(409, `每份草稿最多 ${MAX_PHOTOS_PER_DRAFT} 張照片。`);
  }
  return Response.json({ key });
}
