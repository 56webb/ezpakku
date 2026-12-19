import safetyData from "@/data/safety-rules.json";
import { bagPrefsFromLegacy, CATEGORY_BAG_PREFS, legacyBagFromPrefs, type BagPref } from "@/lib/bag-prefs";
import { BAG_COLORS } from "@/lib/constants";
import { categoryIds, systemCategories, systemItems } from "@/lib/seed";
import type {
  CatalogAffiliate,
  CatalogBagPreset,
  CatalogItemRow,
  CatalogItemRule,
  CatalogSafetyTag,
  CatalogState,
} from "@/lib/catalog/types";

const CATEGORY_KEY_BY_ID: Record<string, string> = {
  [categoryIds.clothes]: "clothes",
  [categoryIds.toiletry]: "toiletries",
  [categoryIds.electronics]: "electronics",
  [categoryIds.docs]: "docs",
  [categoryIds.health]: "health",
  [categoryIds.medicine]: "medicine",
  [categoryIds.misc]: "misc",
  [categoryIds.skincare]: "skincare",
  [categoryIds.makeup]: "makeup",
  [categoryIds.outdoor]: "outdoor",
  [categoryIds.event]: "event",
};

export function bagPrefsForItem(name: string, categoryId: string, personal = false): BagPref[] {
  const trimmed = name.trim();
  if (
    trimmed === "eSIM" ||
    trimmed.includes("旅平險") ||
    trimmed.includes("保單電子檔") ||
    trimmed === "Visit Japan Web QR Code 截圖"
  ) {
    return ["digital_docs"];
  }
  if (trimmed === "機票" || trimmed === "住宿確認單") {
    return ["digital_docs", "wallet"];
  }
  if (trimmed === "簽證" || trimmed === "護照影本") {
    return ["digital_docs", "wallet", "anti_theft"];
  }
  if (trimmed.includes("SIM")) {
    return ["wallet", "tech_pouch", "backpack", "briefcase", "anti_theft", "sling", "carryon_case"];
  }
  if (trimmed === "退卡針") {
    return ["tech_pouch", "backpack", "briefcase", "anti_theft", "sling", "carryon_case"];
  }
  if (trimmed === "個人處方藥" || trimmed === "暈車藥") {
    return ["pouch", "backpack", "anti_theft", "carryon_case"];
  }
  if (trimmed === "駕照正本" || trimmed === "國際駕照") {
    return ["wallet", "anti_theft", "backpack", "sling", "digital_docs"];
  }
  if (trimmed === "證件大頭照") {
    return ["wallet", "anti_theft", "sling", "backpack", "digital_docs"];
  }
  if (trimmed === "手錶") {
    return ["carryon_case", "backpack", "sling", "duffel", "large_backpack", "custom_large", "packing_cube"];
  }
  if (trimmed === "飾品") {
    return ["anti_theft", "carryon_case", "backpack", "sling", "packing_cube", "duffel", "large_backpack", "custom_large"];
  }
  if (trimmed === "維持器") {
    return ["pouch", "makeup_bag", "carryon_case", "backpack", "sling"];
  }
  if (trimmed === "退稅單防水夾鏈袋") {
    return ["wallet", "anti_theft", "backpack", "sling"];
  }
  if (trimmed === "原子筆") {
    return ["backpack", "sling", "anti_theft", "pouch"];
  }
  if (trimmed === "相機組" || trimmed === "筆電" || trimmed === "耳機" || trimmed === "Wi-Fi 分享器") {
    return ["tech_pouch", "backpack", "briefcase", "anti_theft", "sling"];
  }
  if (
    trimmed === "眼鏡" ||
    trimmed === "隱形眼鏡" ||
    trimmed === "隱眼水盒" ||
    trimmed === "隱眼保養藥水" ||
    trimmed === "隱眼小夾子"
  ) {
    return ["pouch", "backpack", "anti_theft"];
  }
  if (name.includes("行動電源") || name.includes("充電器") || name.includes("充電線")) {
    return ["backpack", "anti_theft", "sling"];
  }
  if (name.includes("護照") || name.includes("駕照") || name.includes("信用卡") || name.includes("錢包")) {
    return ["anti_theft", "wallet", "backpack", "sling"];
  }
  if (name.includes("指甲剪") || name.includes("小剪刀") || name.includes("延長線")) {
    return ["suitcase", "backpack", "sling"];
  }
  if (name.includes("體溫計") || name.includes("口罩") || name.includes("常備藥")) {
    return ["backpack", "pouch", "sling", "anti_theft"];
  }
  const key = CATEGORY_KEY_BY_ID[categoryId] ?? "misc";
  return personal
    ? bagPrefsFromLegacy("personal", key)
    : CATEGORY_BAG_PREFS[key] ?? bagPrefsFromLegacy("main", key);
}

