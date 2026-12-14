"use client";

import { useState } from "react";
import { BAG_COLORS, BAG_TYPES, SUITCASE_SIZES, type BagZone } from "@/lib/constants";
import type { BagType } from "@/lib/types";
import { IconCheck, IconPlus, IconTrash } from "@/components/icons";
import { BagColorPicker, BagGlyph, BottomSheet, bagLabel } from "@/components/ui";

export type StudioBag = {
  localId: string;
  name: string;
  type: BagType;
  color: string;
  parentBagLocalId?: string | null;
};

export function zoneOfBagType(type: BagType): BagZone {
  if (type === "gear_bag") return "checked";
  if (type === "tote") return "carryon";
  if (type === "packing_cube") return "organizer";
  return BAG_TYPES.find((entry) => entry.id === type)?.zone ?? "organizer";
}

export function isOrganizerBagType(type: BagType): boolean {
  return zoneOfBagType(type) === "organizer";
}

const LARGE_BAG_TYPES = BAG_TYPES.filter((entry) => entry.zone === "checked");
const SMALL_BAG_TYPES = BAG_TYPES.filter((entry) => entry.zone !== "checked");

/**
 * 航空行李配置台：
 * 1. 上方顯示已配置行李，點擊任一包包直接在正下方展開編輯卡（改名、10 色純色球、變更放置位置、移除）
 * 2. 下方分「主力箱包（預設）」與「袋中袋／收納」兩頁籤，點任一款即彈出 BottomSheet 命名＋選色＋加入
 */
