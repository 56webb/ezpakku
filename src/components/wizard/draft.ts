import { BAG_COLORS } from "@/lib/constants";
import { systemCategories } from "@/lib/seed";
import type { BagType, Category, ListMode } from "@/lib/types";
import type { ClimateChoice, TravelType } from "@/lib/rules/generator";

export type Step = "mode" | "basics" | "bags" | "bag-form" | "items" | "name";

export type DraftBag = {
  localId: string;
  name: string;
  type: BagType;
  color: string;
  /** 若為包中包，指向所屬大包的 localId；null 代表獨立隨身攜帶 */
  parentBagLocalId?: string | null;
};
export type DraftSelection = {
  localId: string;
  itemId: string | null;
  customName: string | null;
  categoryId: string;
  bagLocalId: string;
  tags?: string[];
  note?: string;
  quantity?: number;
};

export type Draft = {
  step: Step;
  mode: ListMode | null;
  modeLocked: boolean;
  location: string;
  country: string;
  city: string;
  days: string;
  purpose: string;
  startDate: string;
  adults: number;
  children: number;
  hasInfant: boolean;
  digitalBagDismissed: boolean;
  essentialsSyncedKey: string;
  bags: DraftBag[];
  editingBagId: string | null;
  bagName: string;
  bagType: BagType;
  bagColor: string;
  selections: DraftSelection[];
  templateApplied: boolean;
  presetId: string | null;
  travelTypes: TravelType[];
  categoryOrder: string[];
  hiddenCategoryIds: string[];
  collapsedCategoryIds: string[];
  customCategories: Category[];
  newCategoryName: string;
  customItemName: string;
  customItemCategoryId: string;
  name: string;
  batch: boolean;
  batchSelected: string[];
  pendingKey: string | null;
  rebindingId: string | null;
  weatherClimate: ClimateChoice;
  error: string;
};

export function emptyDraft(): Draft {
  return {
    // 「通用範本」暫時隱藏，新建流程直接由步驟 1（旅程資料）開始，共 4 步
    step: "basics",
    mode: "detail",
    modeLocked: true,
    location: "",
    country: "",
    city: "",
    days: "7",
    purpose: "",
    startDate: "",
    adults: 1,
    children: 0,
    hasInfant: false,
    digitalBagDismissed: false,
    essentialsSyncedKey: "",
    bags: [],
    editingBagId: null,
    bagName: "行李箱",
    bagType: "suitcase",
    bagColor: BAG_COLORS[0],
    selections: [],
    templateApplied: false,
    presetId: null,
    travelTypes: ["city"],
    categoryOrder: systemCategories.map((category) => category.id),
    hiddenCategoryIds: [],
    collapsedCategoryIds: [],
    customCategories: [],
    newCategoryName: "",
    customItemName: "",
    customItemCategoryId: systemCategories[0].id,
    name: "",
    batch: false,
    batchSelected: [],
    pendingKey: null,
    rebindingId: null,
    weatherClimate: "auto",
    error: "",
  };
}

export function previousStep(draft: Draft): Step | null {
  switch (draft.step) {
    case "mode":
      return null;
    case "basics":
      return null;
    case "bags":
      return "basics";
    case "bag-form":
      return "bags";
    case "items":
      return "bags";
    case "name":
      return "items";
  }
}

export function selectionKey(selection: DraftSelection): string {
  return selection.itemId ? `item:${selection.itemId}` : `custom-row:${selection.localId}`;
}

export function stepTitle(step: Step): string {
  switch (step) {
    case "mode":
      return "選擇模式";
    case "basics":
      return "旅程資料";
    case "bags":
      return "包包";
    case "bag-form":
      return "包包細節";
    case "items":
      return "物品與分配";
    case "name":
      return "命名清單";
  }
}
