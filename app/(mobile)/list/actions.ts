"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "@/db";
import { type FormState, int, num, optStr } from "@/lib/form";
import { createDraft, deleteDraft, DraftError, removePhoto, setCover, updateDraft } from "@/lib/listing/drafts";
import { isPhotoKey } from "@/lib/photos/image";
import { getPhotoStore } from "@/lib/photos/storage";

export async function createDraftAction(): Promise<FormState> {
  const id = await createDraft(getDb());
  redirect(`/list/${id}`);
}

export async function saveDraftAction(id: number, _: FormState, fd: FormData): Promise<FormState> {
  const weightG = int(fd, "weightG");
  const dims = { lengthCm: num(fd, "lengthCm"), widthCm: num(fd, "widthCm"), heightCm: num(fd, "heightCm") };
  const locationId = int(fd, "locationId");
  if (Number.isNaN(weightG) || (weightG !== null && weightG < 0)) return { error: "重量請填 0 以上的整數（公克）。" };
  if (Object.values(dims).some((v) => Number.isNaN(v) || (v !== null && v < 0))) {
    return { error: "尺寸請填 0 以上的數字（公分）。" };
  }
  try {
    await updateDraft(getDb(), id, {
      referenceText: optStr(fd, "referenceText"),
      notes: optStr(fd, "notes"),
      weightG,
      ...dims,
      locationId: Number.isNaN(locationId) ? null : locationId,
    });
  } catch (e) {
    if (e instanceof DraftError) return { error: e.message };
    throw e;
  }
  refresh();
  return { ok: "已儲存。" };
}

export async function setCoverAction(id: number, key: string): Promise<FormState> {
  try {
    await setCover(getDb(), id, key);
  } catch (e) {
    if (e instanceof DraftError) return { error: e.message };
    throw e;
  }
  refresh();
  return null;
}

export async function removePhotoAction(id: number, key: string): Promise<FormState> {
  if (!isPhotoKey(key)) return { error: "找不到這張照片。" };
  if (await removePhoto(getDb(), id, key)) await (await getPhotoStore()).delete([key]);
  refresh();
  return null;
}

export async function deleteDraftAction(id: number): Promise<FormState> {
  const keys = await deleteDraft(getDb(), id);
  if (keys.length) await (await getPhotoStore()).delete(keys);
  redirect("/list");
}
