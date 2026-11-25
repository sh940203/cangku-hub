"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { compressPhoto } from "@/lib/photos/compress";
import { MAX_PHOTOS_PER_DRAFT } from "@/lib/photos/image";
import { removePhotoAction, setCoverAction } from "../actions";

export function PhotoPanel({ draftId, photos }: { draftId: number; photos: string[] }) {
  const router = useRouter();
  const [progress, setProgress] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const room = MAX_PHOTOS_PER_DRAFT - photos.length;

  const upload = async (files: File[]) => {
    setErrors([]);
    const list = files.slice(0, room);
    const errs: string[] = [];
    if (files.length > room) errs.push(`最多 ${MAX_PHOTOS_PER_DRAFT} 張，多出的 ${files.length - room} 張沒有上傳。`);
    // One at a time: phones on shop Wi-Fi do better with sequential uploads, and order is kept.
    for (const [i, f] of list.entries()) {
      setProgress(`上傳中 ${i + 1} / ${list.length}`);
      try {
        const body = await compressPhoto(f);
        const res = await fetch(`/api/drafts/${draftId}/photos`, { method: "POST", body, headers: { "content-type": "image/jpeg" } });
        if (!res.ok) errs.push(`${f.name}：${((await res.json().catch(() => null)) as { error?: string } | null)?.error ?? "上傳失敗"}`);
      } catch {
        errs.push(`${f.name}：讀不到這張照片，請換一張或重拍。`);
      }
      router.refresh();
    }
    setProgress(null);
    setErrors(errs);
  };

  const act = (fn: () => Promise<unknown>) => startTransition(async () => void (await fn()));

  return (
    <section className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-section">照片</h2>
        <span className="text-aux text-ink-2">
          {photos.length} / {MAX_PHOTOS_PER_DRAFT}・第一張是主圖，建議正方形
        </span>
      </div>
      {photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {photos.map((key, i) => (
            <li key={key} className="space-y-1">
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element -- photos come from our own route */}
                <img src={`/api/photos/${key}`} alt={i === 0 ? "主圖" : `照片 ${i + 1}`} className="aspect-square w-full rounded-control object-cover" />
                {i === 0 && (
                  <span className="absolute top-1 left-1 rounded-control bg-ink px-1.5 text-aux text-surface">主圖</span>
                )}
              </div>
              <div className="flex justify-between text-aux">
                {i > 0 ? (
                  <button type="button" disabled={pending} onClick={() => act(() => setCoverAction(draftId, key))} className="min-h-10 text-action">
                    設為主圖
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => confirm("刪除這張照片？") && act(() => removePhotoAction(draftId, key))}
                  className="min-h-10 text-error"
                >
                  刪除
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {room > 0 ? (
        <label className="flex min-h-12 cursor-pointer items-center justify-center rounded-control border border-dashed border-line bg-surface text-action">
          {progress ?? (photos.length ? "加照片" : "拍照或選照片")}
          <input
            type="file"
            accept="image/*"
            multiple
            disabled={progress !== null}
            className="sr-only"
            onChange={(e) => {
              const files = [...(e.target.files ?? [])];
              e.target.value = "";
              if (files.length) void upload(files);
            }}
          />
        </label>
      ) : (
        <p className="text-aux text-ink-2">已經 {MAX_PHOTOS_PER_DRAFT} 張，要換照片請先刪掉一張。</p>
      )}
      {errors.length > 0 && (
        <ul role="alert" className="space-y-1 rounded-control bg-error-bg px-3 py-2 text-error">
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