export function BagStudio({
  bags,
  editingBagId,
  locationSummary,
  onAddBag,
  onSelectEdit,
  onUpdateBag,
  onRequestRemoveBag,
}: {
  bags: StudioBag[];
  editingBagId: string | null;
  locationSummary?: string;
  onAddBag: (bag: { name: string; type: BagType; color: string; parentBagLocalId: string | null }) => void;
  onSelectEdit: (localId: string | null) => void;
  onUpdateBag: (
    localId: string,
    patch: { name: string; color: string; parentBagLocalId: string | null },
  ) => void;
  onRequestRemoveBag: (localId: string) => void;
}) {
  const [catalogTab, setCatalogTab] = useState<"large" | "small">("large");

  // 新增包包 BottomSheet 狀態
  const [addingType, setAddingType] = useState<BagType | null>(null);
  const [addName, setAddName] = useState("");
  const [addSize, setAddSize] = useState<string>(SUITCASE_SIZES[2]);
  const [addColor, setAddColor] = useState<string>(BAG_COLORS[0]);
  const [addParentId, setAddParentId] = useState<string | null>(null);

  // 就地編輯狀態
  const editingBag = editingBagId ? bags.find((b) => b.localId === editingBagId) ?? null : null;
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<string>(BAG_COLORS[0]);
  const [editParentId, setEditParentId] = useState<string | null>(null);

  const primaryBags = bags.filter((bag) => !isOrganizerBagType(bag.type));
  const checkedBags = bags.filter((bag) => zoneOfBagType(bag.type) === "checked");
  const carryonStandaloneBags = bags.filter(
    (bag) => zoneOfBagType(bag.type) === "carryon" || (isOrganizerBagType(bag.type) && !bag.parentBagLocalId),
  );
  const childBagsOf = (parentId: string) => bags.filter((bag) => bag.parentBagLocalId === parentId);

  const counts = new Map<BagType, number>();
  for (const bag of bags) counts.set(bag.type, (counts.get(bag.type) ?? 0) + 1);

  function openAddSheet(type: BagType) {
    setAddingType(type);
    if (type === "suitcase") {
      const defaultSize = SUITCASE_SIZES[2];
      setAddSize(defaultSize);
      setAddName(`${defaultSize}行李箱`);
    } else {
      setAddName(bagLabel(type));
    }
    setAddColor(BAG_COLORS[bags.length % BAG_COLORS.length]);
    // 袋中袋若已有主力包，預設帶入第一個主力包，也可改選「獨立隨身攜帶」
    setAddParentId(isOrganizerBagType(type) ? (primaryBags[0]?.localId ?? null) : null);
  }

  function startEdit(bag: StudioBag) {
    if (editingBagId === bag.localId) {
      onSelectEdit(null);
      return;
    }
    setEditName(bag.name);
    setEditColor(bag.color);
    setEditParentId(bag.parentBagLocalId ?? null);
    onSelectEdit(bag.localId);
  }

  function renderBagChip(bag: StudioBag, nested = false) {
    const active = bag.localId === editingBagId;
    return (
      <button
        key={bag.localId}
        type="button"
        data-testid={`owned-${bag.type}`}
        aria-pressed={active}
        onClick={() => startEdit(bag)}
        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
          nested ? "bg-[var(--paper)]/90 py-1.5" : "bg-white"
        } ${
          active
            ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
            : "border-[var(--line)] hover:border-[#bcc9d0]"
        }`}
      >
        <BagGlyph type={bag.type} color={bag.color} size={nested ? 20 : 24} />
        <div className="min-w-0">
          <p className="max-w-[128px] truncate text-xs font-extrabold text-[var(--ink)]">
            {nested ? `↳ ${bag.name}` : bag.name}
          </p>
          <p className="text-[10px] font-semibold text-[var(--ink-muted)]">點擊編輯</p>
        </div>
      </button>
    );
  }

  function renderBagGroup(bag: StudioBag) {
    const children = childBagsOf(bag.localId);
    if (children.length === 0) return renderBagChip(bag);
    return (
      <div key={bag.localId} className="flex flex-col gap-1.5">
        {renderBagChip(bag)}
        <div className="flex flex-wrap gap-1.5 pl-3">
          {children.map((child) => renderBagChip(child, true))}
        </div>
      </div>
    );
  }

  const visibleCatalog = catalogTab === "large" ? LARGE_BAG_TYPES : SMALL_BAG_TYPES;

  return (
    <div className="flex flex-col gap-3" data-testid="bag-studio">
      {/* 上方：已配置行李藍圖 */}
      <section className="wire-card flex flex-col gap-3" aria-label="已配置行李" data-testid="owned-bags">
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--line)] pb-2.5">
          <div className="min-w-0">
            <p className="text-[10.5px] font-extrabold tracking-[0.14em] text-[var(--ink-soft)]">
              LUGGAGE CONFIGURATION
            </p>
            {locationSummary ? (
              <p className="mt-0.5 truncate text-xs font-bold text-[var(--ink)]">{locationSummary}</p>
            ) : null}
          </div>
          <span className="tabular shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)]">
            共 {bags.length} 包
          </span>
        </div>

        {/* 大型託運區 CHECKED */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-[var(--ink)]">
              CHECKED · 大型託運
            </span>
            <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">大瓶液體・剪刀・主力衣物</span>
          </div>
          <div className="blueprint-grid flex min-h-[60px] flex-wrap items-start gap-2 rounded-xl border border-[var(--line)] p-2.5">
            {checkedBags.length > 0 ? (
              checkedBags.map(renderBagGroup)
            ) : (
              <p className="m-auto text-xs font-medium text-[var(--ink-muted)]">
                尚未配置大型託運行李（輕裝出遊可略過）
              </p>
            )}
          </div>
        </div>

        {/* 小型隨身區 CARRY-ON（含獨立隨身收納包） */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-[var(--accent-strong)]">
              CARRY-ON · 小型隨身
            </span>
            <span className="text-[10.5px] font-semibold text-[var(--warn)]">行動電源・鋰電池・證件</span>
          </div>
          <div className="blueprint-grid flex min-h-[60px] flex-wrap items-start gap-2 rounded-xl border border-[#cfe3d9] p-2.5">
            {carryonStandaloneBags.length > 0 ? (
              carryonStandaloneBags.map(renderBagGroup)
            ) : (
              <p className="m-auto text-xs font-medium text-[var(--ink-muted)]">
                建議至少配置 1 個小型隨身包放證件與 3C
              </p>
            )}
          </div>
        </div>

        {/* 編輯區：直接展開在所選包包區正下方 */}
        {editingBag ? (
          <form
            className="flex flex-col gap-3 rounded-2xl border border-[var(--accent)] bg-[var(--paper)] p-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              if (!editName.trim()) return;
              onUpdateBag(editingBag.localId, {
                name: editName.trim(),
                color: editColor,
                parentBagLocalId: isOrganizerBagType(editingBag.type) ? editParentId : null,
              });
            }}
          >
            <div className="flex items-center justify-between">
              <p className="text-xs font-extrabold text-[var(--accent-strong)]">
                編輯「{editingBag.name}」
              </p>
              <button
                type="button"
                className="text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)]"
                onClick={() => onSelectEdit(null)}
              >
                收合
              </button>
            </div>

            <label className="wire-field">
              包包名稱
              <input
                data-testid="field-bag-name"
                value={editName}
                onChange={(event) => setEditName(event.target.value)}
                required
              />
            </label>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--ink-soft)]">配色</p>
              <BagColorPicker value={editColor} onChange={setEditColor} />
            </div>

            {isOrganizerBagType(editingBag.type) ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[var(--ink-soft)]">放在哪裡？</p>
                <div className="flex flex-wrap gap-1.5">
                  {primaryBags.map((parent) => {
                    const chosen = editParentId === parent.localId;
                    return (
                      <button
                        key={parent.localId}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => setEditParentId(parent.localId)}
                        className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          chosen
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line)] bg-white text-[var(--ink)]"
                        }`}
                      >
                        {chosen ? <IconCheck size={12} /> : null}
                        <span>放進「{parent.name}」</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={editParentId === null}
                    onClick={() => setEditParentId(null)}
                    className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      editParentId === null
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line)] bg-white text-[var(--ink)]"
                    }`}
                  >
                    {editParentId === null ? <IconCheck size={12} /> : null}
                    <span>獨立隨身攜帶</span>
                  </button>
                </div>
              </div>
            ) : null}

            <div className="flex gap-2 pt-0.5">
              <button
                type="button"
                className="wire-btn wire-btn-danger"
                onClick={() => onRequestRemoveBag(editingBag.localId)}
              >
                <IconTrash size={15} />
                <span>移除</span>
              </button>
              <button type="submit" className="wire-btn wire-btn-primary flex-1">
                儲存變更
              </button>
            </div>
          </form>
        ) : null}
      </section>

      {/* 下方：主力箱包 / 袋中袋兩分頁，點任一款彈出抽屜加入 */}
      <section className="wire-card flex flex-col gap-3" aria-label="選擇包包種類">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[var(--ink)]">新增包包</span>
          <span className="text-[11px] font-semibold text-[var(--ink-soft)]">點選包款立即設定並加入</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[var(--paper-subtle)] p-1">
          <button
            type="button"
            onClick={() => setCatalogTab("large")}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              catalogTab === "large"
                ? "bg-[var(--ink)] text-white shadow-xs"
                : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            大箱（{LARGE_BAG_TYPES.length}）
          </button>
          <button
            type="button"
            onClick={() => setCatalogTab("small")}
            className={`rounded-lg py-2 text-xs font-extrabold transition ${
              catalogTab === "small"
                ? "bg-[var(--ink)] text-white shadow-xs"
                : "text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            小包（{SMALL_BAG_TYPES.length}）
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {visibleCatalog.map((entry) => {
            const count = counts.get(entry.id) ?? 0;
            return (
              <button
                key={entry.id}
                type="button"
                data-testid={`pick-bag-${entry.id}`}
                onClick={() => openAddSheet(entry.id)}
                className="relative flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-2 py-3 text-center transition hover:border-[var(--accent)] hover:bg-white"
              >
                {count > 0 ? (
                  <span className="tabular absolute right-1.5 top-1.5 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    ×{count}
                  </span>
                ) : null}
                <BagGlyph type={entry.id} color={BAG_COLORS[0]} size={30} />
                <span className="text-xs font-extrabold leading-tight text-[var(--ink)]">{entry.label}</span>
                <span className="line-clamp-1 text-[10px] font-medium text-[var(--ink-muted)]">
                  {entry.hint}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 點選包包後彈出的加入抽屜（命名＋10色純色球＋袋中袋放置位置＋加入） */}
      <BottomSheet
        open={Boolean(addingType)}
        title={addingType ? `加入「${bagLabel(addingType)}」` : "加入包包"}
        onClose={() => setAddingType(null)}
      >
        {addingType ? (
          <form
            className="flex flex-col gap-3.5"
            onSubmit={(event) => {
              event.preventDefault();
              const trimmed = addName.trim() || bagLabel(addingType);
              onAddBag({
                name: trimmed,
                type: addingType,
                color: addColor,
                parentBagLocalId: isOrganizerBagType(addingType) ? addParentId : null,
              });
              setAddingType(null);
            }}
          >
            {addingType === "suitcase" ? (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[var(--ink)]">選擇尺寸</p>
                <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="行李箱尺寸">
                  {SUITCASE_SIZES.map((size) => {
                    const active = addSize === size;
                    return (
                      <button
                        key={size}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => {
                          setAddSize(size);
                          const isDefaultLike =
                            !addName.trim() ||
                            addName.trim() === "行李箱" ||
                            SUITCASE_SIZES.some((s) => addName.trim() === `${s}行李箱`);
                          if (isDefaultLike) {
                            setAddName(`${size}行李箱`);
                          }
                        }}
                        className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#bcc9d0]"
                        }`}
                      >
                        {size}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            <div className="flex items-center gap-3 rounded-xl bg-[var(--paper)] px-3 py-2.5">
              <BagGlyph type={addingType} color={addColor} size={36} />
              <label className="wire-field flex-1">
                包包名稱
                <input
                  data-testid="add-bag-name"
                  value={addName}
                  onChange={(event) => setAddName(event.target.value)}
                  placeholder={bagLabel(addingType)}
                  required
                />
              </label>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-extrabold text-[var(--ink)]">選擇顏色</p>
              <BagColorPicker value={addColor} onChange={setAddColor} />
            </div>

            {isOrganizerBagType(addingType) ? (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[var(--ink)]">這個袋中袋要放在哪裡？</p>
                <div className="flex flex-wrap gap-2">
                  {primaryBags.map((parent) => {
                    const chosen = addParentId === parent.localId;
                    return (
                      <button
                        key={parent.localId}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => setAddParentId(parent.localId)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                          chosen
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
                        }`}
                      >
                        {chosen ? <IconCheck size={12} /> : null}
                        <span>放進「{parent.name}」</span>
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    aria-pressed={addParentId === null}
                    onClick={() => setAddParentId(null)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      addParentId === null
                        ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)]"
                    }`}
                  >
                    {addParentId === null ? <IconCheck size={12} /> : null}
                    <span>獨立隨身攜帶</span>
                  </button>
                </div>
                <p className="text-[11px] leading-4 text-[var(--ink-muted)]">
                  放進大包後，這個袋中袋會在清單中與大包同層顯示，且待裡面的物品全部打包完畢後，就能在大包清單中打勾確認已塞入。
                </p>
              </div>
            ) : null}

            <button
              type="submit"
              data-testid="wear-add-bag"
              className="wire-btn wire-btn-primary w-full"
            >
              <IconPlus size={16} />
              <span>加入「{addName.trim() || bagLabel(addingType)}」</span>
            </button>
          </form>
        ) : null}
      </BottomSheet>
    </div>
  );
}