function prefsForItem(name: string, categoryId: string, personal: boolean): BagPref[] {
  return bagPrefsForItem(name, categoryId, personal);
}

export const CATALOG_KEY = "ezpakku-catalog-v1";

type Listener = () => void;

let snapshot: CatalogState | null = null;
let booted = false;
let bootScheduled = false;
let cloudHydrationStarted = false;
const listeners = new Set<Listener>();

function hydratePublicCatalogOnce(): void {
  if (cloudHydrationStarted || typeof window === "undefined") return;
  // 在 /rymin 後台保留管理者本機草稿，由後台自行比對版本決定同步，避免覆蓋未發布修改
  if (window.location.pathname.startsWith("/rymin")) return;
  cloudHydrationStarted = true;
  fetch("/api/catalog", { cache: "no-store" })
    .then((res) => (res.ok ? res.json() : null))
    .then((data: { catalog?: CatalogState | null } | null) => {
      const cloud = data?.catalog;
      if (!cloud || !Array.isArray(cloud.items) || cloud.items.length === 0) return;
      replaceCatalog(cloud);
    })
    .catch(() => {
      // 離線或讀取失敗時維持既有本機快取，不影響正常使用
    });
}

function defaultAffiliates(): CatalogAffiliate[] {
  return [
    { id: "30000000-0000-4000-8000-000000000001", key: "sunscreen", label: "防曬示意", url: "https://example.com/go/sunscreen", platform: "example", isActive: true },
    { id: "30000000-0000-4000-8000-000000000002", key: "charger", label: "充電器示意", url: "https://example.com/go/charger", platform: "example", isActive: true },
    { id: "30000000-0000-4000-8000-000000000003", key: "powerbank", label: "行動電源示意", url: "https://example.com/go/powerbank", platform: "example", isActive: true },
    { id: "30000000-0000-4000-8000-000000000004", key: "passport", label: "護照示意", url: "https://example.com/go/passport", platform: "example", isActive: true },
  ];
}

function defaultItems(): CatalogItemRow[] {
  const byKey: Record<string, string> = {
    防曬: "sunscreen",
    手機充電器: "charger",
    行動電源: "powerbank",
    護照: "passport",
    護照正本: "passport",
  };
  const affiliates = defaultAffiliates();
  return systemItems.map((item, index) => {
    const key = byKey[item.name] ?? null;
    const affiliate = key ? affiliates.find((entry) => entry.key === key) ?? null : null;
    const personal =
      item.name.includes("護照") ||
      item.name.includes("行動電源") ||
      item.name.includes("充電器") ||
      item.name.includes("錢包") ||
      item.name.includes("駕照") ||
      item.name.includes("口罩") ||
      item.name.includes("體溫計");
    const bagPrefs = prefsForItem(item.name, item.categoryId, personal);
    return {
      id: item.id,
      categoryId: item.categoryId,
      subgroup: null,
      name: item.name,
      description: item.description,
      templateKey: key,
      defaultBag: legacyBagFromPrefs(bagPrefs),
      bagPrefs,
      tags: item.name.includes("行動電源") ? ["powerbank"] : [],
      note: "",
      affiliateId: affiliate?.id ?? null,
      affiliateUrl: item.affiliateUrl,
      isActive: item.isActive,
      sortOrder: index,
    };
  });
}

function defaultPresets(): CatalogBagPreset[] {
  return [
    {
      id: "40000000-0000-4000-8000-000000000001",
      key: "checked-standard",
      name: "託運標準組",
      summary: "隨身包＋後揹包＋託運行李箱",
      luggagePlan: "checked",
      isActive: true,
      sortOrder: 0,
      bags: [
        { id: "41000000-0000-4000-8000-000000000001", name: "隨身包", type: "sling", color: BAG_COLORS[3], kind: "personal", sortOrder: 0 },
        { id: "41000000-0000-4000-8000-000000000002", name: "後揹包", type: "backpack", color: BAG_COLORS[1], kind: "other", sortOrder: 1 },
        { id: "41000000-0000-4000-8000-000000000003", name: "託運行李箱", type: "suitcase", color: BAG_COLORS[0], kind: "checked", sortOrder: 2 },
      ],
    },
  ];
}

function defaultSafetyTags(): CatalogSafetyTag[] {
  return Object.entries(safetyData.tags as Record<string, {
    label: { "zh-tw": string };
    title: { "zh-tw": string };
    detail: { "zh-tw": string };
    forbidChecked: boolean;
    internationalOnly?: boolean;
  }>).map(([id, tag]) => ({
    id,
    label: tag.label["zh-tw"],
    title: tag.title["zh-tw"],
    detail: tag.detail["zh-tw"],
    forbidChecked: tag.forbidChecked,
    internationalOnly: Boolean(tag.internationalOnly),
  }));
}

