import { resolveBagIndex } from "@/lib/bag-prefs";
import { bagPrefsForItem } from "@/lib/catalog/local";
import { defaultQuantityForItem } from "@/lib/quantity";
import { generatePackingList } from "@/lib/rules/generator";
import { systemItems } from "@/lib/seed";
import { matchCatalogItemId, templateItemIds } from "@/lib/templates";
import {
  selectionKey,
  type Draft,
  type DraftSelection,
} from "@/components/wizard/draft";
import type { WizardItemCtx } from "@/components/wizard/item-ctx";

export function preferredBagLocalId(draft: Draft, name: string, categoryId: string): string | null {
  if (draft.bags.length === 0) return null;
  const prefs = bagPrefsForItem(name, categoryId);
  const index = resolveBagIndex(
    prefs,
    draft.bags.map((bag) => ({ type: bag.type, name: bag.name })),
  );
  return draft.bags[index]?.localId ?? draft.bags[0]?.localId ?? null;
}

/** 依步驟 2 的地點、天數、氣候與 10 種旅行情境產出推薦物品（供細節控預勾與情境推薦頁籤使用）。 */
export function recommendedCatalogItems(draft: Draft): {
  itemId: string | null;
  name: string;
  categoryId: string;
  note: string;
  tags: string[];
  qty: number;
}[] {
  const days = Math.max(1, Number(draft.days) || 1);
  const generated = generatePackingList({
    countryName: draft.country.trim() || draft.location.trim(),
    startDate: draft.startDate,
    days,
    types: draft.travelTypes.length > 0 ? draft.travelTypes : ["city"],
    luggage: "checked",
    climate: draft.weatherClimate || "auto",
  });
  const seenItemIds = new Set<string>();
  const seenNames = new Set<string>();
  const list: { itemId: string | null; name: string; categoryId: string; note: string; tags: string[]; qty: number }[] = [];
  for (const item of generated.items) {
    const matchedId = matchCatalogItemId(item.customName, item.categoryId, systemItems);
    if (matchedId) {
      if (seenItemIds.has(matchedId)) continue;
      seenItemIds.add(matchedId);
      const catalogItem = systemItems.find((entry) => entry.id === matchedId);
      list.push({
        itemId: matchedId,
        name: catalogItem?.name ?? item.customName,
        categoryId: catalogItem?.categoryId ?? item.categoryId,
        note: item.note,
        tags: item.tags,
        qty: item.qty,
      });
    } else {
      if (seenNames.has(item.customName)) continue;
      seenNames.add(item.customName);
      list.push({
        itemId: null,
        name: item.customName,
        categoryId: item.categoryId,
        note: item.note,
        tags: item.tags,
        qty: item.qty,
      });
    }
  }
  return list;
}

export function autoCheckRecommended(draft: Draft): DraftSelection[] {
  const recommended = recommendedCatalogItems(draft);
  if (recommended.length > 0) {
    const selections: DraftSelection[] = [];
    for (const entry of recommended) {
      const bagLocalId = preferredBagLocalId(draft, entry.name, entry.categoryId);
      if (!bagLocalId) continue;
      selections.push({
        localId: crypto.randomUUID(),
        itemId: entry.itemId,
        customName: entry.itemId ? null : entry.name,
        categoryId: entry.categoryId,
        bagLocalId,
        note: entry.note,
        tags: entry.tags,
        quantity: entry.qty > 1 ? entry.qty : defaultQuantityForItem(entry.name, Number(draft.days) || 1),
      });
    }
    return selections;
  }

  const ids = templateItemIds({
    location: draft.location || `${draft.country} ${draft.city}`,
    days: Number(draft.days) || 1,
    purpose: draft.purpose,
  });
  const selections: DraftSelection[] = [];
  for (const itemId of ids) {
    const item = systemItems.find((entry) => entry.id === itemId);
    if (!item) continue;
    const bagLocalId = preferredBagLocalId(draft, item.name, item.categoryId);
    if (!bagLocalId) continue;
    selections.push({
      localId: crypto.randomUUID(),
      itemId: item.id,
      customName: null,
      categoryId: item.categoryId,
      bagLocalId,
      quantity: defaultQuantityForItem(item.name, Number(draft.days) || 1),
    });
  }
  return selections;
}

export function goItems(ctx: WizardItemCtx) {
  if (ctx.draft.bags.length < 1) {
    ctx.patch({ error: "至少要一個包包" });
    return;
  }
  if (ctx.draft.mode === "template" && !ctx.draft.templateApplied) {
    ctx.patch({ error: "請先產生通用範本清單" });
    return;
  }
  // 細節控模式交由使用者逐包挑選「想在這個箱放什麼」，不再強迫預先塞滿託運行李箱。
  ctx.patch({ step: "items", error: "" });
}

