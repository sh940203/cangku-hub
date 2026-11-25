import type { NextRequest } from "next/server";
import { isPhotoKey, photoTypeOfKey } from "@/lib/photos/image";
import { getPhotoStore, PhotoStoreMissing } from "@/lib/photos/storage";

// Serves draft photos inside the app (behind Access). Platforms use the bucket's own public URL instead.
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/photos/[...key]">) {
  const key = (await ctx.params).key.join("/");
  if (!isPhotoKey(key)) return new Response("not found", { status: 404 });
  try {
    const bytes = await (await getPhotoStore()).get(key);
    if (!bytes) return new Response("not found", { status: 404 });
    return new Response(bytes as BodyInit, {
      headers: { "content-type": photoTypeOfKey(key), "cache-control": "private, max-age=31536000, immutable" },
    });
  } catch (e) {
    if (e instanceof PhotoStoreMissing) return new Response(e.message, { status: 503 });
    throw e;
  }
}
