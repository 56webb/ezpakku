import {
  isBagAllowedForPrefs,
  isForbidCheckedItem,
  resolveBagIndex,
  type BagPref,
} from "@/lib/bag-prefs";
import { bagPrefsForItem, getCatalogSnapshot } from "@/lib/catalog/local";
import { DIGITAL_DOCS_BAG_NAME } from "@/lib/constants";
import { buildEssentialLockedItems, ESSENTIAL_LOCK_TAG } from "@/lib/country-requirements";
import { defaultQuantityForItem } from "@/lib/quantity";
import { generatePackingList } from "@/lib/rules/generator";
import { systemItems } from "@/lib/seed";
import { matchCatalogItemId, templateItemIds } from "@/lib/templates";
import { zoneOfBagType } from "@/components/bag-studio";
import {
  selectionKey,
  type Draft,
  type DraftSelection,
} from "@/components/wizard/draft";
import type { WizardItemCtx } from "@/components/wizard/item-ctx";

export function resolveItemBagPrefs(
  name: string,
  categoryId: string,
  itemId?: string | null,
): BagPref[] {
  const catalogItems = getCatalogSnapshot()?.items ?? [];
  const liveItem =
    (itemId ? catalogItems.find((entry) => entry.id === itemId) : undefined) ??
    catalogItems.find((entry) => entry.name.trim() === name.trim());
  return liveItem && liveItem.bagPrefs.length > 0
    ? liveItem.bagPrefs
    : bagPrefsForItem(name, categoryId, liveItem?.defaultBag === "personal");
}

