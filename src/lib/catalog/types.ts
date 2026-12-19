import type { BagPref } from "@/lib/bag-prefs";
import type { BagType } from "@/lib/types";
import type { ClimateChoice, LuggagePlan, TravelType } from "@/lib/rules/generator";

export type CatalogAffiliate = {
  id: string;
  key: string;
  label: string;
  url: string;
  platform: string;
  /** 前台物品旁的膠囊按鈕文字（選填，留白預設顯示「推薦」） */
  buttonText?: string;
  isActive: boolean;
};

export type CatalogItemRow = {
  id: string;
  categoryId: string;
  /** 選填子分組小標（由 /rymin 指定；留白時自動依預設對照表歸組）。 */
  subgroup?: string | null;
  name: string;
  description: string;
  templateKey: string | null;
  defaultBag: "personal" | "main";
  /** 包包志願序；空則依分類預設。 */
  bagPrefs: BagPref[];
  tags: string[];
  note: string;
  affiliateId: string | null;
  affiliateUrl: string | null;
  /** 介紹文章連結（可空，前台顯示「看介紹 ↗」） */
  guideUrl?: string | null;
  isActive: boolean;
  sortOrder: number;
};

export type CatalogItemCountryLink = {
  id: string;
  itemId: string;
  countryCode: string;
  affiliateId: string | null;
  guideUrl: string | null;
  buttonText: string;
  priority: number;
};

export type CatalogItemRule = {
  itemId: string;
  international: boolean | null;
  climates: ClimateChoice[];
  travelTypes: TravelType[];
  luggage: LuggagePlan[];
  needsAdapter: boolean | null;
  highVoltage: boolean | null;
  minDays: number | null;
};

export type CatalogPreviewInput = {
  country: string;
  days: number;
  travelType: TravelType;
  luggage: LuggagePlan;
  climate: ClimateChoice;
  withKids?: boolean;
};

export type CatalogBagPreset = {
  id: string;
  key: string;
  name: string;
  summary: string;
  luggagePlan: LuggagePlan | null;
  isActive: boolean;
  sortOrder: number;
  bags: {
    id: string;
    name: string;
    type: BagType;
    color: string;
    kind: "personal" | "carryon" | "checked" | "other";
    sortOrder: number;
  }[];
};

export type CatalogSafetyTag = {
  id: string;
  label: string;
  title: string;
  detail: string;
  forbidChecked: boolean;
  internationalOnly: boolean;
};

export type CatalogState = {
  items: CatalogItemRow[];
  affiliates: CatalogAffiliate[];
  rules: CatalogItemRule[];
  presets: CatalogBagPreset[];
  safetyTags: CatalogSafetyTag[];
  countryLinks?: CatalogItemCountryLink[];
  version: number;
};
