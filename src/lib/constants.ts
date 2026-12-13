export const FREE_JOURNEY_LIMIT = 2;
export const POINTS_PER_SLOT = 100;
export const STORAGE_KEY = "ezpakku-state-v1";
export const DRAFT_KEY = "ezpakku-draft-v1";
export const OAUTH_FLAG = "ezpakku-oauth";
export const SESSION_KEY = "ezpakku-session-id";
export const EDIT_LOCKS_KEY = "ezpakku-edit-locks-v1";
export const OUTBOX_KEY = "ezpakku-outbox-v1";
export const LOCK_TTL_MS = 90_000;
export const LOCK_HEARTBEAT_MS = 20_000;

export const LOGIN_DISCLAIMER =
  "使用 Google 帳號僅用於同步與分享清單，不會寄送廣告信，也不會將資料用於其他用途。";

export type BagZone = "checked" | "carryon" | "organizer";

/** 全套 16 款現代旅行包包（保留原本 7 款 id 向下相容） */
export const BAG_TYPES = [
  // 托運主力（Checked）
  { id: "suitcase", label: "托運行李箱", hint: "26–29 吋硬殼箱", zone: "checked" as BagZone },
  { id: "carryon_case", label: "登機箱", hint: "20 吋隨身拉桿箱", zone: "checked" as BagZone },
  { id: "duffel", label: "旅行手提袋", hint: "軟質波士頓行李袋", zone: "checked" as BagZone },
  { id: "gear_bag", label: "戶外裝備袋", hint: "露營・滑雪・潛水袋", zone: "checked" as BagZone },

  // 隨身登機（Carry-on）
  { id: "backpack", label: "後背包", hint: "筆電・行動電源主力", zone: "carryon" as BagZone },
  { id: "sling", label: "斜背包", hint: "護照・手機隨拿隨用", zone: "carryon" as BagZone },
  { id: "anti_theft", label: "防盜貼身包", hint: "歐洲・治安區必備", zone: "carryon" as BagZone },
  { id: "tote", label: "折疊購物袋", hint: "伴手禮・免稅品擴充", zone: "carryon" as BagZone },
  { id: "briefcase", label: "電腦公事包", hint: "商務出差・筆電文件", zone: "carryon" as BagZone },
  { id: "camera_bag", label: "相機包", hint: "機身・鏡頭・備用電池", zone: "carryon" as BagZone },

  // 袋中袋收納與自訂（Organizer）
  { id: "pouch", label: "盥洗／化妝包", hint: "保養・100ml 液體袋", zone: "organizer" as BagZone },
  { id: "wallet", label: "護照夾／錢包", hint: "外幣・信用卡・登機證", zone: "organizer" as BagZone },
  { id: "tech_pouch", label: "3C 線材收納包", hint: "充電頭・轉接頭・線材", zone: "organizer" as BagZone },
  { id: "packing_cube", label: "衣物壓縮／鞋袋", hint: "分類收納・髒衣隔離", zone: "organizer" as BagZone },
  { id: "diaper_bag", label: "親子媽媽包", hint: "尿布・奶瓶・保溫瓶", zone: "organizer" as BagZone },
  { id: "custom", label: "自訂包包", hint: "自由命名任何包款", zone: "organizer" as BagZone },
] as const;

export const BAG_ZONES: { id: BagZone; code: string; label: string; hint: string }[] = [
  { id: "checked", code: "CHECKED", label: "托運主力箱袋", hint: "大瓶液體・剪刀・主力衣物" },
  { id: "carryon", code: "CARRY-ON", label: "隨身登機包款", hint: "行動電源・備用鋰電池・證件" },
  { id: "organizer", code: "ORGANIZER", label: "袋中袋與收納", hint: "分類收納・小物・自訂包款" },
];

/** 現代低飽和行李箱質感 10 色 */
export const BAG_COLOR_PALETTE = [
  { id: "pine", hex: "#1F7A54", tint: "#DCF0E6", name: "松針綠" },
  { id: "navy", hex: "#234B6E", tint: "#DCE8F2", name: "深海藍" },
  { id: "charcoal", hex: "#2F3A44", tint: "#E2E6EA", name: "霧炭灰" },
  { id: "sand", hex: "#9A7B56", tint: "#F2EAE0", name: "暖沙褐" },
  { id: "terra", hex: "#B84A39", tint: "#F8E3DF", name: "赤陶紅" },
  { id: "ivory", hex: "#6B7C88", tint: "#EFF2F0", name: "象牙灰" },
  { id: "mist", hex: "#4E7FA5", tint: "#E2EEF7", name: "霧霾藍" },
  { id: "lavender", hex: "#745C8C", tint: "#ECE6F2", name: "薰衣草紫" },
  { id: "amber", hex: "#C68B2C", tint: "#FBF1DF", name: "琥珀黃" },
  { id: "rose", hex: "#B86B77", tint: "#F7E6E9", name: "乾燥玫瑰" },
] as const;

export const BAG_COLORS = BAG_COLOR_PALETTE.map((c) => c.hex) as readonly string[];

/** 依照包包顏色值（相容舊版色碼）取得柔和填色與強調色 */
export function getBagColorTheme(hex?: string | null): { accent: string; tint: string; name: string } {
  const normalized = (hex ?? "").trim().toLowerCase();
  const exact = BAG_COLOR_PALETTE.find((c) => c.hex.toLowerCase() === normalized);
  if (exact) return { accent: exact.hex, tint: exact.tint, name: exact.name };

  // 向下相容舊版色碼
  if (normalized === "#111111") return { accent: "#2F3A44", tint: "#E2E6EA", name: "霧炭灰" };
  if (normalized === "#c0392b" || normalized === "#d63384") return { accent: "#B84A39", tint: "#F8E3DF", name: "赤陶紅" };
  if (normalized === "#e67e22" || normalized === "#c9a227") return { accent: "#9A7B56", tint: "#F2EAE0", name: "暖沙褐" };
  if (normalized === "#2471a3" || normalized === "#7d3c98") return { accent: "#234B6E", tint: "#DCE8F2", name: "深海藍" };
  return { accent: "#1F7A54", tint: "#DCF0E6", name: "松針綠" };
}

/** 判斷某包款是否屬於既有 7 種基礎 Postgres enum（未套新 migration 時的雲端相容對照） */
export const LEGACY_BAG_TYPE_FALLBACK: Record<string, "suitcase" | "backpack" | "sling" | "anti_theft" | "pouch" | "wallet" | "custom"> = {
  suitcase: "suitcase",
  carryon_case: "suitcase",
  duffel: "suitcase",
  gear_bag: "suitcase",
  backpack: "backpack",
  sling: "sling",
  anti_theft: "anti_theft",
  tote: "sling",
  briefcase: "backpack",
  camera_bag: "backpack",
  pouch: "pouch",
  wallet: "wallet",
  tech_pouch: "pouch",
  packing_cube: "pouch",
  diaper_bag: "backpack",
  custom: "custom",
};
