"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconSearch,
} from "@/components/icons";
import { BagGlyph, BottomSheet, ToastBar } from "@/components/ui";
import { recommendedCatalogItems } from "@/components/wizard/item-actions";
import { TRAVEL_TYPES, type TravelType } from "@/lib/rules/generator";
import { clampQuantity, defaultQuantityForItem } from "@/lib/quantity";
import { systemItems } from "@/lib/seed";
import type { Category } from "@/lib/types";
import type { Draft, DraftSelection } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

const GUIDE_DISMISSED_KEY = "ezpakku:step-items-guide-dismissed-v2";
const guideListeners = new Set<() => void>();

function subscribeGuide(listener: () => void): () => void {
  guideListeners.add(listener);
  return () => guideListeners.delete(listener);
}

function getGuideDismissedSnapshot(): boolean {
  if (typeof window === "undefined") return true;
  return window.localStorage.getItem(GUIDE_DISMISSED_KEY) === "1";
}

function getGuideDismissedServerSnapshot(): boolean {
  return true;
}

function setGuideDismissed(dismissed: boolean): void {
  if (typeof window === "undefined") return;
  if (dismissed) window.localStorage.setItem(GUIDE_DISMISSED_KEY, "1");
  else window.localStorage.removeItem(GUIDE_DISMISSED_KEY);
  guideListeners.forEach((listener) => listener());
}

type Props = {
  draft: Draft;
  patch: WizardPatch;
  categories: Category[];
  toggleItem: (itemId: string, targetBagLocalId?: string | null) => void;
  addCategory: () => void;
  addCustom: (targetBagLocalId?: string | null) => void;
  goBack: () => void;
};

type ItemRow = {
  key: string;
  label: string;
  categoryId: string;
  categoryName: string;
  itemId: string | null;
  note?: string;
  tags?: string[];
  defaultQty?: number;
  selection: DraftSelection | null;
};

