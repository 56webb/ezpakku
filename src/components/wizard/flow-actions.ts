import { clearDraft } from "@/lib/browser-state";
import { DIGITAL_DOCS_BAG_NAME } from "@/lib/constants";
import { isDomesticTaiwan } from "@/lib/country-requirements";
import { validateTravelDate } from "@/lib/dates";
import { inferCountryFromText } from "@/lib/destinations";
import { clampQuantity, defaultQuantityForItem } from "@/lib/quantity";
import { generatePackingList, TRAVEL_TYPES } from "@/lib/rules/generator";
import { systemItems } from "@/lib/seed";
import { matchCatalogItemId } from "@/lib/templates";
import type { Category, NewJourneyInput, Result } from "@/lib/types";
import { previousStep, type Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

export type WizardFlowCtx = {
  draft: Draft;
  patch: WizardPatch;
  categories: Category[];
  userId: string | null | undefined;
  commit: (input: NewJourneyInput) => Result<{ state: unknown; id: string }>;
  routerPush: (href: string) => void;
};

export function abandonWizard(ctx: WizardFlowCtx) {
  if (!window.confirm("要放棄這份還沒完成的清單嗎？")) return;
  clearDraft();
  ctx.routerPush("/");
}

export function goBack(ctx: WizardFlowCtx) {
  const prev = previousStep(ctx.draft);
  if (!prev) return;
  ctx.patch({ step: prev, error: "", editingBagId: null });
}

export function lockMode(ctx: WizardFlowCtx) {
  if (!ctx.draft.mode) {
    ctx.patch({ error: "請先選一種模式" });
    return;
  }
  ctx.patch({ modeLocked: true, step: "basics", error: "" });
}

export function saveBasics(ctx: WizardFlowCtx) {
  const days = Number(ctx.draft.days);
  const city = ctx.draft.city.trim();
  const country = inferCountryFromText(city)?.name ?? ctx.draft.country.trim();
  if (!city) {
    ctx.patch({ error: "請填目的地城市" });
    return;
  }
  if (!Number.isInteger(days) || days < 1 || days > 365) {
    ctx.patch({ error: "天數要是 1 到 365 的整數" });
    return;
  }
  const dateCheck = validateTravelDate(ctx.draft.startDate);
  if (!dateCheck.ok) {
    ctx.patch({ error: dateCheck.reason });
    return;
  }

  // 通用範本模式：直接依地點、天數、氣候與旅行類型自動生成並建立清單，秒進清單頁。
  if (ctx.draft.mode === "template") {
    if (ctx.draft.travelTypes.length === 0) {
      ctx.patch({ error: "至少選一種旅行類型" });
      return;
    }
    if (!ctx.userId) return;

    const generated = generatePackingList({
      countryName: country,
      startDate: ctx.draft.startDate,
      days,
      types: ctx.draft.travelTypes,
      luggage: "checked",
      climate: ctx.draft.weatherClimate || "auto",
    });

    const usedItemIds = new Set<string>();
    const items: NewJourneyInput["items"] = [];
    for (const item of generated.items) {
      const matchedId = matchCatalogItemId(item.customName, item.categoryId, systemItems);
      if (matchedId && usedItemIds.has(matchedId)) continue;
      if (matchedId) usedItemIds.add(matchedId);
      const catalogMatch = matchedId ? systemItems.find((entry) => entry.id === matchedId) : undefined;
      const resolvedName = catalogMatch?.name ?? item.customName;
      items.push({
        itemId: matchedId,
        customName: matchedId ? null : item.customName,
        categoryId: catalogMatch?.categoryId ?? item.categoryId,
        bagIndex: item.bagIndex >= 0 && item.bagIndex < generated.bags.length ? item.bagIndex : 0,
        tags: item.tags,
        note: item.note,
        quantity: item.qty > 1 ? item.qty : defaultQuantityForItem(resolvedName, days),
      });
    }

    const typeLabels = ctx.draft.travelTypes
      .map((id) => TRAVEL_TYPES.find((entry) => entry.id === id)?.label)
      .filter((label): label is string => Boolean(label));
    const defaultName = `${city || country} ${days} 天`;
    const result = ctx.commit({
      mode: "template",
      location: city,
      days,
      purpose: typeLabels.join("、"),
      name: defaultName,
      startDate: ctx.draft.startDate,
      bags: generated.bags.map((bag) => ({ name: bag.name, type: bag.type, color: bag.color })),
      categories: ctx.categories.map((category, index) => ({
        id: category.id,
        name: category.name,
        isSystem: category.isSystem,
        sortOrder: index,
        collapseChecked: ctx.draft.collapsedCategoryIds.includes(category.id),
      })),
      items,
    });
    if (!result.ok) {
      ctx.patch({ error: result.reason });
      return;
    }
    clearDraft();
    ctx.routerPush(`/journey/${result.id}`);
    return;
  }

  const detailTypeLabels = ctx.draft.travelTypes
    .map((id) => TRAVEL_TYPES.find((entry) => entry.id === id)?.label)
    .filter((label): label is string => Boolean(label));

  const domestic = isDomesticTaiwan({ country, city });
  const hasDigitalBag = ctx.draft.bags.some((bag) => bag.type === "digital_docs");
  const nextBags = domestic
    ? ctx.draft.bags.filter((bag) => bag.type !== "digital_docs")
    : hasDigitalBag
      ? ctx.draft.bags
      : [
          ...ctx.draft.bags,
          {
            localId: crypto.randomUUID(),
            name: DIGITAL_DOCS_BAG_NAME,
            type: "digital_docs" as const,
            color: "#1B5E99",
            parentBagLocalId: null,
          },
        ];

  ctx.patch({
    country,
    location: city,
    purpose: detailTypeLabels.join("、"),
    bags: nextBags,
    step: "bags",
    error: "",
  });
}

export function finish(ctx: WizardFlowCtx): boolean {
  if (!ctx.draft.mode || !ctx.userId) return false;
  const visibleCategoryIds = new Set(ctx.categories.map((category) => category.id));
  const fallbackCategoryId = ctx.categories[0]?.id ?? "";
  // 送出時固定將實體包包排前面、「電子檔」排最後面
  const orderedBags = [
    ...ctx.draft.bags.filter((bag) => bag.type !== "digital_docs"),
    ...ctx.draft.bags.filter((bag) => bag.type === "digital_docs"),
  ];
  const items = ctx.draft.selections.map((selection) => {
    const resolvedBagIdx = orderedBags.findIndex((bag) => bag.localId === selection.bagLocalId);
    return {
      itemId: selection.itemId,
      customName: selection.customName,
      categoryId: visibleCategoryIds.has(selection.categoryId)
        ? selection.categoryId
        : fallbackCategoryId,
      bagIndex: resolvedBagIdx >= 0 ? resolvedBagIdx : 0,
      tags: selection.tags ?? [],
      note: selection.note ?? "",
      quantity: clampQuantity(selection.quantity ?? 1),
    };
  });
  const result = ctx.commit({
    mode: ctx.draft.mode,
    location: ctx.draft.location,
    days: Number(ctx.draft.days),
    purpose: ctx.draft.purpose,
    name: ctx.draft.name,
    startDate: ctx.draft.startDate,
    bags: orderedBags.map((bag) => ({
      name: bag.name,
      type: bag.type,
      color: bag.color,
      parentBagIndex: bag.parentBagLocalId
        ? orderedBags.findIndex((candidate) => candidate.localId === bag.parentBagLocalId)
        : null,
    })),
    categories: ctx.categories.map((category, index) => ({
      id: category.id,
      name: category.name,
      isSystem: category.isSystem,
      sortOrder: index,
      collapseChecked: ctx.draft.collapsedCategoryIds.includes(category.id),
    })),
    items,
  });
  if (!result.ok) {
    ctx.patch({ error: result.reason });
    return false;
  }

  // 驗收防呆：建立前後逐項比對使用者勾選清單，確保必帶項只加入、絕不取代或遺失已選物品
  const committedState = result.state as { journeyItems?: { journeyId: string; itemId: string | null; customName: string | null }[] };
  const createdItems = (committedState.journeyItems ?? []).filter((entry) => entry.journeyId === result.id);
  const allSelectionsPreserved = ctx.draft.selections.every((sel) =>
    createdItems.some((created) =>
      sel.itemId
        ? created.itemId === sel.itemId
        : (created.customName ?? "").trim() === (sel.customName ?? "").trim(),
    ),
  );
  if (!allSelectionsPreserved) {
    console.error("[wizard.finish] 物品比對不一致，已攔截建立", {
      expectedCount: ctx.draft.selections.length,
      createdCount: createdItems.length,
    });
    ctx.patch({ error: "清單項目比對異常，請再試一次" });
    return false;
  }

  clearDraft();
  ctx.routerPush(`/journey/${result.id}`);
  return true;
}
