/**
 * 導遊模式 MVP：團員免登入打包的本機暫存狀態與範本更新比對工具。
 * 所有資料依 share token 隔離存於裝置本機，絕不回寫導遊範本。
 */

export type GuestCustomItem = {
  id: string;
  bagId: string;
  name: string;
  quantity: number;
  checked: boolean;
};

export type GuestSnapshotItem = {
  id: string;
  baseName: string;
  itemId: string | null;
  customName: string | null;
  categoryId: string | null;
  note: string;
  tags: string[];
  quantity: number;
  affiliateUrl: string | null;
  affiliateButtonText: string;
  guideUrl: string | null;
};

export type GuestSnapshotBag = {
  id: string;
  name: string;
  type: string;
  color: string;
  parentBagId: string | null;
  items: GuestSnapshotItem[];
};

export type GuestPackState = {
  started: boolean;
  checkedIds: string[];
  qtyOverrides: Record<string, number>;
  customItems: GuestCustomItem[];
  knownTemplateIds: string[];
  snapshotBags?: GuestSnapshotBag[];
};

const STORAGE_PREFIX = "ezpakku-guest-pack:";

export function createEmptyGuestPack(templateIds: string[] = []): GuestPackState {
  return {
    started: false,
    checkedIds: [],
    qtyOverrides: {},
    customItems: [],
    knownTemplateIds: Array.from(new Set(templateIds)),
  };
}

export function loadGuestPack(token: string): GuestPackState | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${token}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GuestPackState>;
    return {
      started: Boolean(parsed.started),
      checkedIds: Array.isArray(parsed.checkedIds) ? parsed.checkedIds.filter((x) => typeof x === "string") : [],
      qtyOverrides:
        parsed.qtyOverrides && typeof parsed.qtyOverrides === "object"
          ? (parsed.qtyOverrides as Record<string, number>)
          : {},
      customItems: Array.isArray(parsed.customItems)
        ? parsed.customItems.filter(
            (item): item is GuestCustomItem =>
              Boolean(item && typeof item.id === "string" && typeof item.bagId === "string" && typeof item.name === "string"),
          )
        : [],
      knownTemplateIds: Array.isArray(parsed.knownTemplateIds)
        ? parsed.knownTemplateIds.filter((x) => typeof x === "string")
        : [],
      snapshotBags: Array.isArray(parsed.snapshotBags)
        ? (parsed.snapshotBags as GuestSnapshotBag[])
        : undefined,
    };
  } catch {
    return null;
  }
}

export function saveGuestPack(token: string, state: GuestPackState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${token}`, JSON.stringify(state));
  } catch {
    // 忽略 private mode 或配額滿的儲存失敗
  }
}

export function diffGuestTemplate(
  knownTemplateIds: readonly string[],
  currentTemplateIds: readonly string[],
): { addedCount: number; removedCount: number; hasChanges: boolean } {
  if (knownTemplateIds.length === 0) {
    return { addedCount: 0, removedCount: 0, hasChanges: false };
  }
  const knownSet = new Set(knownTemplateIds);
  const currentSet = new Set(currentTemplateIds);
  let addedCount = 0;
  let removedCount = 0;
  for (const id of currentSet) {
    if (!knownSet.has(id)) addedCount += 1;
  }
  for (const id of knownSet) {
    if (!currentSet.has(id)) removedCount += 1;
  }
  return {
    addedCount,
    removedCount,
    hasChanges: addedCount > 0 || removedCount > 0,
  };
}

export function syncGuestTemplate(
  state: GuestPackState,
  currentTemplateIds: readonly string[],
  nextSnapshotBags?: GuestSnapshotBag[],
): GuestPackState {
  const currentSet = new Set(currentTemplateIds);
  const customIdSet = new Set(state.customItems.map((item) => item.id));
  const nextQtyOverrides: Record<string, number> = {};
  for (const [id, qty] of Object.entries(state.qtyOverrides)) {
    if (currentSet.has(id)) nextQtyOverrides[id] = qty;
  }
  return {
    ...state,
    checkedIds: state.checkedIds.filter((id) => currentSet.has(id) || customIdSet.has(id)),
    qtyOverrides: nextQtyOverrides,
    knownTemplateIds: Array.from(currentSet),
    snapshotBags: nextSnapshotBags ?? state.snapshotBags,
  };
}