export function StepItems({
  draft,
  patch,
  categories,
  toggleItem,
  addCategory,
  addCustom,
  goBack,
}: Props) {
  const [query, setQuery] = useState("");
  const [selectedBagId, setSelectedBagId] = useState<string>(draft.bags[0]?.localId ?? "");
  const [rebindSelectionId, setRebindSelectionId] = useState<string | null>(null);
  const [qtyEditingSelectionId, setQtyEditingSelectionId] = useState<string | null>(null);
  const [customSheetOpen, setCustomSheetOpen] = useState(false);
  const [emptyBagConfirmOpen, setEmptyBagConfirmOpen] = useState(false);
  const [moveToast, setMoveToast] = useState("");
  const moveToastTimer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (moveToastTimer.current) window.clearTimeout(moveToastTimer.current);
    };
  }, []);

  function showMoveToast(message: string) {
    if (moveToastTimer.current) window.clearTimeout(moveToastTimer.current);
    setMoveToast(message);
    moveToastTimer.current = window.setTimeout(() => setMoveToast(""), 2400);
  }

  const guideDismissed = useSyncExternalStore(
    subscribeGuide,
    getGuideDismissedSnapshot,
    getGuideDismissedServerSnapshot,
  );
  const [guideOpenOverride, setGuideOpenOverride] = useState<boolean | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState(true);
  const showGuide = guideOpenOverride ?? !guideDismissed;

  // 目前正在提問「您想在這個箱放什麼？」的目標包包
  const activeBag =
    draft.bags.find((b) => b.localId === selectedBagId) ?? draft.bags[0] ?? null;
  const activeBagIndex = activeBag
    ? draft.bags.findIndex((b) => b.localId === activeBag.localId)
    : 0;
  const activeBagParent = activeBag?.parentBagLocalId
    ? draft.bags.find((p) => p.localId === activeBag.parentBagLocalId) ?? null
    : null;

  // 步驟 2 選的特殊情境（排除一般城市觀光）
  const specialTypes: TravelType[] = useMemo(
    () => draft.travelTypes.filter((type) => type !== "city"),
    [draft.travelTypes],
  );
  const specialTypeLabels = useMemo(
    () =>
      specialTypes
        .map((id) => TRAVEL_TYPES.find((entry) => entry.id === id)?.label)
        .filter((label): label is string => Boolean(label)),
    [specialTypes],
  );

  const [activeTab, setActiveTab] = useState<string>(() =>
    draft.travelTypes.some((type) => type !== "city") ? "special" : "all",
  );

  const q = query.trim().toLowerCase();

  const bagCountMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const sel of draft.selections) {
      map.set(sel.bagLocalId, (map.get(sel.bagLocalId) ?? 0) + 1);
    }
    return map;
  }, [draft.selections]);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categories) map.set(cat.id, cat.name);
    return map;
  }, [categories]);

  // 特殊情境專屬物品（對照僅含 city 的基礎清單，抽出海島、出差、滑雪、自駕、泡湯等專屬必帶物品）
  const specialRows: ItemRow[] = useMemo(() => {
    if (specialTypes.length === 0) return [];
    const baseItems = recommendedCatalogItems({ ...draft, travelTypes: ["city"] });
    const baseKeys = new Set(baseItems.map((e) => (e.itemId ? `id:${e.itemId}` : `name:${e.name}`)));
    const fullItems = recommendedCatalogItems(draft);
    const extras = fullItems.filter((e) => !baseKeys.has(e.itemId ? `id:${e.itemId}` : `name:${e.name}`));
    return extras.map((entry) => {
      const selection = entry.itemId
        ? draft.selections.find((sel) => sel.itemId === entry.itemId) ?? null
        : draft.selections.find((sel) => !sel.itemId && sel.customName === entry.name) ?? null;
      return {
        key: entry.itemId ? `sp:${entry.itemId}` : `sp-custom:${entry.name}`,
        label: entry.name,
        categoryId: entry.categoryId,
        categoryName: categoryNameMap.get(entry.categoryId) ?? "其他",
        itemId: entry.itemId,
        note: entry.note,
        tags: entry.tags,
        defaultQty: entry.qty,
        selection,
      };
    });
  }, [draft, specialTypes, categoryNameMap]);

  const allCategoryRowsMap = useMemo(() => {
    const map = new Map<string, ItemRow[]>();
    for (const category of categories) {
      const list: ItemRow[] = [
        ...systemItems
          .filter((item) => item.categoryId === category.id)
          .map((item) => ({
            key: `item:${item.id}`,
            label: item.name,
            categoryId: category.id,
            categoryName: category.name,
            itemId: item.id,
            selection: draft.selections.find((sel) => sel.itemId === item.id) ?? null,
          })),
        ...draft.selections
          .filter((sel) => sel.customName && sel.categoryId === category.id)
          .map((sel) => ({
            key: `custom-row:${sel.localId}`,
            label: sel.customName ?? "",
            categoryId: category.id,
            categoryName: category.name,
            itemId: null as string | null,
            selection: sel,
          })),
      ];
      map.set(category.id, list);
    }
    return map;
  }, [categories, draft.selections]);

  const allFlatRows: ItemRow[] = useMemo(() => {
    const list: ItemRow[] = [];
    for (const category of categories) {
      list.push(...(allCategoryRowsMap.get(category.id) ?? []));
    }
    return list;
  }, [categories, allCategoryRowsMap]);

  const displayedRows: ItemRow[] = useMemo(() => {
    if (q) {
      return allFlatRows.filter(
        (row) => row.label.toLowerCase().includes(q) || row.categoryName.toLowerCase().includes(q),
      );
    }
    if (activeTab === "special") return specialRows;
    if (activeTab === "all") return allFlatRows;
    return allCategoryRowsMap.get(activeTab) ?? [];
  }, [q, activeTab, allFlatRows, allCategoryRowsMap, specialRows]);

  const rebindSelection = rebindSelectionId
    ? draft.selections.find((sel) => sel.localId === rebindSelectionId) ?? null
    : null;

  const rebindLabel = rebindSelection
    ? rebindSelection.customName ??
      systemItems.find((item) => item.id === rebindSelection.itemId)?.name ??
      "物品"
    : "";

  /** 點擊任一物品：若尚未放入 → 直接放進目前這個包；若已在目前這個包 → 移出；若在別的包 → 改移進目前這個包 */
  function handleRowToggle(row: ItemRow) {
    if (!activeBag) return;

    if (row.selection) {
      if (row.selection.bagLocalId === activeBag.localId) {
        // 已在目前這個包 → 取消勾選（移出）
        if (row.itemId) {
          toggleItem(row.itemId, activeBag.localId);
        } else {
          patch({
            selections: draft.selections.filter((sel) => sel.localId !== row.selection?.localId),
            error: "",
          });
        }
        return;
      }
      // 已在其他包 → 直接移進目前這個包，並跳輕量提示避免無聲轉移
      const fromBag = draft.bags.find((b) => b.localId === row.selection?.bagLocalId);
      patch({
        selections: draft.selections.map((sel) =>
          sel.localId === row.selection?.localId ? { ...sel, bagLocalId: activeBag.localId } : sel,
        ),
        error: "",
      });
      if (fromBag) {
        showMoveToast(`已從「${fromBag.name}」移至「${activeBag.name}」`);
      }
      return;
    }

    // 尚未選擇 → 直接放進目前這個包
    if (row.itemId) {
      toggleItem(row.itemId, activeBag.localId);
      return;
    }
    patch({
      selections: [
        ...draft.selections,
        {
          localId: crypto.randomUUID(),
          itemId: null,
          customName: row.label,
          categoryId: row.categoryId,
          bagLocalId: activeBag.localId,
          note: row.note,
          tags: row.tags,
          quantity:
            row.defaultQty && row.defaultQty > 1
              ? row.defaultQty
              : defaultQuantityForItem(row.label, Number(draft.days) || 1),
        },
      ],
      error: "",
    });
  }

  function setSelectionQuantity(localId: string, nextQty: number) {
    const qty = clampQuantity(nextQty);
    patch({
      selections: draft.selections.map((sel) => (sel.localId === localId ? { ...sel, quantity: qty } : sel)),
      error: "",
    });
  }

  const emptyBags = useMemo(
    () => draft.bags.filter((bag) => (bagCountMap.get(bag.localId) ?? 0) === 0),
    [draft.bags, bagCountMap],
  );

  function goToNameStep() {
    patch({
      step: "name",
      name: draft.name || `${(draft.city || draft.location).trim()}${Number(draft.days)}日行李`,
      error: "",
    });
  }

  function nextBag() {
    if (draft.bags.length <= 1) return;
    const next = draft.bags[(activeBagIndex + 1) % draft.bags.length];
    if (next) setSelectedBagId(next.localId);
  }

  return (
    <div className="flex flex-col gap-3">
      {/* 0. 首次操作逐步說明卡（可勾選了解後不再顯示） */}
      {showGuide ? (
        <section
          className="rounded-2xl border border-[#cfe3d9] bg-[var(--accent-soft)]/55 p-3.5"
          aria-label="操作原理逐步說明"
          data-testid="items-onboarding-guide"
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-black text-[var(--accent-strong)]">
              3 步驟快速上手：一箱一箱輕鬆裝
            </p>
            <span className="rounded-full bg-white/80 px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
              新手導覽
            </span>
          </div>
          <ol className="mt-2.5 space-y-2 text-xs leading-5 text-[var(--ink)]">
            <li className="flex items-start gap-2">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-black text-white">
                1
              </span>
              <span>
                <strong>先看上方正在裝哪個包</strong>：直接勾選下方想放進這個包的物品，就會立刻裝進去。
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-black text-white">
                2
              </span>
              <span>
                <strong>切換分類或「✨ 特殊情境」</strong>：若有選海島、出差、自駕等情境，系統會獨立一區提醒必帶物品；找不到東西點「＋ 新增物品」。
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[10px] font-black text-white">
                3
              </span>
              <span>
                <strong>裝完切下一個包</strong>：點上方其他包包名稱或「下一個包」，逐一裝完就完成！
              </span>
            </li>
          </ol>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#cfe3d9] pt-2.5">
            <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-[var(--ink-soft)]">
              <input
                type="checkbox"
                data-testid="guide-dont-show-again"
                checked={dontShowAgain}
                onChange={(event) => setDontShowAgain(event.target.checked)}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <span>我了解了，之後不再顯示</span>
            </label>
            <button
              type="button"
              data-testid="guide-dismiss-btn"
              onClick={() => {
                if (dontShowAgain) setGuideDismissed(true);
                setGuideOpenOverride(false);
              }}
              className="wire-btn wire-btn-primary !min-h-[34px] !px-3.5 !text-xs"
            >
              開始裝箱
            </button>
          </div>
        </section>
      ) : null}

      {/* 1. 主提問卡：您想在「XXX」放什麼？ */}
      {activeBag ? (
        <section
          className="wire-card flex flex-col gap-3 !border-[var(--accent)]/60 !p-3.5"
          aria-label="目前裝箱目標"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]">
                <BagGlyph type={activeBag.type} color={activeBag.color} size={28} />
              </span>
              <div className="min-w-0">
                <h2 className="text-[15px] font-black leading-snug text-[var(--ink)]">
                  您想在「{activeBag.name}」放什麼？
                </h2>
                <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                  此包已放入 {bagCountMap.get(activeBag.localId) ?? 0} 件
                  {activeBagParent ? ` · 放在「${activeBagParent.name}」內` : ""}
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              {!showGuide ? (
                <button
                  type="button"
                  onClick={() => setGuideOpenOverride(true)}
                  className="rounded-lg px-2 py-1 text-[11px] font-bold text-[var(--ink-muted)] hover:bg-[var(--paper-subtle)] hover:text-[var(--accent)]"
                >
                  說明
                </button>
              ) : null}
              {draft.bags.length > 1 ? (
                <button
                  type="button"
                  onClick={nextBag}
                  className="inline-flex items-center gap-0.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[#d5ece2]"
                >
                  <span>下一個包</span>
                  <IconChevronRight size={13} />
                </button>
              ) : null}
            </div>
          </div>

          {/* 全部包包切換列 */}
          <div className="destination-picks" role="radiogroup" aria-label="切換要裝的包包">
            {draft.bags.map((bag) => {
              const active = bag.localId === activeBag.localId;
              const count = bagCountMap.get(bag.localId) ?? 0;
              return (
                <button
                  key={bag.localId}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setSelectedBagId(bag.localId)}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1.5 text-xs font-bold transition ${
                    active
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-white text-[var(--ink)]"
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full border border-black/15"
                    style={{ background: bag.color }}
                  />
                  <span className="max-w-[96px] truncate">{bag.name}</span>
                  <span
                    className={`tabular rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-[var(--paper-subtle)] text-[var(--ink-soft)]"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* 2. 搜尋 ＋ 新增物品按鈕 */}
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
          <span className="text-[var(--ink-soft)]">
            <IconSearch size={15} />
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜尋想放的物品…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
          />
        </label>
        <button
          type="button"
          data-testid="open-add-custom-item"
          onClick={() => {
            if (activeTab !== "special" && activeTab !== "all" && categories.some((c) => c.id === activeTab)) {
              patch({ customItemCategoryId: activeTab });
            }
            setCustomSheetOpen(true);
          }}
          className="wire-btn !min-h-[42px] shrink-0 gap-1 !px-3 !text-xs"
        >
          <IconPlus size={14} />
          <span>新增物品</span>
        </button>
      </div>

      {/* 3. 分類頁籤：特殊情境（若有）＋ 全部物品 ＋ 各分類 */}
      {!q ? (
        <div className="destination-picks" role="tablist" aria-label="物品分類">
          {specialRows.length > 0 ? (
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "special"}
              onClick={() => setActiveTab("special")}
              className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
                activeTab === "special"
                  ? "border-[#8a6508] bg-[#8a6508] text-white"
                  : "border-[#e6c98e] bg-[var(--gold-soft)] text-[var(--accent-gold)]"
              }`}
            >
              <span>✨ 特殊情境（{specialTypeLabels.slice(0, 2).join("・")}{specialTypeLabels.length > 2 ? "…" : ""}）</span>
              <span className="tabular text-[10.5px] opacity-85">
                {specialRows.filter((r) => r.selection).length}/{specialRows.length}
              </span>
            </button>
          ) : null}

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "all"}
            onClick={() => setActiveTab("all")}
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-extrabold transition ${
              activeTab === "all"
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
            }`}
          >
            <span>全部物品</span>
          </button>

          {categories.map((category) => {
            const list = allCategoryRowsMap.get(category.id) ?? [];
            const selectedCount = list.filter((row) => Boolean(row.selection)).length;
            const active = activeTab === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(category.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                <span>{category.name}</span>
                {selectedCount > 0 ? (
                  <span
                    className={`tabular rounded-full px-1.5 py-0.5 text-[10px] font-extrabold ${
                      active ? "bg-white/20 text-white" : "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                    }`}
                  >
                    {selectedCount}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}

      {/* 4. 物品清單區 */}
      <section className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
        {!q && activeTab === "special" && specialRows.length > 0 ? (
          <div className="border-b border-[#f0dfb9] bg-[var(--gold-soft)]/70 px-3.5 py-2 text-[11px] font-bold text-[var(--accent-gold)]">
            依你選的「{specialTypeLabels.join("、")}」額外整理的專屬物品，點選即可放進「{activeBag?.name}」
          </div>
        ) : null}

        {displayedRows.length > 0 ? (
          <ul className="divide-y divide-[var(--line-soft)] px-3">
            {displayedRows.map((row) => {
              const inActiveBag = Boolean(row.selection && activeBag && row.selection.bagLocalId === activeBag.localId);
              const inOtherBag = Boolean(row.selection && activeBag && row.selection.bagLocalId !== activeBag.localId);
              const assignedBag = row.selection
                ? draft.bags.find((bag) => bag.localId === row.selection?.bagLocalId) ?? null
                : null;
              const qty = clampQuantity(row.selection?.quantity ?? 1);
              const qtyOpen = Boolean(row.selection && qtyEditingSelectionId === row.selection.localId);
              return (
                <li
                  key={row.key}
                  className={`py-2.5 ${inOtherBag ? "-mx-3 bg-[var(--paper)]/75 px-3" : ""}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-bold text-[var(--ink)]">
                      <input
                        type="checkbox"
                        className={`h-4 w-4 shrink-0 rounded accent-[var(--accent)] ${inOtherBag ? "opacity-55" : ""}`}
                        data-testid={row.itemId ? `item-${row.itemId}` : undefined}
                        checked={inActiveBag}
                        onChange={() => handleRowToggle(row)}
                      />
                      <span className="min-w-0 flex-1">
                        <span className={`block truncate ${inOtherBag ? "text-[var(--ink-soft)]" : ""}`}>
                          {row.label}
                        </span>
                        {inOtherBag ? (
                          <span className="block text-[10.5px] font-semibold text-[var(--ink-muted)]">
                            點選可改移至此包
                          </span>
                        ) : null}
                        {q || activeTab === "special" || activeTab === "all" ? (
                          <span className="block text-[10.5px] font-medium text-[var(--ink-muted)]">
                            {row.categoryName}
                            {row.note ? ` · ${row.note}` : ""}
                          </span>
                        ) : null}
                      </span>
                    </label>

                    <div className="flex shrink-0 items-center gap-1.5">
                      {row.selection ? (
                        <button
                          type="button"
                          aria-label={`調整「${row.label}」數量`}
                          onClick={() => {
                            setQtyEditingSelectionId(qtyOpen ? null : row.selection!.localId);
                          }}
                          className={`tabular shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-extrabold transition ${
                            qty > 1
                              ? "bg-[var(--accent)] text-white"
                              : "bg-[var(--paper-subtle)] text-[var(--ink-muted)] hover:bg-[var(--accent-soft)] hover:text-[var(--accent-strong)]"
                          }`}
                        >
                          ×{qty}
                        </button>
                      ) : null}

                      {row.selection && assignedBag ? (
                        <button
                          type="button"
                          onClick={() => setRebindSelectionId(row.selection!.localId)}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                            inActiveBag
                              ? "border-[#cfe3d9] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                              : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                          }`}
                        >
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ background: assignedBag.color }}
                          />
                          <span className="max-w-[92px] truncate">
                            {inActiveBag ? assignedBag.name : `已在 ${assignedBag.name}`}
                          </span>
                          <IconChevronDown size={11} className="shrink-0 opacity-70" />
                        </button>
                      ) : null}
                    </div>
                  </div>

                  {qtyOpen && row.selection ? (
                    <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-1.5 pl-6">
                      <span className="text-xs font-bold text-[var(--ink-soft)]">攜帶數量</span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          aria-label="減少數量"
                          disabled={qty <= 1}
                          onClick={() => setSelectionQuantity(row.selection!.localId, qty - 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] transition hover:border-[var(--accent)] disabled:opacity-40"
                        >
                          −
                        </button>
                        <span className="tabular min-w-[24px] text-center text-sm font-black text-[var(--ink)]">
                          {qty}
                        </span>
                        <button
                          type="button"
                          aria-label="增加數量"
                          disabled={qty >= 99}
                          onClick={() => setSelectionQuantity(row.selection!.localId, qty + 1)}
                          className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] transition hover:border-[var(--accent)] disabled:opacity-40"
                        >
                          ＋
                        </button>
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="px-4 py-8 text-center text-xs font-semibold text-[var(--ink-muted)]">
            {q ? `找不到「${query}」，點右上角「＋ 新增物品」即可直接放進「${activeBag?.name}」` : "這個分類目前沒有物品"}
          </p>
        )}
      </section>

      {/* 5. 黏性底部下一步列 */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-[var(--line)] bg-white/95 px-4 py-3 backdrop-blur-md">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button
          type="button"
          className="wire-btn wire-btn-primary tabular flex-1"
          onClick={() => {
            if (emptyBags.length > 0) {
              setEmptyBagConfirmOpen(true);
              return;
            }
            goToNameStep();
          }}
        >
          下一步：命名（已選 {draft.selections.length} 項）
        </button>
      </div>

      {/* 換包 BottomSheet */}
      <BottomSheet
        open={Boolean(rebindSelection)}
        title={`把「${rebindLabel}」放到哪個包？`}
        onClose={() => setRebindSelectionId(null)}
      >
        {rebindSelection ? (
          <div className="flex flex-col gap-2">
            {draft.bags.map((bag) => {
              const current = rebindSelection.bagLocalId === bag.localId;
              const parentBag = bag.parentBagLocalId
                ? draft.bags.find((p) => p.localId === bag.parentBagLocalId)
                : null;
              return (
                <button
                  key={bag.localId}
                  type="button"
                  onClick={() => {
                    patch({
                      selections: draft.selections.map((sel) =>
                        sel.localId === rebindSelection.localId ? { ...sel, bagLocalId: bag.localId } : sel,
                      ),
                      error: "",
                    });
                    setRebindSelectionId(null);
                  }}
                  className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                    current
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                      : "border-[var(--line)] bg-white hover:border-[var(--accent)]"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2.5">
                    <BagGlyph type={bag.type} color={bag.color} size={24} />
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-extrabold text-[var(--ink)]">
                        {bag.name}
                      </span>
                      {parentBag ? (
                        <span className="block text-[11px] font-medium text-[var(--ink-soft)]">
                          放在「{parentBag.name}」內
                        </span>
                      ) : null}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-2">
                    <span className="tabular text-xs font-bold text-[var(--ink-muted)]">
                      {bagCountMap.get(bag.localId) ?? 0} 件
                    </span>
                    {current ? <IconCheck size={16} className="text-[var(--accent)]" /> : null}
                  </span>
                </button>
              );
            })}
          </div>
        ) : null}
      </BottomSheet>

      {/* 新增自訂物品／分類 BottomSheet */}
      <BottomSheet
        open={customSheetOpen}
        title={activeBag ? `新增物品放進「${activeBag.name}」` : "新增自訂物品"}
        onClose={() => setCustomSheetOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <form
            className="flex flex-col gap-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.customItemName.trim()) return;
              addCustom(activeBag?.localId ?? null);
              setCustomSheetOpen(false);
            }}
          >
            <label className="wire-field">
              物品名稱
              <input
                data-testid="field-custom-item"
                placeholder="例：隱形眼鏡日拋、頸枕、伴手禮清單"
                value={draft.customItemName}
                onChange={(event) => patch({ customItemName: event.target.value })}
                required
              />
            </label>
            <label className="wire-field">
              歸類於
              <select
                value={draft.customItemCategoryId}
                onChange={(event) => patch({ customItemCategoryId: event.target.value })}
              >
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="wire-btn wire-btn-primary w-full">
              <IconCheck size={15} />
              <span>{activeBag ? `加入並放進「${activeBag.name}」` : "加入清單"}</span>
            </button>
          </form>

          <form
            className="flex gap-2 border-t border-[var(--line-soft)] pt-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!draft.newCategoryName.trim()) return;
              addCategory();
              setCustomSheetOpen(false);
            }}
          >
            <input
              className="min-h-[42px] flex-1 rounded-xl border border-[var(--line)] bg-white px-3 text-sm"
              placeholder="新增自訂分類名稱…"
              value={draft.newCategoryName}
              onChange={(event) => patch({ newCategoryName: event.target.value })}
            />
            <button type="submit" className="wire-btn shrink-0 !text-xs">
              加入分類
            </button>
          </form>
        </div>
      </BottomSheet>
      {/* 尚有空包包（0 件）提醒 BottomSheet */}
      <BottomSheet
        open={emptyBagConfirmOpen}
        title="還有包包是空的喔！"
        onClose={() => setEmptyBagConfirmOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-6 text-[var(--ink-soft)]">
            以下包包目前還沒有放入任何物品（0 件）：
          </p>
          <div className="flex flex-wrap gap-1.5">
            {emptyBags.map((bag) => (
              <span
                key={bag.localId}
                className="inline-flex items-center gap-1.5 rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-xs font-extrabold text-[var(--ink)]"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: bag.color }}
                />
                <span>{bag.name}</span>
              </span>
            ))}
          </div>
          <p className="text-xs leading-5 text-[var(--ink-muted)]">
            要返回幫它們放東西，還是先直接進入下一步？（之後到清單頁也都能隨時補放）
          </p>
          <div className="mt-1 flex gap-2">
            <button
              type="button"
              className="wire-btn flex-1"
              onClick={() => {
                setEmptyBagConfirmOpen(false);
                goToNameStep();
              }}
            >
              仍要繼續下一步
            </button>
            <button
              type="button"
              className="wire-btn wire-btn-primary flex-1"
              onClick={() => {
                if (emptyBags[0]) setSelectedBagId(emptyBags[0].localId);
                setEmptyBagConfirmOpen(false);
              }}
            >
              返回裝入物品
            </button>
          </div>
        </div>
      </BottomSheet>

      <ToastBar message={moveToast} />
    </div>
  );
}