export function assignBag(ctx: WizardItemCtx, bagLocalId: string) {
  const { draft, patch } = ctx;
  if (draft.batch) {
    if (draft.batchSelected.length === 0) {
      patch({ error: "請先勾選物品" });
      return;
    }
    const selections = draft.selections.map((selection) =>
      draft.batchSelected.includes(selectionKey(selection))
        ? { ...selection, bagLocalId }
        : selection,
    );
    for (const key of draft.batchSelected) {
      if (!key.startsWith("item:")) continue;
      const itemId = key.slice(5);
      if (selections.some((selection) => selection.itemId === itemId)) continue;
      const item = systemItems.find((entry) => entry.id === itemId);
      if (!item) continue;
      selections.push({
        localId: crypto.randomUUID(),
        itemId,
        customName: null,
        categoryId: item.categoryId,
        bagLocalId,
      });
    }
    patch({ selections, batch: false, batchSelected: [], pendingKey: null, error: "" });
    return;
  }

  if (draft.pendingKey?.startsWith("item:")) {
    const itemId = draft.pendingKey.slice(5);
    const item = systemItems.find((entry) => entry.id === itemId);
    if (!item) return;
    patch({
      selections: [
        ...draft.selections,
        {
          localId: crypto.randomUUID(),
          itemId,
          customName: null,
          categoryId: item.categoryId,
          bagLocalId,
          quantity: defaultQuantityForItem(item.name, Number(draft.days) || 1),
        },
      ],
      pendingKey: null,
      error: "",
    });
    return;
  }

  if (draft.pendingKey?.startsWith("custom:")) {
    const [name, categoryId] = draft.pendingKey.slice(7).split("@@");
    patch({
      selections: [
        ...draft.selections,
        {
          localId: crypto.randomUUID(),
          itemId: null,
          customName: name,
          categoryId,
          bagLocalId,
        },
      ],
      pendingKey: null,
      customItemName: "",
      error: "",
    });
    return;
  }

  if (draft.rebindingId) {
    patch({
      selections: draft.selections.map((selection) =>
        selection.localId === draft.rebindingId ? { ...selection, bagLocalId } : selection,
      ),
      rebindingId: null,
      error: "",
    });
  }
}

export function toggleItem(ctx: WizardItemCtx, itemId: string, targetBagLocalId?: string | null) {
  const { draft, patch } = ctx;
  const existing = draft.selections.find((selection) => selection.itemId === itemId);
  if (existing) {
    patch({
      selections: draft.selections.filter((selection) => selection.localId !== existing.localId),
      rebindingId: draft.rebindingId === existing.localId ? null : draft.rebindingId,
      error: "",
    });
    return;
  }
  const item = systemItems.find((entry) => entry.id === itemId);
  if (!item) return;
  const validTarget =
    targetBagLocalId && draft.bags.some((b) => b.localId === targetBagLocalId) ? targetBagLocalId : null;
  const bagLocalId = validTarget ?? preferredBagLocalId(draft, item.name, item.categoryId);
  if (!bagLocalId) {
    patch({ error: "請先新增至少一個包包" });
    return;
  }
  patch({
    selections: [
      ...draft.selections,
      {
        localId: crypto.randomUUID(),
        itemId,
        customName: null,
        categoryId: item.categoryId,
        bagLocalId,
        quantity: defaultQuantityForItem(item.name, Number(draft.days) || 1),
      },
    ],
    pendingKey: null,
    rebindingId: null,
    error: "",
  });
}

export function addCustom(ctx: WizardItemCtx, targetBagLocalId?: string | null) {
  const { draft, patch } = ctx;
  const name = draft.customItemName.trim();
  if (!name) {
    patch({ error: "請填自訂物品名稱" });
    return;
  }
  const validTarget =
    targetBagLocalId && draft.bags.some((b) => b.localId === targetBagLocalId) ? targetBagLocalId : null;
  const bagLocalId = validTarget ?? preferredBagLocalId(draft, name, draft.customItemCategoryId);
  if (!bagLocalId) {
    patch({ error: "請先新增至少一個包包" });
    return;
  }
  patch({
    selections: [
      ...draft.selections,
      {
        localId: crypto.randomUUID(),
        itemId: null,
        customName: name,
        categoryId: draft.customItemCategoryId,
        bagLocalId,
      },
    ],
    pendingKey: null,
    customItemName: "",
    rebindingId: null,
    error: "",
  });
}
