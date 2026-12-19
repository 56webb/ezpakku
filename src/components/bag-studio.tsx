"use client";

import { useState } from "react";
import { useBagTypeCatalog } from "@/hooks/use-bag-type-catalog";
import type { BagTypeCatalogEntry } from "@/lib/bag-type-catalog";
import {
  BAG_COLORS,
  BAG_TYPES,
  OVERSIZE_SUITCASE_SIZES,
  SUITCASE_SIZES,
  SUITCASE_STYLES,
  type BagZone,
  type SuitcaseStyleId,
} from "@/lib/constants";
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

/** 小包分類皆可設為包中包；「電子檔」虛擬包不可設為包中包 */
export function isSmallBagType(type: BagType): boolean {
  if (type === "digital_docs") return false;
  return zoneOfBagType(type) !== "checked";
}

/**
 * 航空行李配置台：
 * 1. 上方顯示已配置行李，點擊任一包包直接在正下方展開編輯卡（改名、10 色純色球、變更放置位置、移除）
 * 2. 下方分「大箱」與「小包」兩頁籤，點任一款即彈出 BottomSheet 命名＋選色＋包中包設定＋加入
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
  onAddBag: (bag: {
    name: string;
    type: BagType;
    color: string;
    parentBagLocalId: string | null;
    includeAirtag?: boolean;
  }) => void;
  onSelectEdit: (localId: string | null) => void;
  onUpdateBag: (
    localId: string,
    patch: { name: string; color: string; parentBagLocalId: string | null },
  ) => void;
  onRequestRemoveBag: (localId: string) => void;
}) {
  const { largeBags, smallBags } = useBagTypeCatalog();
  const [catalogTab, setCatalogTab] = useState<"large" | "small">("large");

  // 新增包包 BottomSheet 狀態
  const [addingType, setAddingType] = useState<BagType | null>(null);
  const [addingTitle, setAddingTitle] = useState<string>("");
  const [addName, setAddName] = useState("");
  const [addSize, setAddSize] = useState<string>("28吋");
  const [addSuitcaseStyle, setAddSuitcaseStyle] = useState<SuitcaseStyleId>("standard");
  const [addColor, setAddColor] = useState<string>(BAG_COLORS[0]);
  const [addParentId, setAddParentId] = useState<string | null>(null);
  const [addAirtag, setAddAirtag] = useState(false);

  // 就地編輯狀態
  const editingBag = editingBagId ? bags.find((b) => b.localId === editingBagId) ?? null : null;
  const [editName, setEditName] = useState("");
  const [editColor, setEditColor] = useState<string>(BAG_COLORS[0]);
  const [editParentId, setEditParentId] = useState<string | null>(null);

  // 所有「大箱」與「獨立隨身的小包」皆可作為母包（排除電子檔與已有母包的子包，避免三層套娃）
  const eligibleParentBags = bags.filter((bag) => !bag.parentBagLocalId && bag.type !== "digital_docs");
  const checkedBags = bags.filter((bag) => zoneOfBagType(bag.type) === "checked");
  const carryonStandaloneBags = bags.filter(
    (bag) => bag.type !== "digital_docs" && zoneOfBagType(bag.type) !== "checked" && !bag.parentBagLocalId,
  );
  const digitalBags = bags.filter((bag) => bag.type === "digital_docs");
  const childBagsOf = (parentId: string) => bags.filter((bag) => bag.parentBagLocalId === parentId);

  const counts = new Map<BagType, number>();
  for (const bag of bags) counts.set(bag.type, (counts.get(bag.type) ?? 0) + 1);

  function formatSuitcaseName(size: string, styleId: SuitcaseStyleId): string {
    const suffix = SUITCASE_STYLES.find((s) => s.id === styleId)?.suffix ?? "行李箱";
    return `${size}${suffix}`;
  }

  function isDefaultSuitcaseName(name: string): boolean {
    const trimmed = name.trim();
    if (!trimmed || trimmed === "行李箱") return true;
    return SUITCASE_SIZES.some((s) =>
      SUITCASE_STYLES.some((st) => trimmed === `${s}${st.suffix}`),
    );
  }

  function openAddSheet(entry: BagTypeCatalogEntry) {
    setAddingType(entry.bagType);
    setAddingTitle(entry.label);
    if (entry.bagType === "suitcase" && entry.label === "行李箱") {
      const defaultSize = "28吋";
      setAddSize(defaultSize);
      setAddSuitcaseStyle("standard");
      setAddName(formatSuitcaseName(defaultSize, "standard"));
    } else {
      setAddName(entry.label || bagLabel(entry.bagType));
    }
    setAddColor(BAG_COLORS[bags.length % BAG_COLORS.length]);
    setAddParentId(entry.zone === "organizer" ? (eligibleParentBags[0]?.localId ?? null) : null);
    setAddAirtag(false);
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

  function renderBagChip(bag: StudioBag) {
    const active = bag.localId === editingBagId;
    return (
      <button
        key={bag.localId}
        type="button"
        data-testid={`owned-${bag.type}`}
        aria-pressed={active}
        onClick={() => startEdit(bag)}
        className={`flex items-center gap-2 rounded-2xl border bg-white px-2.5 py-2 text-left transition ${
          active
            ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
            : "border-[var(--line)] hover:border-[#bcc9d0]"
        }`}
      >
        <BagGlyph type={bag.type} color={bag.color} size={24} />
        <div className="min-w-0">
          <p className="max-w-[128px] truncate text-xs font-extrabold text-[var(--ink)]">{bag.name}</p>
          <p className="text-[10px] font-semibold text-[var(--ink-muted)]">點擊編輯</p>
        </div>
      </button>
    );
  }

  /** 母包與包中包合而為一成同一個圓角按鈕島：母包在左、多個包中包在右由上至下垂直排列 */
  function renderBagGroup(bag: StudioBag) {
    const children = childBagsOf(bag.localId);
    if (children.length === 0) return renderBagChip(bag);
    const parentActive = bag.localId === editingBagId;
    const anyActive = parentActive || children.some((c) => c.localId === editingBagId);
    return (
      <div
        key={bag.localId}
        className={`inline-flex max-w-full items-stretch overflow-hidden rounded-2xl border bg-white transition ${
          anyActive
            ? "border-[var(--accent)] shadow-sm"
            : "border-[var(--line)] hover:border-[#bcc9d0]"
        }`}
      >
        {/* 左側：母包 */}
        <button
          type="button"
          data-testid={`owned-${bag.type}`}
          aria-pressed={parentActive}
          onClick={() => startEdit(bag)}
          className={`flex items-center gap-2 px-3 py-2 text-left transition ${
            parentActive ? "bg-[var(--accent-soft)]" : "bg-white hover:bg-[var(--paper)]/60"
          }`}
        >
          <BagGlyph type={bag.type} color={bag.color} size={24} />
          <div className="min-w-0">
            <p className="max-w-[116px] truncate text-xs font-extrabold text-[var(--ink)]">{bag.name}</p>
            <p className="text-[10px] font-semibold text-[var(--ink-muted)]">點擊編輯</p>
          </div>
        </button>

        {/* 右側：包中包列表（由上至下垂直排列） */}
        <div className="flex min-w-0 flex-col divide-y divide-[var(--line-soft)] border-l border-dashed border-[var(--line)] bg-[var(--paper)]/75">
          {children.map((child) => {
            const childActive = child.localId === editingBagId;
            return (
              <button
                key={child.localId}
                type="button"
                data-testid={`owned-${child.type}`}
                aria-pressed={childActive}
                onClick={() => startEdit(child)}
                className={`flex items-center gap-1.5 px-2.5 py-1.5 text-left transition ${
                  childActive ? "bg-[var(--accent-soft)]" : "hover:bg-white"
                }`}
              >
                <BagGlyph type={child.type} color={child.color} size={18} />
                <span className="max-w-[112px] truncate text-[11.5px] font-extrabold text-[var(--ink)]">
                  {child.name}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const visibleCatalog = catalogTab === "large" ? largeBags : smallBags;

  return (
    <div className="flex flex-col gap-3" data-testid="bag-studio">
      {/* 上方：已配置行李藍圖 */}
      <section className="wire-card flex flex-col gap-3" aria-label="已配置行李" data-testid="owned-bags">
        <div className="flex items-center justify-between gap-2 border-b border-dashed border-[var(--line)] pb-2.5">
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-[var(--ink)]">行李配置</p>
            {locationSummary ? (
              <p className="mt-0.5 truncate text-xs font-semibold text-[var(--ink-soft)]">{locationSummary}</p>
            ) : null}
          </div>
          <span className="tabular shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)]">
            共 {bags.length} 包
          </span>
        </div>

        {/* 大型託運區 */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--ink)]">大型託運</span>
            <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">大瓶液體・剪刀・主力衣物</span>
          </div>
          <div className="blueprint-grid flex min-h-[60px] flex-wrap items-start gap-2 rounded-xl border border-[var(--line)] p-2.5">
            {checkedBags.length > 0 ? (
              checkedBags.map(renderBagGroup)
            ) : (
              <p className="m-auto text-center text-xs font-medium text-[var(--ink-muted)]">
                點下方大箱圖示加入（輕裝可略過）
              </p>
            )}
          </div>
        </div>

        {/* 小型隨身區（含獨立隨身收納包） */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-[var(--accent-strong)]">小型隨身</span>
            <span className="text-[10.5px] font-semibold text-[var(--warn)]">行動電源・鋰電池・證件</span>
          </div>
          <div className="blueprint-grid flex min-h-[60px] flex-wrap items-start gap-2 rounded-xl border border-[#cfe3d9] p-2.5">
            {carryonStandaloneBags.length > 0 ? (
              carryonStandaloneBags.map(renderBagGroup)
            ) : (
              <p className="m-auto text-center text-xs font-medium text-[var(--ink-muted)]">
                點下方小包圖示加入（建議至少 1 個放證件與 3C）
              </p>
            )}
          </div>
        </div>

        {/* 電子檔專屬區（出國預設內建、不可刪除，放手機截圖、QR Code 與電子憑證） */}
        {digitalBags.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-[#1B5E99]">電子檔</span>
              <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">機票・住宿・簽證 QR Code</span>
            </div>
            <div className="flex min-h-[52px] flex-wrap items-center justify-between gap-2 rounded-xl border border-[#d6e4f0] bg-[#f4f8fc] px-3 py-2">
              {digitalBags.map((bag) => (
                <div key={bag.localId} className="flex w-full items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <BagGlyph type="digital_docs" color={bag.color} size={24} />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-extrabold text-[var(--ink)]">{bag.name}</p>
                      <p className="text-[10.5px] font-medium text-[var(--ink-soft)]">
                        出國預設內建・存於手機截圖或相簿
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-extrabold text-[#1B5E99]">
                    必備
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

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
                parentBagLocalId:
                  isSmallBagType(editingBag.type) && childBagsOf(editingBag.localId).length === 0
                    ? editParentId
                    : null,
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

            {isSmallBagType(editingBag.type) ? (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-[var(--ink-soft)]">放在哪裡？（包中包設定）</p>
                {childBagsOf(editingBag.localId).length > 0 ? (
                  <p className="text-[11px] font-medium text-[var(--ink-muted)]">
                    此包內已裝有包中包，無法再放入其他包包（避免三層巢狀）。
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {eligibleParentBags
                      .filter((parent) => parent.localId !== editingBag.localId)
                      .map((parent) => {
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
                )}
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

      {/* 下方：大箱 / 小包兩分頁，點任一款彈出抽屜加入 */}
      <section className="wire-card flex flex-col gap-3" aria-label="選擇包包種類">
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
            大箱（{largeBags.length}）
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
            小包（{smallBags.length}）
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {visibleCatalog.map((entry) => {
            const count = counts.get(entry.bagType) ?? 0;
            return (
              <button
                key={entry.id}
                type="button"
                data-testid={`pick-bag-${entry.bagType}`}
                onClick={() => openAddSheet(entry)}
                className="relative flex flex-col items-center gap-1 rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-2 py-3 text-center transition hover:border-[var(--accent)] hover:bg-white"
              >
                {count > 0 ? (
                  <span className="tabular absolute right-1.5 top-1.5 rounded-full bg-[var(--accent)] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                    ×{count}
                  </span>
                ) : null}
                <BagGlyph type={entry.bagType} color={BAG_COLORS[0]} size={30} />
                <span className="text-xs font-extrabold leading-tight text-[var(--ink)]">{entry.label}</span>
                <span className="line-clamp-1 text-[10px] font-medium text-[var(--ink-muted)]">
                  {entry.hint}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 點選包包後彈出的加入抽屜（命名＋10色純色球＋包中包放置位置＋加入） */}
      <BottomSheet
        open={Boolean(addingType)}
        title={addingType ? `加入「${addingTitle || bagLabel(addingType)}」` : "加入包包"}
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
                parentBagLocalId: isSmallBagType(addingType) ? addParentId : null,
                includeAirtag: addAirtag,
              });
              setAddingType(null);
            }}
          >
            {addingType === "suitcase" ? (
              <div className="flex flex-col gap-3">
                <div className="space-y-1.5">
                  <p className="text-xs font-extrabold text-[var(--ink)]">選擇尺寸</p>
                  <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="行李箱尺寸">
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
                            if (isDefaultSuitcaseName(addName)) {
                              setAddName(formatSuitcaseName(size, addSuitcaseStyle));
                            }
                          }}
                          className={`min-w-[54px] flex-1 rounded-xl border px-2 py-2 text-xs font-extrabold transition ${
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

                <div className="space-y-1.5">
                  <p className="text-xs font-extrabold text-[var(--ink)]">箱型款式</p>
                  <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="行李箱箱型">
                    {SUITCASE_STYLES.map((style) => {
                      const active = addSuitcaseStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => {
                            setAddSuitcaseStyle(style.id);
                            if (isDefaultSuitcaseName(addName)) {
                              setAddName(formatSuitcaseName(addSize, style.id));
                            }
                          }}
                          className={`rounded-xl border py-2 text-xs font-extrabold transition ${
                            active
                              ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                              : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[#bcc9d0]"
                          }`}
                        >
                          {style.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {OVERSIZE_SUITCASE_SIZES.has(addSize) || addSuitcaseStyle === "trunk" ? (
                  <div className="rounded-xl border border-[#e8d9b8] bg-[var(--gold-soft)]/65 px-3 py-2.5 text-[11.5px] leading-5 text-[var(--ink)]">
                    <p className="font-extrabold text-[var(--accent-gold)]">全球託運與寄放小提醒</p>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4">
                      {OVERSIZE_SUITCASE_SIZES.has(addSize) ? (
                        <li>
                          全球多數航空免費託運上限為三邊和 158cm（單件多限 23kg），超過可能加收超規費；搭歐洲火車或日本新幹線（超過 160cm 須事前預約特大行李席）請先確認行李區規定。
                        </li>
                      ) : null}
                      {addSuitcaseStyle === "trunk" ? (
                        <li>
                          胖胖箱箱體較厚，各國車站投幣式寄物櫃常無法放入，若需中途寄放建議先查人工寄物處。
                        </li>
                      ) : null}
                    </ul>
                  </div>
                ) : null}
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

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2.5">
              <input
                type="checkbox"
                checked={addAirtag}
                onChange={(event) => setAddAirtag(event.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-extrabold text-[var(--ink)]">
                  這咖包包要放入 AirTag
                </span>
                <span className="mt-0.5 block text-[11px] leading-4 text-[var(--ink-soft)]">
                  打勾後自動幫你加進清單；AirTag 為 CR2032 鈕扣電池，全球航空皆可託運或隨身。
                </span>
              </span>
            </label>

            {isSmallBagType(addingType) ? (
              <div className="space-y-2">
                <p className="text-xs font-extrabold text-[var(--ink)]">要當作包中包放在哪裡？</p>
                <div className="flex flex-wrap gap-2">
                  {eligibleParentBags.map((parent) => {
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
                  放進大包後，這個包中包收完就能直接在大包清單中打勾確認已塞入。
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
