import { asc } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionForm, SubmitButton } from "@/components/ui/action-form";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { getDb } from "@/db";
import { locations } from "@/db/schema";
import { getDraft } from "@/lib/listing/drafts";
import { LISTING_KINDS } from "@/db/schema";
import { DRAFT_STATUS_LABEL, LISTING_KIND_LABEL } from "@/lib/listing/labels";
import { adapters } from "@/lib/platforms";
import { deleteDraftAction, saveDraftAction } from "../actions";
import { PhotoPanel } from "./photo-panel";

export const dynamic = "force-dynamic";

export default async function ListingDraftPage({ params }: PageProps<"/list/[id]">) {
  const id = Number((await params).id);
  if (!Number.isInteger(id)) notFound();
  const db = getDb();
  const [draft, locationOptions] = await Promise.all([
    getDraft(db, id),
    db.select({ id: locations.id, code: locations.code }).from(locations).orderBy(asc(locations.code)),
  ]);
  if (!draft) notFound();
  const channels = Object.values(adapters).flatMap((a) =>
    a.shippingChannels ? [{ platform: a.label, list: a.shippingChannels }] : [],
  );

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <Link href="/list" className="text-aux text-action hover:underline">
          ‹ 上架
        </Link>
        <h1 className="text-page">草稿 #{draft.id}</h1>
        <p className="text-aux text-ink-2">{DRAFT_STATUS_LABEL[draft.status]}</p>
      </div>

      <PhotoPanel draftId={draft.id} photos={draft.photoKeys} />

      <section className="border-t border-line pt-6">
        <ActionForm action={saveDraftAction.bind(null, draft.id)} className="space-y-4">
          <fieldset>
            <legend className="mb-1 text-aux text-ink-2">商品類型（決定文案格式和固定聲明）</legend>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
              {LISTING_KINDS.map((k) => (
                <label
                  key={k}
                  className="flex min-h-12 items-center gap-2 rounded-control border border-line bg-surface px-3 has-checked:border-action has-checked:text-action"
                >
                  <input type="radio" name="kind" value={k} defaultChecked={draft.kind === k} />
                  {LISTING_KIND_LABEL[k]}
                </label>
              ))}
            </div>
          </fieldset>
          <Field label="重點筆記" hint="材質、尺寸細節、配件、賣點；二手要寫實際狀況。AI 只會用你寫的資訊。">
            <Textarea name="notes" defaultValue={draft.notes ?? ""} rows={5} />
          </Field>
          <Field label="參考資料" hint="以圖搜圖找到的商品頁網址或文字。">
            <Textarea name="referenceText" defaultValue={draft.referenceText ?? ""} rows={3} />
          </Field>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Field label="重量（g）">
              <Input name="weightG" inputMode="numeric" defaultValue={draft.weightG ?? ""} />
            </Field>
            <Field label="長（cm）">
              <Input name="lengthCm" inputMode="decimal" defaultValue={draft.lengthCm ?? ""} />
            </Field>
            <Field label="寬（cm）">
              <Input name="widthCm" inputMode="decimal" defaultValue={draft.widthCm ?? ""} />
            </Field>
            <Field label="高（cm）">
              <Input name="heightCm" inputMode="decimal" defaultValue={draft.heightCm ?? ""} />
            </Field>
          </div>
          <Field label="儲位">
            <Select name="locationId" defaultValue={draft.locationId ?? ""} className="w-full">
              <option value="">還沒決定</option>
              {locationOptions.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.code}
                </option>
              ))}
            </Select>
          </Field>
          {channels.map(({ platform, list }) => (
            <fieldset key={platform}>
              <legend className="mb-1 text-aux text-ink-2">{platform}配送方式（至少勾一個才能匯出）</legend>
              <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
                {list.map((c) => (
                  <label
                    key={c.id}
                    className="flex min-h-12 items-center gap-2 rounded-control border border-line bg-surface px-3 text-aux has-checked:border-action"
                  >
                    <input type="checkbox" name="shippingChannels" value={c.id} defaultChecked={draft.shippingChannels.includes(c.id)} />
                    {c.label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
          <SubmitButton variant="primary" className="w-full lg:w-auto">
            儲存草稿
          </SubmitButton>
        </ActionForm>
      </section>

      <section className="border-t border-line pt-6">
        <ActionForm action={deleteDraftAction.bind(null, draft.id)} confirmText={`刪除草稿 #${draft.id} 和它的 ${draft.photoKeys.length} 張照片？`}>
          <SubmitButton variant="danger">刪除草稿</SubmitButton>
        </ActionForm>
      </section>
    </div>
  );
}
