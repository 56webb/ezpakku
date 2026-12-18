import { inferCountryFromText } from "@/lib/destinations";

export type EsimScopeType = "country" | "region" | "global";

export type EsimRecommendation = {
  id: string;
  scopeType: EsimScopeType;
  scopeValue: string;
  title: string;
  badge: string;
  shortPitch: string;
  detailPitch: string;
  blogUrl: string;
  ctaLabel: string;
  promoCode: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DbEsimRecommendationRow = {
  id: string;
  scope_type: string;
  scope_value: string;
  title: string;
  badge: string;
  short_pitch: string;
  detail_pitch: string;
  blog_url: string;
  cta_label: string;
  promo_code: string;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export const ESIM_REGIONS = [
  "東北亞",
  "中港澳",
  "東南亞",
  "歐洲多國",
  "美加",
  "紐澳",
  "中東與其他",
] as const;

export type EsimRegion = (typeof ESIM_REGIONS)[number];

/** 標準國家名稱對應的 eSIM 區域群組（兩層保底比對用） */
export const COUNTRY_TO_ESIM_REGION: Record<string, EsimRegion> = {
  日本: "東北亞",
  韓國: "東北亞",
  中國: "中港澳",
  香港: "中港澳",
  澳門: "中港澳",
  泰國: "東南亞",
  越南: "東南亞",
  新加坡: "東南亞",
  馬來西亞: "東南亞",
  印尼: "東南亞",
  菲律賓: "東南亞",
  柬埔寨: "東南亞",
  法國: "歐洲多國",
  德國: "歐洲多國",
  義大利: "歐洲多國",
  瑞士: "歐洲多國",
  英國: "歐洲多國",
  西班牙: "歐洲多國",
  葡萄牙: "歐洲多國",
  荷蘭: "歐洲多國",
  比利時: "歐洲多國",
  奧地利: "歐洲多國",
  捷克: "歐洲多國",
  希臘: "歐洲多國",
  冰島: "歐洲多國",
  挪威: "歐洲多國",
  瑞典: "歐洲多國",
  芬蘭: "歐洲多國",
  丹麥: "歐洲多國",
  土耳其: "歐洲多國",
  美國: "美加",
  加拿大: "美加",
  澳洲: "紐澳",
  紐西蘭: "紐澳",
  阿聯: "中東與其他",
  杜拜: "中東與其他",
  阿拉伯聯合大公國: "中東與其他",
  埃及: "中東與其他",
};

/** 常用精準國家選項（供 /rymin 下拉快選，亦可手動輸入其他國家） */
export const ESIM_COUNTRY_PRESETS = [
  "日本",
  "韓國",
  "中國",
  "香港",
  "澳門",
  "泰國",
  "越南",
  "新加坡",
  "馬來西亞",
  "印尼",
  "菲律賓",
  "美國",
  "加拿大",
  "澳洲",
  "紐西蘭",
  "英國",
  "法國",
  "德國",
  "義大利",
  "瑞士",
  "西班牙",
  "荷蘭",
  "奧地利",
  "捷克",
  "希臘",
  "土耳其",
  "冰島",
] as const;

export function mapDbEsimRecommendation(row: DbEsimRecommendationRow): EsimRecommendation {
  const scopeType: EsimScopeType =
    row.scope_type === "country" || row.scope_type === "region" || row.scope_type === "global"
      ? row.scope_type
      : "country";
  return {
    id: row.id,
    scopeType,
    scopeValue: row.scope_value ?? "",
    title: row.title ?? "",
    badge: row.badge ?? "",
    shortPitch: row.short_pitch ?? "",
    detailPitch: row.detail_pitch ?? "",
    blogUrl: row.blog_url ?? "",
    ctaLabel: row.cta_label?.trim() || "看實測推薦",
    promoCode: row.promo_code ?? "",
    sortOrder: typeof row.sort_order === "number" ? row.sort_order : 10,
    isActive: Boolean(row.is_active),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 驗證並正規化導向網址：允許站內路徑（如 /blog/japan-esim）與 http(s) 網址 */
export function normalizeEsimUrl(raw: string | null | undefined): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return trimmed;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/** 判斷旅程物品名稱是否屬於 SIM / eSIM / 網卡類別（供 A 區自動替換連結用） */
export function isEsimItemName(name: string): boolean {
  const normalized = name.trim().toLowerCase();
  if (!normalized) return false;
  return (
    normalized.includes("esim") ||
    /\bsim\b/i.test(normalized) ||
    normalized.includes("sim卡") ||
    normalized.includes("sim 卡") ||
    normalized.includes("網卡") ||
    normalized.includes("漫遊")
  );
}

/** 解析目的地對應的國家名稱與區域 */
export function resolveEsimCountry(location: string): {
  country: string | null;
  region: EsimRegion | null;
  isDomesticTaiwan: boolean;
} {
  const text = (location ?? "").trim();
  if (!text) return { country: null, region: null, isDomesticTaiwan: false };

  const inferred = inferCountryFromText(text)?.name ?? null;
  const country = inferred === "阿拉伯聯合大公國" ? "阿聯" : inferred;

  if (country === "台灣" || text.includes("台灣") || text.includes("臺灣")) {
    return { country: "台灣", region: null, isDomesticTaiwan: true };
  }

  if (country) {
    return {
      country,
      region: COUNTRY_TO_ESIM_REGION[country] ?? null,
      isDomesticTaiwan: false,
    };
  }

  // 若輸入文字直接包含國家或常見別名
  for (const [key, region] of Object.entries(COUNTRY_TO_ESIM_REGION)) {
    if (text.includes(key)) {
      return { country: key, region, isDomesticTaiwan: false };
    }
  }
  if (text.includes("峇里島")) return { country: "印尼", region: "東南亞", isDomesticTaiwan: false };
  if (text.includes("歐洲")) return { country: null, region: "歐洲多國", isDomesticTaiwan: false };

  return { country: null, region: null, isDomesticTaiwan: false };
}

function sortRecommendations(list: EsimRecommendation[]): EsimRecommendation[] {
  return [...list].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

/**
 * 依目的地自動比對最適合的 eSIM 部落格推薦：
 * 1. 台灣國內旅遊永遠回傳空陣列
 * 2. 優先命中精準國家 → 其次區域群組 → 最後全球預設
 * 3. 只回傳已啟用且有合法網址的項目
 */
export function matchEsimRecommendations(
  location: string,
  all: EsimRecommendation[],
  maxCount = 2,
): EsimRecommendation[] {
  const { country, region, isDomesticTaiwan } = resolveEsimCountry(location);
  if (isDomesticTaiwan || !location.trim()) return [];

  const valid = all.filter((item) => item.isActive && normalizeEsimUrl(item.blogUrl) !== null);
  if (valid.length === 0) return [];

  if (country) {
    const exact = sortRecommendations(
      valid.filter((item) => item.scopeType === "country" && item.scopeValue.trim() === country),
    );
    if (exact.length > 0) return exact.slice(0, maxCount);
  }

  if (region) {
    const regional = sortRecommendations(
      valid.filter((item) => item.scopeType === "region" && item.scopeValue.trim() === region),
    );
    if (regional.length > 0) return regional.slice(0, maxCount);
  }

  const global = sortRecommendations(valid.filter((item) => item.scopeType === "global"));
  return global.slice(0, maxCount);
}
