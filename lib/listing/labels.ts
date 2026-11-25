import type { LISTING_KINDS, listingDrafts } from "@/db/schema";

export const DRAFT_STATUS_LABEL: Record<(typeof listingDrafts.$inferSelect)["status"], string> = {
  draft: "草稿",
  generated: "已產生文案",
  confirmed: "已確認",
  exported: "已匯出",
};

export const LISTING_KIND_LABEL: Record<(typeof LISTING_KINDS)[number], string> = {
  weapon: "刀劍槍械",
  figure: "公仔模型",
  car: "車用零件",
  used: "二手商品",
  other: "其他",
};
