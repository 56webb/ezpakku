import { clampQuantity } from "@/lib/quantity";
import type { AppState, Bag, JourneyItem, Result } from "@/lib/types";
import { bagsFor, canEditJourney, itemsFor } from "@/lib/domain/queries";

export function addBag(
  state: AppState,
  userId: string,
  journeyId: string,
  bag: Pick<Bag, "name" | "type" | "color"> & { parentBagId?: string | null },
): Result<{ state: AppState; id: string }> {
  if (!canEditJourney(state, userId, journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  if (!bag.name.trim()) return { ok: false, reason: "包包要有名稱" };
  const sortOrder = bagsFor(state, journeyId).length;
  const id = crypto.randomUUID();
  return {
    ok: true,
    id,
    state: {
      ...state,
      bags: [
        ...state.bags,
        {
          id,
          journeyId,
          name: bag.name.trim(),
          type: bag.type,
          color: bag.color,
          sortOrder,
          sealed: false,
          parentBagId: bag.parentBagId ?? null,
          packedIntoParent: false,
        },
      ],
    },
  };
}

export function updateBag(
  state: AppState,
  userId: string,
  bagId: string,
  patch: Partial<Pick<Bag, "name" | "type" | "color" | "parentBagId">>,
): Result<{ state: AppState }> {
  const bag = state.bags.find((entry) => entry.id === bagId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  if (!canEditJourney(state, userId, bag.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const nextName = patch.name !== undefined ? patch.name.trim() : bag.name;
  if (!nextName) return { ok: false, reason: "包包要有名稱" };
  const nextParentId =
    patch.parentBagId !== undefined
      ? patch.parentBagId === bagId
        ? null
        : patch.parentBagId
      : (bag.parentBagId ?? null);
  return {
    ok: true,
    state: {
      ...state,
      bags: state.bags.map((entry) =>
        entry.id === bagId
          ? {
              ...entry,
              name: nextName,
              type: patch.type ?? entry.type,
              color: patch.color ?? entry.color,
              parentBagId: nextParentId,
              packedIntoParent: nextParentId !== (entry.parentBagId ?? null) ? false : entry.packedIntoParent,
            }
          : entry,
      ),
    },
  };
}

export function deleteBag(
  state: AppState,
  userId: string,
  bagId: string,
  transferToBagId?: string,
): Result<{ state: AppState }> {
  const bag = state.bags.find((entry) => entry.id === bagId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  if (bag.type === "digital_docs") return { ok: false, reason: "「電子檔」為出國必備區塊，無法刪除" };
  if (!canEditJourney(state, userId, bag.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const siblings = bagsFor(state, bag.journeyId).filter((entry) => entry.id !== bagId);
  const physicalSiblings = siblings.filter((entry) => entry.type !== "digital_docs");
  if (physicalSiblings.length === 0) return { ok: false, reason: "至少需保留一個實體包包" };
  const targetBag =
    (transferToBagId ? physicalSiblings.find((entry) => entry.id === transferToBagId) : undefined) ??
    physicalSiblings[0];
  return {
    ok: true,
    state: {
      ...state,
      bags: state.bags
        .filter((entry) => entry.id !== bagId)
        .map((entry) =>
          entry.journeyId === bag.journeyId
            ? {
                ...entry,
                sortOrder: siblings.findIndex((s) => s.id === entry.id),
                parentBagId: entry.parentBagId === bagId ? null : entry.parentBagId,
                packedIntoParent: entry.parentBagId === bagId ? false : entry.packedIntoParent,
              }
            : entry,
        ),
      journeyItems: state.journeyItems.map((item) =>
        item.bagId === bagId ? { ...item, bagId: targetBag.id } : item,
      ),
    },
  };
}

export function setBagSealed(
  state: AppState,
  userId: string,
  bagId: string,
  sealed: boolean,
): Result<{ state: AppState }> {
  const bag = state.bags.find((entry) => entry.id === bagId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  if (!canEditJourney(state, userId, bag.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  return {
    ok: true,
    state: {
      ...state,
      bags: state.bags.map((entry) => (entry.id === bagId ? { ...entry, sealed } : entry)),
    },
  };
}

/** 判斷一個包中包是否已完成打包（包內所有物品都已打勾；若尚未放物品也視為就緒）。 */
export function isBagFullyPacked(state: AppState, bagId: string): boolean {
  const bag = state.bags.find((entry) => entry.id === bagId);
  if (!bag) return false;
  const rows = itemsFor(state, bag.journeyId).filter((item) => item.bagId === bagId);
  return rows.every((item) => item.isChecked);
}

/** 勾選／取消勾選「包中包放進母包」；僅在包中包內物品全數打包完畢時允許打勾。 */
export function setBagPackedIntoParent(
  state: AppState,
  userId: string,
  bagId: string,
  packed: boolean,
): Result<{ state: AppState }> {
  const bag = state.bags.find((entry) => entry.id === bagId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  if (!canEditJourney(state, userId, bag.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  if (!bag.parentBagId) return { ok: false, reason: "這個包包沒有設定放進母包" };
  if (packed && !isBagFullyPacked(state, bagId)) {
    return { ok: false, reason: `請先將「${bag.name}」內的物品全部打包完畢` };
  }
  return {
    ok: true,
    state: {
      ...state,
      bags: state.bags.map((entry) => (entry.id === bagId ? { ...entry, packedIntoParent: packed } : entry)),
    },
  };
}

export function addJourneyItem(
  state: AppState,
  userId: string,
  input: {
    journeyId: string;
    bagId: string;
    itemId: string | null;
    customName: string | null;
    categoryId: string;
  },
): Result<{ state: AppState }> {
  if (!canEditJourney(state, userId, input.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bag = state.bags.find((entry) => entry.id === input.bagId && entry.journeyId === input.journeyId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  if (input.itemId && state.journeyItems.some((item) => item.journeyId === input.journeyId && item.itemId === input.itemId)) {
    return { ok: false, reason: "這項已經在清單裡" };
  }
  const customName = input.customName?.trim() || null;
  if (!input.itemId && !customName) return { ok: false, reason: "請填物品名稱" };
  if (!state.categories.some((category) => category.id === input.categoryId)) {
    return { ok: false, reason: "找不到分類" };
  }
  const sortOrder = itemsFor(state, input.journeyId).length;
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: [
        ...state.journeyItems,
        {
          id: crypto.randomUUID(),
          journeyId: input.journeyId,
          itemId: input.itemId,
          customName,
          categoryId: input.categoryId,
          bagId: input.bagId,
          isChecked: false,
          sortOrder,
          tags: [],
          note: "",
        },
      ],
    },
  };
}

export function moveJourneyItem(
  state: AppState,
  userId: string,
  journeyItemId: string,
  bagId: string,
): Result<{ state: AppState }> {
  const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
  if (!item) return { ok: false, reason: "找不到物品" };
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bag = state.bags.find((entry) => entry.id === bagId && entry.journeyId === item.journeyId);
  if (!bag) return { ok: false, reason: "找不到包包" };
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: state.journeyItems.map((entry) =>
        entry.id === journeyItemId ? { ...entry, bagId } : entry,
      ),
    },
  };
}

export function togglePacked(
  state: AppState,
  userId: string,
  journeyItemId: string,
): Result<{ state: AppState }> {
  const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
  if (!item) return { ok: false, reason: "找不到物品" };
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bag = state.bags.find((entry) => entry.id === item.bagId);
  if (bag?.sealed) return { ok: false, reason: "這個包包已封箱，先開箱才能改勾選" };
  const nextChecked = !item.isChecked;
  return {
    ok: true,
    state: {
      ...state,
      bags:
        !nextChecked && bag?.packedIntoParent
          ? state.bags.map((entry) =>
              entry.id === item.bagId ? { ...entry, packedIntoParent: false } : entry,
            )
          : state.bags,
      journeyItems: state.journeyItems.map((entry) =>
        entry.id === journeyItemId ? { ...entry, isChecked: nextChecked } : entry,
      ),
    },
  };
}

export function removeJourneyItem(
  state: AppState,
  userId: string,
  journeyItemId: string,
): Result<{ state: AppState }> {
  const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
  if (!item) return { ok: false, reason: "找不到物品" };
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: state.journeyItems.filter((entry) => entry.id !== journeyItemId),
    },
  };
}

export function restoreJourneyItem(
  state: AppState,
  userId: string,
  item: JourneyItem,
): Result<{ state: AppState }> {
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bagExists = state.bags.some((bag) => bag.id === item.bagId && bag.journeyId === item.journeyId);
  const fallbackBag = bagsFor(state, item.journeyId)[0];
  if (!bagExists && !fallbackBag) return { ok: false, reason: "找不到包包" };
  if (state.journeyItems.some((entry) => entry.id === item.id)) {
    return { ok: true, state };
  }
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: [
        ...state.journeyItems,
        { ...item, bagId: bagExists ? item.bagId : fallbackBag.id },
      ],
    },
  };
}

export function updateItemNote(
  state: AppState,
  userId: string,
  journeyItemId: string,
  note: string,
): Result<{ state: AppState }> {
  const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
  if (!item) return { ok: false, reason: "找不到物品" };
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bag = state.bags.find((entry) => entry.id === item.bagId);
  if (bag?.sealed) return { ok: false, reason: "這個包包已封箱，先開箱才能改備註" };
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: state.journeyItems.map((entry) =>
        entry.id === journeyItemId ? { ...entry, note: note.trim() } : entry,
      ),
    },
  };
}

export function updateItemQuantity(
  state: AppState,
  userId: string,
  journeyItemId: string,
  quantity: number,
): Result<{ state: AppState }> {
  const item = state.journeyItems.find((entry) => entry.id === journeyItemId);
  if (!item) return { ok: false, reason: "找不到物品" };
  if (!canEditJourney(state, userId, item.journeyId)) return { ok: false, reason: "你沒有編輯權限" };
  const bag = state.bags.find((entry) => entry.id === item.bagId);
  if (bag?.sealed) return { ok: false, reason: "這個包包已封箱，先開箱才能改數量" };
  const nextQty = clampQuantity(quantity);
  return {
    ok: true,
    state: {
      ...state,
      journeyItems: state.journeyItems.map((entry) =>
        entry.id === journeyItemId ? { ...entry, quantity: nextQty } : entry,
      ),
    },
  };
}
