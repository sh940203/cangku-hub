import type { listingDrafts } from "@/db/schema";

export const DRAFT_STATUS_LABEL: Record<(typeof listingDrafts.$inferSelect)["status"], string> = {
  draft: "草稿",
  generated: "已產生文案",
  confirmed: "已確認",
  exported: "已匯出",
};
