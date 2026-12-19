export const FREE_JOURNEY_LIMIT = 5;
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
  "使用 Google 或 LINE 帳號僅用於同步與分享清單，不會寄送廣告信，也不會將資料用於其他用途。";

export type BagZone = "checked" | "carryon" | "organizer";

/** 全套 16 款現代旅行包包（大箱 5 款 + 小型隨身／小收納包 11 款） */
export const BAG_TYPES = [
  // 大箱 / 大型託運（Checked，5 款）
  { id: "suitcase", label: "行李箱", hint: "24–32 吋硬殼箱", zone: "checked" as BagZone },
  { id: "carryon_case", label: "登機箱", hint: "20 吋隨身行李箱", zone: "checked" as BagZone },
  { id: "duffel", label: "大型手提袋", hint: "軟質波士頓行李袋", zone: "checked" as BagZone },
  { id: "large_backpack", label: "大型後背包", hint: "長途・登山大容量", zone: "checked" as BagZone },
  { id: "custom_large", label: "自訂大行李", hint: "自由命名大型箱袋", zone: "checked" as BagZone },

  // 小型隨身 / 小收納包（Carry-on & Organizer，11 款）
  { id: "backpack", label: "後背包", hint: "筆電・行動電源主力", zone: "carryon" as BagZone },
  { id: "sling", label: "斜背包", hint: "護照・手機隨拿隨用", zone: "carryon" as BagZone },
  { id: "anti_theft", label: "防盜貼身包", hint: "歐洲・治安區必備", zone: "carryon" as BagZone },
  { id: "briefcase", label: "電腦公事包", hint: "商務出差・筆電文件", zone: "carryon" as BagZone },
  { id: "camera_bag", label: "相機包", hint: "機身・鏡頭・備用電池", zone: "carryon" as BagZone },
  { id: "makeup_bag", label: "化妝包", hint: "彩妝・口紅・刷具", zone: "organizer" as BagZone },
  { id: "pouch", label: "盥洗包", hint: "洗沐・保養・100ml 液體", zone: "organizer" as BagZone },
  { id: "wallet", label: "護照證件包", hint: "護照・外幣・登機證", zone: "organizer" as BagZone },
  { id: "tech_pouch", label: "3C 線材收納包", hint: "充電頭・轉接頭・線材", zone: "organizer" as BagZone },
  { id: "diaper_bag", label: "孩童用品包", hint: "尿布・奶瓶・孩童備品", zone: "organizer" as BagZone },
  { id: "custom", label: "自訂包包", hint: "自由命名隨身或小包", zone: "organizer" as BagZone },
] as const;

/** 舊版包款、進階款式與虛擬包款對照（供顯示正確名稱） */
export const LEGACY_BAG_LABELS: Record<string, string> = {
  gear_bag: "戶外裝備袋",
  tote: "折疊購物袋",
  packing_cube: "衣物壓縮袋",
  stroller: "嬰兒推車",
  digital_docs: "電子檔",
};

export const DIGITAL_DOCS_BAG_NAME = "電子檔";

/** 行李箱常見尺寸選項（7 檔完整尺寸） */
export const SUITCASE_SIZES = ["20吋", "24吋", "26吋", "28吋", "29吋", "30吋", "32吋"] as const;

/** 行李箱常見箱型選項 */
export const SUITCASE_STYLES = [
  { id: "standard", label: "一般對開", suffix: "行李箱" },
  { id: "front_open", label: "前開式", suffix: "前開箱" },
  { id: "trunk", label: "胖胖箱", suffix: "胖胖箱" },
] as const;

export type SuitcaseStyleId = (typeof SUITCASE_STYLES)[number]["id"];

/** 容易觸及全球航空三邊和 158cm / 鐵路特大行李上限的尺寸 */
export const OVERSIZE_SUITCASE_SIZES = new Set<string>(["29吋", "30吋", "32吋"]);

export const BAG_ZONES: { id: BagZone; code: string; label: string; hint: string }[] = [
  { id: "checked", code: "CHECKED", label: "大型託運", hint: "大瓶液體・剪刀・主力衣物" },
  { id: "carryon", code: "CARRY-ON", label: "小型隨身", hint: "行動電源・備用鋰電池・證件" },
  { id: "organizer", code: "ORGANIZER", label: "小收納包", hint: "分類收納・小物・自訂包款" },
];

