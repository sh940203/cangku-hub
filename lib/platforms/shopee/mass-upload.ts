// Shopee 「大量上架」 basic template (Shopee_mass_upload_<date>_basic_template.xlsx), confirmed from a real
// download (2026-11-26). The shipping columns are the channels enabled in the shop's settings, keyed
// `channel_id.<id>` in row 1 and filled with 開啟 / 關閉.
export const SHOPEE_SHIPPING_CHANNELS = [
  { id: "30001", label: "黑貓宅急便" },
  { id: "30005", label: "7-ELEVEN" },
  { id: "30006", label: "全家" },
  { id: "30007", label: "萊爾富" },
  { id: "30010", label: "萊爾富-經濟包" },
  { id: "30012", label: "宅配通" },
  { id: "30015", label: "蝦皮店到店" },
  { id: "30017", label: "店到家宅配" },
  { id: "30018", label: "嘉里快遞" },
  { id: "30019", label: "蝦皮店到店 - 隔日到貨" },
  { id: "30020", label: "新竹物流" },
] as const;
