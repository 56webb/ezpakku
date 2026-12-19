import type { BagType } from "@/lib/types";

/** 包包志願：具體類型，或 personal／main 別名。 */
export type BagPref = BagType | "personal" | "main";

export const CATEGORY_BAG_PREFS: Record<string, BagPref[]> = {
  clothes: ["suitcase", "carryon_case", "duffel", "large_backpack", "custom_large", "packing_cube", "backpack", "sling"],
  toiletries: ["pouch", "makeup_bag", "suitcase", "carryon_case", "backpack", "sling"],
  toiletry: ["pouch", "makeup_bag", "suitcase", "carryon_case", "backpack", "sling"],
  skincare: ["makeup_bag", "pouch", "suitcase", "carryon_case", "backpack"],
  makeup: ["makeup_bag", "pouch", "suitcase", "carryon_case", "backpack"],
  electronics: ["tech_pouch", "backpack", "briefcase", "anti_theft", "sling", "suitcase"],
  docs: ["wallet", "anti_theft", "sling", "backpack"],
  health: ["pouch", "backpack", "anti_theft", "suitcase"],
  medicine: ["pouch", "backpack", "anti_theft", "suitcase"],
  misc: ["suitcase", "carryon_case", "duffel", "large_backpack", "backpack", "tote", "sling"],
  outdoor: ["large_backpack", "gear_bag", "duffel", "backpack", "suitcase", "sling"],
  event: ["backpack", "tote", "sling", "suitcase"],
  beach: ["suitcase", "duffel", "large_backpack", "tote", "backpack", "sling"],
  ski: ["large_backpack", "gear_bag", "suitcase", "duffel", "backpack"],
  business: ["briefcase", "backpack", "carryon_case", "suitcase"],
  kids: ["diaper_bag", "backpack", "suitcase", "tote"],
  custom: ["suitcase", "carryon_case", "custom_large", "backpack", "sling"],
};

/** 隨身優先：斜背／防盜／錢包，再退到後揹包與其他隨身包。 */
const PERSONAL_ORDER: BagType[] = [
  "sling",
  "anti_theft",
  "wallet",
  "pouch",
  "makeup_bag",
  "backpack",
  "briefcase",
  "camera_bag",
  "tote",
  "diaper_bag",
  "tech_pouch",
];
const MAIN_ORDER: BagType[] = [
  "suitcase",
  "carryon_case",
  "duffel",
  "large_backpack",
  "custom_large",
  "gear_bag",
  "packing_cube",
  "custom",
  "pouch",
  "backpack",
];

export function expandBagPref(pref: BagPref): BagType[] {
  if (pref === "personal") return PERSONAL_ORDER;
  if (pref === "main") return MAIN_ORDER;
  return [pref];
}

/** 將 bagPrefs 展開成允許放入的 BagType 集合；若為空則回傳 null（表示不限實體包）。 */
export function allowedBagTypeSet(prefs: readonly BagPref[] | undefined | null): Set<BagType> | null {
  if (!prefs || prefs.length === 0) return null;
  const set = new Set<BagType>();
  for (const pref of prefs) {
    for (const t of expandBagPref(pref)) set.add(t);
  }
  return set;
}

const CHECKED_BAG_TYPES = new Set<BagType>(["suitcase", "duffel", "large_backpack", "custom_large", "gear_bag"]);
const FORBID_CHECKED_TAGS = new Set([
  "essential_docs",
  "essential_meds",
  "powerbank",
  "lithium",
  "lighter",
  "no_checked",
  "battery",
]);

export function isForbidCheckedItem(
  tags?: readonly string[] | null,
  prefs?: readonly BagPref[] | null,
): boolean {
  if (tags && tags.some((tag) => FORBID_CHECKED_TAGS.has(tag))) return true;
  if (prefs && prefs.length > 0 && prefs.every((pref) => pref === "digital_docs")) return true;
  return false;
}

export function isBagAllowedForPrefs(
  bagType: BagType,
  prefs: readonly BagPref[] | undefined | null,
  bagKind?: string,
  itemTags?: readonly string[] | null,
): boolean {
  const isCheckedBag = bagKind ? bagKind === "checked" : CHECKED_BAG_TYPES.has(bagType);
  if (isCheckedBag && isForbidCheckedItem(itemTags, prefs)) return false;

  const allowed = allowedBagTypeSet(prefs);
  if (!allowed) return bagType !== "digital_docs";

  // 廉航登機箱暫時仍可能以 type=suitcase + kind=carryon 儲存，判斷時先視為 carryon_case（第三批統一改 type）
  const effectiveType: BagType =
    bagType === "suitcase" && bagKind === "carryon" ? "carryon_case" : bagType;
  return allowed.has(effectiveType);
}

export function bagPrefsFromLegacy(
  bag: "personal" | "main" | undefined,
  category: string,
): BagPref[] {
  if (bag === "personal") return ["personal", "backpack", "sling", "anti_theft"];
  if (bag === "main") {
    return CATEGORY_BAG_PREFS[category] ?? ["suitcase", "backpack", "sling"];
  }
  return CATEGORY_BAG_PREFS[category] ?? ["suitcase", "backpack", "sling"];
}

type ResolvableBag = {
  type: BagType;
  kind?: string;
  name?: string;
};

/** 依志願序挑第一個現有包包；找不到就退到最後一個主行李／第一個包。 */
export function resolveBagIndex(
  prefs: BagPref[] | undefined,
  bags: ResolvableBag[],
  fallback: "personal" | "main" = "main",
): number {
  if (bags.length === 0) return 0;
  const ordered = (prefs?.length ? prefs : [fallback]).flatMap(expandBagPref);
  for (const type of ordered) {
    const index = bags.findIndex((bag) => bag.type === type);
    if (index >= 0) return index;
  }
  if (fallback === "personal") {
    const personal = bags.findIndex(
      (bag) => bag.kind === "personal" || PERSONAL_ORDER.includes(bag.type),
    );
    return personal >= 0 ? personal : 0;
  }
  const main = bags.findIndex(
    (bag) => bag.kind === "checked" || bag.kind === "carryon" || bag.type === "suitcase",
  );
  return main >= 0 ? main : bags.length - 1;
}

export function legacyBagFromPrefs(prefs: BagPref[]): "personal" | "main" {
  const first = prefs[0];
  if (!first) return "main";
  if (first === "personal" || PERSONAL_ORDER.includes(first as BagType)) return "personal";
  return "main";
}