/** 方案 C｜日雜極簡低彩高級風 10 色（預設象牙白，含炭黑、裸粉、芥末黃；舊色碼於下方維持向下相容） */
export const BAG_COLOR_PALETTE = [
  { id: "white", hex: "#FBFBF9", tint: "#E8E8E3", name: "象牙白" },
  { id: "black", hex: "#22252A", tint: "#5E646E", name: "炭黑" },
  { id: "pink", hex: "#E6B0BE", tint: "#F5D7DF", name: "裸粉" },
  { id: "yellow", hex: "#DFB848", tint: "#F2DC9B", name: "芥末黃" },
  { id: "pine", hex: "#4E8C70", tint: "#9BC7B3", name: "鼠尾草綠" },
  { id: "sand", hex: "#9E744C", tint: "#D4B69A", name: "焦茶" },
  { id: "terra", hex: "#BF5643", tint: "#E3A397", name: "赤陶" },
  { id: "lavender", hex: "#7D6399", tint: "#B8A6CC", name: "煙紫" },
  { id: "amber", hex: "#D48A3B", tint: "#ECC191", name: "琥珀" },
  { id: "rose", hex: "#A8425B", tint: "#D898A8", name: "酒紅" },
] as const;

export const BAG_COLORS = BAG_COLOR_PALETTE.map((c) => c.hex) as readonly string[];

/** 依照包包顏色值（相容舊版色碼）取得低彩質感填色與強調色 */
export function getBagColorTheme(hex?: string | null): { accent: string; tint: string; name: string } {
  const normalized = (hex ?? "").trim().toLowerCase();
  const exact = BAG_COLOR_PALETTE.find((c) => c.hex.toLowerCase() === normalized);
  if (exact) return { accent: exact.hex, tint: exact.tint, name: exact.name };

  // 向下相容舊版色碼（確保舊用戶既有包包正常顯示）
  if (normalized === "#ffffff") return { accent: "#FBFBF9", tint: "#E8E8E3", name: "象牙白" };
  if (normalized === "#1c1f24" || normalized === "#334150" || normalized === "#2f3a44" || normalized === "#111111")
    return { accent: "#22252A", tint: "#5E646E", name: "炭黑" };
  if (normalized === "#f28bb2") return { accent: "#E6B0BE", tint: "#F5D7DF", name: "裸粉" };
  if (normalized === "#f2c94c") return { accent: "#DFB848", tint: "#F2DC9B", name: "芥末黃" };
  if (normalized === "#168f5a" || normalized === "#1f7a54") return { accent: "#4E8C70", tint: "#9BC7B3", name: "鼠尾草綠" };
  if (normalized === "#1b5e99" || normalized === "#234b6e" || normalized === "#2471a3")
    return { accent: "#1B5E99", tint: "#6EAEE3", name: "深海藍" };
  if (normalized === "#2e8bc0" || normalized === "#4e7fa5")
    return { accent: "#2E8BC0", tint: "#7BC3EB", name: "晴空藍" };
  if (normalized === "#607d8b" || normalized === "#6b7c88")
    return { accent: "#607D8B", tint: "#A5BCC7", name: "灰色" };
  if (normalized === "#b07d42" || normalized === "#9a7b56" || normalized === "#e67e22")
    return { accent: "#9E744C", tint: "#D4B69A", name: "焦茶" };
  if (normalized === "#d64533" || normalized === "#b84a39" || normalized === "#c0392b")
    return { accent: "#BF5643", tint: "#E3A397", name: "赤陶" };
  if (normalized === "#8250b5" || normalized === "#745c8c" || normalized === "#7d3c98")
    return { accent: "#7D6399", tint: "#B8A6CC", name: "煙紫" };
  if (normalized === "#e09619" || normalized === "#c68b2c" || normalized === "#c9a227")
    return { accent: "#D48A3B", tint: "#ECC191", name: "琥珀" };
  if (normalized === "#d45773" || normalized === "#b86b77" || normalized === "#d63384")
    return { accent: "#A8425B", tint: "#D898A8", name: "酒紅" };
  return { accent: "#FBFBF9", tint: "#E8E8E3", name: "象牙白" };
}

/** 判斷某包款是否屬於既有 7 種基礎 Postgres enum（未套新 migration 時的雲端相容對照） */
export const LEGACY_BAG_TYPE_FALLBACK: Record<string, "suitcase" | "backpack" | "sling" | "anti_theft" | "pouch" | "wallet" | "custom"> = {
  suitcase: "suitcase",
  carryon_case: "suitcase",
  duffel: "suitcase",
  large_backpack: "backpack",
  custom_large: "suitcase",
  stroller: "suitcase",
  gear_bag: "suitcase",
  backpack: "backpack",
  sling: "sling",
  anti_theft: "anti_theft",
  tote: "sling",
  briefcase: "backpack",
  camera_bag: "backpack",
  makeup_bag: "pouch",
  pouch: "pouch",
  wallet: "wallet",
  tech_pouch: "pouch",
  packing_cube: "pouch",
  diaper_bag: "backpack",
  digital_docs: "wallet",
  custom: "custom",
};