function defaultRules(): CatalogItemRule[] {
  const byName = Object.fromEntries(defaultItems().map((item) => [item.name, item.id]));
  const rules: CatalogItemRule[] = [];
  const push = (name: string, partial: Partial<Omit<CatalogItemRule, "itemId">>) => {
    const itemId = byName[name];
    if (!itemId) return;
    rules.push({
      itemId,
      international: partial.international ?? null,
      climates: partial.climates ?? [],
      travelTypes: partial.travelTypes ?? [],
      luggage: partial.luggage ?? [],
      needsAdapter: partial.needsAdapter ?? null,
      highVoltage: partial.highVoltage ?? null,
      minDays: partial.minDays ?? null,
    });
  };
  push("護照", { international: true });
  push("泳衣", { travelTypes: ["beach"] });
  push("保暖衣", { climates: ["cool", "cold"] });
  push("正式服裝", { travelTypes: ["business"] });
  push("一套較正式的衣服", { travelTypes: ["city", "business"] });
  push("刷毛外套", { travelTypes: ["ski"] });
  push("手套", { climates: ["cold"], travelTypes: ["ski"] });
  push("頭燈", { travelTypes: ["ski"] });
  push("筆電", { travelTypes: ["business"] });
  push("洗髮精", { minDays: 3 });
  push("洗衣袋", { minDays: 5 });
  push("備用上衣", { minDays: 5 });
  return rules;
}

export function createDefaultCatalog(): CatalogState {
  return {
    items: defaultItems(),
    affiliates: defaultAffiliates(),
    rules: defaultRules(),
    presets: defaultPresets(),
    safetyTags: defaultSafetyTags(),
    version: 1,
  };
}

function readStored(): CatalogState {
  try {
    const raw = localStorage.getItem(CATALOG_KEY);
    if (!raw) return createDefaultCatalog();
    const parsed = JSON.parse(raw) as Partial<CatalogState>;
    const base = createDefaultCatalog();
    const storedItems = Array.isArray(parsed.items)
      ? parsed.items.map((item) => ({
          ...item,
          subgroup: typeof item.subgroup === "string" && item.subgroup.trim() ? item.subgroup.trim() : null,
          bagPrefs: Array.isArray(item.bagPrefs) ? item.bagPrefs : [],
        }))
      : base.items;
    const storedIds = new Set(storedItems.map((entry) => entry.id));
    const missingBaseItems = base.items.filter((entry) => !storedIds.has(entry.id));
    return {
      items: missingBaseItems.length > 0 ? [...storedItems, ...missingBaseItems] : storedItems,
      affiliates: Array.isArray(parsed.affiliates) ? parsed.affiliates : base.affiliates,
      rules: Array.isArray(parsed.rules) ? parsed.rules : base.rules,
      presets: Array.isArray(parsed.presets) ? parsed.presets : base.presets,
      safetyTags: Array.isArray(parsed.safetyTags) ? parsed.safetyTags : base.safetyTags,
      countryLinks: Array.isArray(parsed.countryLinks) ? parsed.countryLinks : [],
      version: typeof parsed.version === "number" ? parsed.version : base.version,
    };
  } catch {
    return createDefaultCatalog();
  }
}

export function subscribeCatalog(listener: Listener): () => void {
  listeners.add(listener);
  if (!booted && !bootScheduled && typeof window !== "undefined") {
    bootScheduled = true;
    queueMicrotask(() => {
      if (booted) return;
      snapshot = readStored();
      booted = true;
      listeners.forEach((entry) => entry());
      hydratePublicCatalogOnce();
    });
  } else if (booted && typeof window !== "undefined") {
    hydratePublicCatalogOnce();
  }
  return () => listeners.delete(listener);
}

export function getCatalogSnapshot(): CatalogState | null {
  return booted ? snapshot : null;
}

export function getCatalogServerSnapshot(): CatalogState | null {
  return null;
}

export function updateCatalog(recipe: (current: CatalogState) => CatalogState): void {
  const current = snapshot ?? readStored();
  const next = recipe(current);
  booted = true;
  if (next === current) return;
  snapshot = { ...next, version: next.version + 1 };
  localStorage.setItem(CATALOG_KEY, JSON.stringify(snapshot));
  listeners.forEach((listener) => listener());
}

export function replaceCatalog(next: CatalogState): void {
  snapshot = next;
  booted = true;
  if (typeof window !== "undefined") {
    localStorage.setItem(CATALOG_KEY, JSON.stringify(snapshot));
  }
  listeners.forEach((listener) => listener());
}

export function resetCatalog(): void {
  snapshot = createDefaultCatalog();
  booted = true;
  localStorage.setItem(CATALOG_KEY, JSON.stringify(snapshot));
  listeners.forEach((listener) => listener());
}

export function categoryName(categoryId: string): string {
  return systemCategories.find((category) => category.id === categoryId)?.name ?? "未分類";
}