export function preferredBagLocalId(
  draft: Draft,
  name: string,
  categoryId: string,
  itemId?: string | null,
): string | null {
  const catalogItems = getCatalogSnapshot()?.items ?? [];
  const liveItem =
    (itemId ? catalogItems.find((entry) => entry.id === itemId) : undefined) ??
    catalogItems.find((entry) => entry.name.trim() === name.trim());
  const prefs = resolveItemBagPrefs(name, categoryId, itemId);

  // 若首選為「電子檔」（如 eSIM、機票、簽證、Visit Japan Web QR Code 截圖），優先分進電子檔
  if (prefs[0] === "digital_docs") {
    const digitalBag = draft.bags.find((bag) => bag.type === "digital_docs");
    if (digitalBag) return digitalBag.localId;
    if (prefs.length === 1) return null;
  }

  const forbidChecked = isForbidCheckedItem(liveItem?.tags, prefs);
  const physicalBags = draft.bags.filter((bag) => bag.type !== "digital_docs");
  const physicalPrefs = prefs.filter((p) => p !== "digital_docs");
  const allowedPhysical = physicalBags.filter((bag) =>
    isBagAllowedForPrefs(bag.type, physicalPrefs, undefined, liveItem?.tags),
  );
  const nonCheckedPhysical = physicalBags.filter((bag) => zoneOfBagType(bag.type) !== "checked");
  const pool =
    allowedPhysical.length > 0
      ? allowedPhysical
      : forbidChecked
        ? nonCheckedPhysical
        : physicalBags;

  if (pool.length === 0) {
    if (prefs.includes("digital_docs")) {
      const digitalBag = draft.bags.find((bag) => bag.type === "digital_docs");
      if (digitalBag) return digitalBag.localId;
    }
    return null;
  }

  const index = resolveBagIndex(
    physicalPrefs.length > 0 ? physicalPrefs : undefined,
    pool.map((bag) => ({ type: bag.type, name: bag.name })),
    liveItem?.defaultBag === "personal" ? "personal" : "main",
  );
  return pool[index]?.localId ?? pool[0]?.localId ?? null;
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
  const liveItems = getCatalogSnapshot()?.items ?? [];
  for (const item of generated.items) {
    const matchedId = matchCatalogItemId(item.customName, item.categoryId, systemItems);
    if (matchedId) {
      if (seenItemIds.has(matchedId)) continue;
      seenItemIds.add(matchedId);
      const catalogItem = systemItems.find((entry) => entry.id === matchedId);
      const liveItem = liveItems.find((entry) => entry.id === matchedId);
      const mergedTags = Array.from(new Set([...item.tags, ...(liveItem?.tags ?? [])]));
      list.push({
        itemId: matchedId,
        name: liveItem?.name ?? catalogItem?.name ?? item.customName,
        categoryId: liveItem?.categoryId ?? catalogItem?.categoryId ?? item.categoryId,
        note: item.note || liveItem?.note || "",
        tags: mergedTags,
        qty: item.qty,
      });
    } else {
      if (seenNames.has(item.customName)) continue;
      seenNames.add(item.customName);
      const liveItem = liveItems.find((entry) => entry.name.trim() === item.customName.trim());
      const mergedTags = Array.from(new Set([...item.tags, ...(liveItem?.tags ?? [])]));
      list.push({
        itemId: liveItem?.id ?? null,
        name: item.customName,
        categoryId: liveItem?.categoryId ?? item.categoryId,
        note: item.note || liveItem?.note || "",
        tags: mergedTags,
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
      const bagLocalId = preferredBagLocalId(draft, entry.name, entry.categoryId, entry.itemId);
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
    const bagLocalId = preferredBagLocalId(draft, item.name, item.categoryId, item.id);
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
  const { draft, patch } = ctx;
  const physicalBags = draft.bags.filter((b) => b.type !== "digital_docs");
  if (physicalBags.length < 1) {
    patch({ error: "請至少加入 1 個實體包包（行李箱或隨身包）" });
    return;
  }
  if (draft.mode === "template" && !draft.templateApplied) {
    patch({ error: "請先產生通用範本清單" });
    return;
  }

  const adults = Math.max(1, draft.adults ?? 1);
  const children = Math.max(0, draft.children ?? 0);
  const isDriving = draft.travelTypes.includes("roadtrip");
  const essentialsKey = `${draft.country}|${draft.city}|${adults}|${children}|${isDriving}|${physicalBags.map((b) => `${b.localId}:${b.type}`).join(",")}`;

  if (draft.essentialsSyncedKey !== essentialsKey) {
    const { items: essentials } = buildEssentialLockedItems({
      country: draft.country,
      city: draft.city,
      location: draft.location,
      adults,
      children,
      isDriving,
    });

    let nextBags = draft.bags;
    let digitalBag = nextBags.find((b) => b.type === "digital_docs") ?? null;
    // 若必帶清單含電子檔項目但尚無電子檔包，自動補建一個電子檔包
    if (!digitalBag && essentials.some((e) => e.target === "digital")) {
      digitalBag = {
        localId: crypto.randomUUID(),
        name: DIGITAL_DOCS_BAG_NAME,
        type: "digital_docs",
        color: "#1B5E99",
        parentBagLocalId: null,
      };
      nextBags = [...nextBags, digitalBag];
    }
    // 實體必帶品（護照正本、紙本簽證、駕照）遵守 bagPrefs，優先放入隨身包，絕不掉進電子檔或大行李箱
    const carryonBag =
      physicalBags.find((b) => zoneOfBagType(b.type) !== "checked") ?? null;
    const fallbackDigitalTarget = digitalBag ?? carryonBag ?? physicalBags[0] ?? null;

    // 保留用戶手動選的項目；舊的系統自動鎖定項目改由新版規則重新同步（避免改國／取消自駕後殘留）
    const nextSelections: DraftSelection[] = draft.selections.filter(
      (sel) => !sel.tags?.includes(ESSENTIAL_LOCK_TAG),
    );

    for (const entry of essentials) {
      const entryPrefs = resolveItemBagPrefs(entry.name, entry.categoryId, entry.itemId);
      const allowedPhysical = physicalBags.find((b) =>
        isBagAllowedForPrefs(b.type, entryPrefs, undefined, entry.tags),
      );
      const targetBag =
        entry.target === "digital"
          ? fallbackDigitalTarget
          : allowedPhysical ?? carryonBag;
      if (!targetBag) continue;

      const existingIdx = entry.itemId
        ? nextSelections.findIndex((sel) => sel.itemId === entry.itemId)
        : nextSelections.findIndex((sel) => !sel.itemId && sel.customName === entry.name);

      if (existingIdx >= 0) {
        const existing = nextSelections[existingIdx];
        const mergedTags = Array.from(new Set([...(existing.tags ?? []), ...entry.tags]));
        nextSelections[existingIdx] = {
          ...existing,
          tags: mergedTags,
          quantity: Math.max(existing.quantity ?? 1, entry.quantity),
          note: existing.note || entry.note,
        };
      } else {
        nextSelections.push({
          localId: crypto.randomUUID(),
          itemId: entry.itemId,
          customName: entry.customName,
          categoryId: entry.categoryId,
          bagLocalId: targetBag.localId,
          tags: entry.tags,
          note: entry.note,
          quantity: entry.quantity,
        });
      }
    }

    patch({
      bags: nextBags,
      selections: nextSelections,
      essentialsSyncedKey: essentialsKey,
      step: "items",
      error: "",
    });
    return;
  }

  // 細節控模式交由使用者逐包挑選「想在這個箱放什麼」，不額外塞入日常雜物。
  patch({ step: "items", error: "" });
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
  const catalogItem = getCatalogSnapshot()?.items.find((entry) => entry.id === itemId && entry.isActive);
  const seedItem = systemItems.find((entry) => entry.id === itemId);
  const item = catalogItem ?? seedItem;
  if (!item) return;
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(item.id);
  const itemPrefs = resolveItemBagPrefs(item.name, item.categoryId, isUuid ? item.id : null);
  const itemTags = catalogItem?.tags ?? [];
  let nextBags = draft.bags;
  const hasAllowedPhysical = nextBags.some(
    (b) => b.type !== "digital_docs" && isBagAllowedForPrefs(b.type, itemPrefs, undefined, itemTags),
  );
  // 若首選電子檔（或無可放的實體包且允許電子檔）且尚無電子檔包，自動補建一個電子檔包
  if (
    itemPrefs.includes("digital_docs") &&
    (itemPrefs[0] === "digital_docs" || !hasAllowedPhysical) &&
    !nextBags.some((b) => b.type === "digital_docs")
  ) {
    nextBags = [
      ...nextBags,
      {
        localId: crypto.randomUUID(),
        name: DIGITAL_DOCS_BAG_NAME,
        type: "digital_docs",
        color: "#1B5E99",
        parentBagLocalId: null,
      },
    ];
  }
  const targetBag = targetBagLocalId ? nextBags.find((b) => b.localId === targetBagLocalId) : undefined;
  const targetBagKind =
    targetBag && targetBag.type === "suitcase" && targetBag.name.includes("登機")
      ? "carryon"
      : undefined;
  if (targetBag && !isBagAllowedForPrefs(targetBag.type, itemPrefs, targetBagKind, itemTags)) {
    patch({
      error: isForbidCheckedItem(itemTags, itemPrefs)
        ? `「${item.name}」不可放入「${targetBag.name}」，請切換至隨身包或電子檔再加入`
        : `「${item.name}」不可放入「${targetBag.name}」`,
    });
    return;
  }
  const validTarget = targetBag ? targetBag.localId : null;
  const updatedDraft = nextBags === draft.bags ? draft : { ...draft, bags: nextBags };
  const bagLocalId = validTarget ?? preferredBagLocalId(updatedDraft, item.name, item.categoryId, isUuid ? item.id : null);
  if (!bagLocalId) {
    patch({
      error: isForbidCheckedItem(itemTags, itemPrefs)
        ? `「${item.name}」不可放入託運行李，請先新增一個隨身包包（如後揹包、隨身小包）`
        : "目前沒有適合放入這項物品的包包，請先新增對應包款",
    });
    return;
  }
  patch({
    bags: nextBags,
    selections: [
      ...draft.selections,
      {
        localId: crypto.randomUUID(),
        itemId: isUuid ? item.id : null,
        customName: isUuid ? null : item.name,
        categoryId: item.categoryId,
        bagLocalId,
        tags: catalogItem?.tags?.length ? catalogItem.tags : undefined,
        note: catalogItem?.note || undefined,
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
  const normalized = name.toLowerCase();
  const catalogItems = getCatalogSnapshot()?.items ?? [];
  const matchedCatalog =
    catalogItems.find((entry) => entry.isActive && entry.name.trim().toLowerCase() === normalized) ??
    systemItems.find((entry) => entry.name.trim().toLowerCase() === normalized);

  const validTarget =
    targetBagLocalId && draft.bags.some((b) => b.localId === targetBagLocalId) ? targetBagLocalId : null;

  // 若輸入的名稱已對應系統內建／Catalog 物品，優先比對既有項目，避免產生無安檢標籤的重複列
  if (matchedCatalog) {
    const alreadySelected = draft.selections.find(
      (sel) =>
        sel.itemId === matchedCatalog.id ||
        (!sel.itemId && (sel.customName ?? "").trim().toLowerCase() === normalized),
    );
    const bagLocalId = validTarget ?? preferredBagLocalId(draft, matchedCatalog.name, matchedCatalog.categoryId, matchedCatalog.id);
    if (!bagLocalId) {
      patch({ error: "請先新增至少一個包包" });
      return;
    }
    if (alreadySelected) {
      patch({
        selections: draft.selections.map((sel) =>
          sel.localId === alreadySelected.localId ? { ...sel, bagLocalId } : sel,
        ),
        pendingKey: null,
        customItemName: "",
        rebindingId: null,
        error: "",
      });
      return;
    }
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(matchedCatalog.id);
    const catalogNote =
      "note" in matchedCatalog && typeof matchedCatalog.note === "string"
        ? matchedCatalog.note
        : "";
    const catalogTags: string[] =
      "tags" in matchedCatalog && Array.isArray(matchedCatalog.tags)
        ? matchedCatalog.tags.filter((t): t is string => typeof t === "string")
        : [];
    patch({
      selections: [
        ...draft.selections,
        {
          localId: crypto.randomUUID(),
          itemId: isUuid ? matchedCatalog.id : null,
          customName: isUuid ? null : matchedCatalog.name,
          categoryId: matchedCatalog.categoryId,
          bagLocalId,
          tags: catalogTags.length > 0 ? catalogTags : undefined,
          note: catalogNote || undefined,
          quantity: defaultQuantityForItem(matchedCatalog.name, Number(draft.days) || 1),
        },
      ],
      pendingKey: null,
      customItemName: "",
      rebindingId: null,
      error: "",
    });
    return;
  }

  // 若已存在同名的自訂物品，直接移動到目標包包而非重複建立
  const duplicateCustom = draft.selections.find(
    (sel) => !sel.itemId && (sel.customName ?? "").trim().toLowerCase() === normalized,
  );
  const bagLocalId = validTarget ?? preferredBagLocalId(draft, name, draft.customItemCategoryId);
  if (!bagLocalId) {
    patch({ error: "請先新增至少一個包包" });
    return;
  }
  if (duplicateCustom) {
    patch({
      selections: draft.selections.map((sel) =>
        sel.localId === duplicateCustom.localId ? { ...sel, bagLocalId } : sel,
      ),
      pendingKey: null,
      customItemName: "",
      rebindingId: null,
      error: "",
    });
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
