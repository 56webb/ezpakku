import { inferCountryFromText } from "@/lib/destinations";
import { RULE_COUNTRIES } from "@/lib/rules/generator";

export type EsimScopeType = "country" | "region" | "global";

export type GuideTopic =
  | "esim"
  | "adapter"
  | "security"
  | "insurance"
  | "transport"
  | "powerbank"
  | "packing"
  | "flight"
  | "seasonal"
  | "kids"
  | "general";

export type GuideTriggerCondition =
  | "always"
  | "high_voltage"
  | "long_haul"
  | "winter"
  | "beach"
  | "with_kids";

export type GuideTopicMeta = {
  id: GuideTopic;
  label: string;
  defaultBadge: string;
  defaultKeywords: string;
  defaultTrigger: GuideTriggerCondition;
  /** 是否適合出現在 B 區「電子檔」卡片（數位／行前必備類） */
  digitalFriendly: boolean;
};

export const GUIDE_TOPICS: readonly GuideTopicMeta[] = [
  {
    id: "esim",
    label: "eSIM / 上網卡",
    defaultBadge: "eSIM 實測",
    defaultKeywords: "eSIM,SIM,網卡,漫遊",
    defaultTrigger: "always",
    digitalFriendly: true,
  },
  {
    id: "adapter",
    label: "萬國轉接頭 / 電壓",
    defaultBadge: "插座電壓",
    defaultKeywords: "轉接頭,變壓器,吹風機,離子夾,電棒,多孔充電",
    defaultTrigger: "high_voltage",
    digitalFriendly: false,
  },
  {
    id: "security",
    label: "防盜配件 / AirTag",
    defaultBadge: "防偷必看",
    defaultKeywords: "手機背繩,防盜包,防盜,AirTag,防丟器,貼身包",
    defaultTrigger: "always",
    digitalFriendly: false,
  },
  {
    id: "insurance",
    label: "旅平險 / 不便險",
    defaultBadge: "旅平險攻略",
    defaultKeywords: "旅平險,不便險,保險,申根保險",
    defaultTrigger: "always",
    digitalFriendly: true,
  },
  {
    id: "transport",
    label: "當地交通卡 / 接送",
    defaultBadge: "交通攻略",
    defaultKeywords: "交通卡,Suica,ICOCA,WOWPASS,T-money,JR Pass,機場接送,周遊券",
    defaultTrigger: "always",
    digitalFriendly: true,
  },
  {
    id: "powerbank",
    label: "行動電源 / 航空新規",
    defaultBadge: "航空新規",
    defaultKeywords: "行動電源,行充,充電寶",
    defaultTrigger: "always",
    digitalFriendly: false,
  },
  {
    id: "packing",
    label: "包中包收納 / 行李秤",
    defaultBadge: "收納神器",
    defaultKeywords: "壓縮袋,收納袋,盥洗包,行李秤,包中包,3C收納",
    defaultTrigger: "always",
    digitalFriendly: false,
  },
  {
    id: "flight",
    label: "長途飛行神器",
    defaultBadge: "長途機必備",
    defaultKeywords: "頸枕,降噪耳機,耳塞,眼罩,壓力襪",
    defaultTrigger: "long_haul",
    digitalFriendly: false,
  },
  {
    id: "seasonal",
    label: "季節 / 滑雪 / 海島",
    defaultBadge: "季節裝備",
    defaultKeywords: "發熱衣,雪鏡,暖暖包,防曬,防水袋,快乾浴巾,防蚊液",
    defaultTrigger: "always",
    digitalFriendly: false,
  },
  {
    id: "kids",
    label: "親子出國必帶",
    defaultBadge: "親子實測",
    defaultKeywords: "推車,圍兜,兒童,防走失,副食品,尿布,奶瓶",
    defaultTrigger: "with_kids",
    digitalFriendly: false,
  },
  {
    id: "general",
    label: "其他出國攻略",
    defaultBadge: "旅人攻略",
    defaultKeywords: "",
    defaultTrigger: "always",
    digitalFriendly: false,
  },
];

export const GUIDE_TRIGGER_OPTIONS: readonly { id: GuideTriggerCondition; label: string }[] = [
  { id: "always", label: "永遠顯示（符合國家／區域即可）" },
  { id: "high_voltage", label: "僅 220V 或異型插座國（自動略過日本）" },
  { id: "long_haul", label: "僅長途飛行國（歐洲／美加／紐澳／中東）" },
  { id: "winter", label: "僅冬季／滑雪行程" },
  { id: "beach", label: "僅海島／玩水行程" },
  { id: "with_kids", label: "僅有填寫同行小孩時" },
];

export function getGuideTopicMeta(topic: GuideTopic): GuideTopicMeta {
  return GUIDE_TOPICS.find((t) => t.id === topic) ?? GUIDE_TOPICS[0];
}

