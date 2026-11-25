import Link from "next/link";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { PageHeader } from "@/components/ui/page-header";
import { getDb } from "@/db";
import { listDrafts } from "@/lib/listing/drafts";
import { DRAFT_STATUS_LABEL } from "@/lib/listing/labels";
import { createDraftAction } from "./actions";

export const dynamic = "force-dynamic";

const dateFmt = new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", dateStyle: "short", timeStyle: "short" });

export default async function ListPage() {
  const drafts = await listDrafts(getDb());
  return (
    <div className="max-w-2xl">
      <div className="flex items-start justify-between gap-3">
        <PageHeader title="上架" />
        <ActionForm action={createDraftAction} className="contents">
          <SubmitButton variant="primary">新增草稿</SubmitButton>
        </ActionForm>
      </div>
      {drafts.length === 0 ? (
        <p className="text-ink-2">還沒有上架草稿。按「新增草稿」，拍第一張照片開始。</p>
      ) : (
        <ul className="-mx-4 divide-y divide-line border-y border-line bg-surface lg:mx-0">
          {drafts.map((d) => (
            <li key={d.id}>
              <Link href={`/list/${d.id}`} className="flex min-h-20 items-center gap-3 px-4 py-2 active:bg-bg">
                {d.photoKeys[0] ? (
                  // eslint-disable-next-line @next/next/no-img-element -- photos come from our own route, no optimizer on Workers
                  <img src={`/api/photos/${d.photoKeys[0]}`} alt="" className="size-16 shrink-0 rounded-control object-cover" />
                ) : (
                  <span className="grid size-16 shrink-0 place-items-center rounded-control border border-dashed border-line text-aux text-ink-2">
                    沒照片
                  </span>
                )}
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block">{d.notes || `草稿 #${d.id}`}</span>
                  <span className="text-aux text-ink-2">
                    {DRAFT_STATUS_LABEL[d.status]}・{d.photoKeys.length} 張照片・{dateFmt.format(d.updatedAt)}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