export type EsimRecommendation = {
  id: string;
  topic: GuideTopic;
  scopeType: EsimScopeType;
  scopeValue: string;
  title: string;
  badge: string;
  shortPitch: string;
  detailPitch: string;
  blogUrl: string;
  ctaLabel: string;
  promoCode: string;
  matchKeywords: string;
  triggerCondition: GuideTriggerCondition;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type DbEsimRecommendationRow = {
  id: string;
  topic?: string | null;
  scope_type: string;
  scope_value: string;
  title: string;
  badge: string;
  short_pitch: string;
  detail_pitch: string;
  blog_url: string;
  cta_label: string;
  promo_code: string;
  match_keywords?: string | null;
  trigger_condition?: string | null;
  sort_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type GuideMatchContext = {
  location: string;
  /** 行程目的／備註文字（可包含滑雪、海島、親子等字樣） */
  purpose?: string;
  /** 行程類型陣列（如 ski、beach、family） */
  travelTypes?: string[];
  /** 同行小孩人數 */
  children?: number;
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

/** 標準國家名稱對應的區域群組（兩層保底比對用） */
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

const LONG_HAUL_REGIONS = new Set<EsimRegion>(["歐洲多國", "美加", "紐澳", "中東與其他"]);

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

const VALID_TOPICS = new Set<string>(GUIDE_TOPICS.map((t) => t.id));
const VALID_TRIGGERS = new Set<string>(GUIDE_TRIGGER_OPTIONS.map((t) => t.id));

export function normalizeGuideTopic(raw: string | null | undefined): GuideTopic {
  return raw && VALID_TOPICS.has(raw) ? (raw as GuideTopic) : "esim";
}

export function normalizeTriggerCondition(raw: string | null | undefined): GuideTriggerCondition {
  return raw && VALID_TRIGGERS.has(raw) ? (raw as GuideTriggerCondition) : "always";
}

export function mapDbEsimRecommendation(row: DbEsimRecommendationRow): EsimRecommendation {
  const scopeType: EsimScopeType =
    row.scope_type === "country" || row.scope_type === "region" || row.scope_type === "global"
      ? row.scope_type
      : "country";
  return {
    id: row.id,
    topic: normalizeGuideTopic(row.topic),
    scopeType,
    scopeValue: row.scope_value ?? "",
    title: row.title ?? "",
    badge: row.badge ?? "",
    shortPitch: row.short_pitch ?? "",
    detailPitch: row.detail_pitch ?? "",
    blogUrl: row.blog_url ?? "",
    ctaLabel: row.cta_label?.trim() || "看實測攻略",
    promoCode: row.promo_code ?? "",
    matchKeywords: row.match_keywords ?? "",
    triggerCondition: normalizeTriggerCondition(row.trigger_condition),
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

/** 判斷旅程物品名稱是否屬於 SIM / eSIM / 網卡類別 */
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

/** 取得一筆推薦用來比對清單物品名稱的關鍵字陣列 */
export function keywordsForRecommendation(rec: EsimRecommendation): string[] {
  const raw = rec.matchKeywords.trim() || getGuideTopicMeta(rec.topic).defaultKeywords;
  return raw
    .split(/[,，、\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** 判斷某筆推薦是否命中指定物品名稱（供 A 區物品旁自動帶入部落格連結） */
export function matchesItemName(rec: EsimRecommendation, itemName: string): boolean {
  const target = itemName.trim().toLowerCase();
  if (!target) return false;
  if (rec.topic === "esim" && isEsimItemName(itemName)) return true;

  const keywords = keywordsForRecommendation(rec);
  return keywords.some((kw) => {
    const lower = kw.toLowerCase();
    if (lower === "sim") return /\bsim\b/i.test(target) || target.includes("sim卡") || target.includes("sim 卡");
    return target.includes(lower);
  });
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

  for (const [key, region] of Object.entries(COUNTRY_TO_ESIM_REGION)) {
    if (text.includes(key)) {
      return { country: key, region, isDomesticTaiwan: false };
    }
  }
  if (text.includes("峇里島")) return { country: "印尼", region: "東南亞", isDomesticTaiwan: false };
  if (text.includes("歐洲")) return { country: null, region: "歐洲多國", isDomesticTaiwan: false };

  return { country: null, region: null, isDomesticTaiwan: false };
}

function satisfiesTriggerCondition(
  condition: GuideTriggerCondition,
  country: string | null,
  region: EsimRegion | null,
  ctx: GuideMatchContext,
): boolean {
  if (condition === "always") return true;

  if (condition === "high_voltage") {
    if (!country) return false;
    const ruleCountry = RULE_COUNTRIES.find(
      (c) => c.name === country || c.name.startsWith(country),
    );
    if (!ruleCountry) return false;
    const isHighVoltage = /(2[0-4]\d)/.test(ruleCountry.voltage);
    const needsAdapter = ruleCountry.plugs.some((p) => p !== "A" && p !== "B");
    return isHighVoltage || needsAdapter;
  }

  if (condition === "long_haul") {
    return Boolean(region && LONG_HAUL_REGIONS.has(region));
  }

  const hay = `${ctx.purpose ?? ""} ${(ctx.travelTypes ?? []).join(" ")} ${ctx.location ?? ""}`.toLowerCase();

  if (condition === "winter") {
    return /ski|滑雪|雪|冬|極光|冰島|北海道/.test(hay);
  }

  if (condition === "beach") {
    return /beach|海島|海邊|玩水|浮潛|潛水|沖繩|峇里島|普吉|蘇美|長灘|富國島/.test(hay);
  }

  if (condition === "with_kids") {
    return (ctx.children ?? 0) > 0 || /kids|親子|小孩|兒童|寶寶|嬰兒|family/.test(hay);
  }

  return true;
}

function sortRecommendations(list: EsimRecommendation[]): EsimRecommendation[] {
  return [...list].sort((a, b) => {
    if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

function scopeTierScore(rec: EsimRecommendation, country: string | null, region: EsimRegion | null): number {
  if (country && rec.scopeType === "country" && rec.scopeValue.trim() === country) return 3;
  if (region && rec.scopeType === "region" && rec.scopeValue.trim() === region) return 2;
  if (rec.scopeType === "global") return 1;
  return 0;
}

/**
 * 找出符合指定目的地與情境的全部有效攻略（依每個主題取最高優先層級：國家 > 區域 > 全球）
 */
export function matchContextualGuides(
  input: string | GuideMatchContext,
  all: EsimRecommendation[],
): EsimRecommendation[] {
  const ctx: GuideMatchContext = typeof input === "string" ? { location: input } : input;
  const { country, region, isDomesticTaiwan } = resolveEsimCountry(ctx.location);
  if (isDomesticTaiwan || !ctx.location.trim()) return [];

  const candidates = all.filter(
    (item) =>
      item.isActive &&
      normalizeEsimUrl(item.blogUrl) !== null &&
      scopeTierScore(item, country, region) > 0 &&
      satisfiesTriggerCondition(item.triggerCondition, country, region, ctx),
  );
  if (candidates.length === 0) return [];

  // 依主題分組，每個主題保留最高命中層級（例如日本有專屬 eSIM 就不混入全球 eSIM）
  const byTopic = new Map<GuideTopic, EsimRecommendation[]>();
  for (const rec of candidates) {
    const bucket = byTopic.get(rec.topic) ?? [];
    bucket.push(rec);
    byTopic.set(rec.topic, bucket);
  }

  const resolved: EsimRecommendation[] = [];
  for (const list of byTopic.values()) {
    const bestTier = Math.max(...list.map((r) => scopeTierScore(r, country, region)));
    const topTierItems = sortRecommendations(
      list.filter((r) => scopeTierScore(r, country, region) === bestTier),
    );
    resolved.push(...topTierItems);
  }

  return sortRecommendations(resolved);
}

/**
 * 向下相容：依目的地比對最多 maxCount 筆推薦（保留舊介面供既有呼叫與測試使用）
 */
export function matchEsimRecommendations(
  location: string,
  all: EsimRecommendation[],
  maxCount = 2,
): EsimRecommendation[] {
  const matched = matchContextualGuides(location, all);
  return matched.slice(0, maxCount);
}

/**
 * A 區｜幫清單內某一項物品找出最適合的部落格實測攻略（國家＋關鍵字精準命中）
 */
export function matchGuideForItem(
  itemName: string,
  contextualGuides: EsimRecommendation[],
): EsimRecommendation | null {
  for (const rec of contextualGuides) {
    if (matchesItemName(rec, itemName)) return rec;
  }
  return null;
}

/**
 * B 區｜挑出最適合顯示在「電子檔」卡片下方的 1 張精簡攻略（優先 eSIM → 旅平險 → 交通卡 → 其他）
 */
export function matchDigitalCardGuide(
  contextualGuides: EsimRecommendation[],
): EsimRecommendation | null {
  if (contextualGuides.length === 0) return null;
  const esim = contextualGuides.find((r) => r.topic === "esim");
  if (esim) return esim;
  const digital = contextualGuides.find((r) => getGuideTopicMeta(r.topic).digitalFriendly);
  return digital ?? contextualGuides[0];
}

/**
 * C 區｜挑出顯示在「入境須知」抽屜內的完整攻略（預設最多 3 張，優先呈現不同主題讓旅人一次看懂）
 */
export function matchEntryGuides(
  contextualGuides: EsimRecommendation[],
  maxCount = 3,
): EsimRecommendation[] {
  if (contextualGuides.length <= maxCount) return contextualGuides;
  const picked: EsimRecommendation[] = [];
  const seenTopics = new Set<GuideTopic>();

  // 第一輪：每個主題先挑 1 張最優先的，避免同一主題佔滿 3 格
  for (const rec of contextualGuides) {
    if (picked.length >= maxCount) break;
    if (!seenTopics.has(rec.topic)) {
      picked.push(rec);
      seenTopics.add(rec.topic);
    }
  }
  // 第二輪：若不同主題不足 maxCount，再補齊同主題的第 2 名
  for (const rec of contextualGuides) {
    if (picked.length >= maxCount) break;
    if (!picked.some((p) => p.id === rec.id)) {
      picked.push(rec);
    }
  }
  return picked;
}
