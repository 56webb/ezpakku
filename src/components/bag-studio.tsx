"use client";

import { useState } from "react";
import { BAG_TYPES, BAG_ZONES, type BagZone } from "@/lib/constants";
import type { BagType } from "@/lib/types";
import { IconPlus } from "@/components/icons";
import { BagColorPicker, BagGlyph, bagLabel } from "@/components/ui";

export type StudioBag = {
  localId: string;
  name: string;
  type: BagType;
  color: string;
};

function zoneOfBagType(type: BagType): BagZone {
  return BAG_TYPES.find((entry) => entry.id === type)?.zone ?? "organizer";
}

/**
 * 2C 無人物・航空行李配置台（4A 徹底去 RO 化）
 * 依「托運主力 / 隨身登機 / 袋中袋收納」視覺化分區，全套 16 款現代包包可自選並支援 6 色換色
 */
export function BagStudio({
  bags,
  bagType,
  bagColor,
  editingBagId,
  locationSummary,
  onSelectType,
  onSelectColor,
  onAdd,
  onWear,
}: {
  bags: StudioBag[];
  bagType: BagType;
  bagColor: string;
  editingBagId: string | null;
  locationSummary?: string;
  onSelectType: (type: BagType) => void;
  onSelectColor: (hex: string) => void;
  onAdd: () => void;
  onWear: (localId: string) => void;
}) {
  const [zoneTab, setZoneTab] = useState<"all" | BagZone>("all");

  const counts = new Map<BagType, number>();
  for (const bag of bags) counts.set(bag.type, (counts.get(bag.type) ?? 0) + 1);

  const checkedBags = bags.filter((bag) => zoneOfBagType(bag.type) === "checked");
  const carryonBags = bags.filter((bag) => zoneOfBagType(bag.type) === "carryon");
  const organizerBags = bags.filter((bag) => zoneOfBagType(bag.type) === "organizer");

  const visibleCatalog =
    zoneTab === "all" ? BAG_TYPES : BAG_TYPES.filter((entry) => entry.zone === zoneTab);

  function renderBagChip(bag: StudioBag) {
    const active = bag.localId === editingBagId;
    return (
      <button
        key={bag.localId}
        type="button"
        data-testid={`owned-${bag.type}`}
        aria-pressed={active}
        onClick={() => onWear(bag.localId)}
        className={`flex items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
          active
            ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
            : "border-[var(--line)] bg-white hover:border-[#bcc9d0]"
        }`}
      >
        <BagGlyph type={bag.type} color={bag.color} size={24} />
        <div className="min-w-0">
          <p className="max-w-[116px] truncate text-xs font-extrabold text-[var(--ink)]">{bag.name}</p>
          <p className="text-[10px] font-semibold text-[var(--ink-muted)]">點擊編輯</p>
        </div>
      </button>
    );
  }

  return (
    <div className="flex flex-col gap-3" data-testid="bag-studio">
      {/* 航空行李配置藍圖（Checked / Carry-on / Organizer） */}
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
            {checkedBags.length} 托運 · {carryonBags.length + organizerBags.length} 隨身／收納
          </span>
        </div>

        {/* 托運區 CHECKED */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-[var(--ink)]">
              CHECKED · 托運主力
            </span>
            <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">大瓶液體・剪刀・主力衣物</span>
          </div>
          <div className="blueprint-grid flex min-h-[68px] flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] p-2.5">
            {checkedBags.length > 0 ? (
              checkedBags.map(renderBagChip)
            ) : (
              <p className="mx-auto text-xs font-medium text-[var(--ink-muted)]">
                尚未配置托運箱袋（輕裝出遊可略過）
              </p>
            )}
          </div>
        </div>

        {/* 隨身區 CARRY-ON */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold tracking-wider text-[var(--accent-strong)]">
              CARRY-ON · 隨身登機
            </span>
            <span className="text-[10.5px] font-semibold text-[var(--warn)]">行動電源・鋰電池・證件</span>
          </div>
          <div className="blueprint-grid flex min-h-[68px] flex-wrap items-center gap-2 rounded-xl border border-[#cfe3d9] p-2.5">
            {carryonBags.length > 0 ? (
              carryonBags.map(renderBagChip)
            ) : (
              <p className="mx-auto text-xs font-medium text-[var(--ink-muted)]">
                建議至少配置 1 個隨身包包放證件與 3C
              </p>
            )}
          </div>
        </div>

        {/* 袋中袋與收納區（有配置時展開） */}
        {organizerBags.length > 0 ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-extrabold tracking-wider text-[var(--accent-gold)]">
                ORGANIZER · 袋中袋與自訂
              </span>
              <span className="text-[10.5px] font-medium text-[var(--ink-muted)]">小物分類收納</span>
            </div>
            <div className="blueprint-grid flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] p-2.5">
              {organizerBags.map(renderBagChip)}
            </div>
          </div>
        ) : null}
      </section>

      {/* 全套 16 款包包自選區 + 6 色換色 */}
      <section className="wire-card flex flex-col gap-3" aria-label="選擇包包種類">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold text-[var(--ink)]">選擇包包種類（全 16 款）</span>
          <span className="text-[11px] font-semibold text-[var(--ink-soft)]">點選種類後按加入</span>
        </div>

        {/* 分區快篩膠囊 */}
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setZoneTab("all")}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
              zoneTab === "all"
                ? "bg-[var(--ink)] text-white"
                : "border border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
            }`}
          >
            全部 16 款
          </button>
          {BAG_ZONES.map((zone) => (
            <button
              key={zone.id}
              type="button"
              onClick={() => setZoneTab(zone.id)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                zoneTab === zone.id
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
              }`}
            >
              {zone.label}
            </button>
          ))}
        </div>

        {/* 包包格線（完整展示讓用戶自選） */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {visibleCatalog.map((type) => {
            const count = counts.get(type.id) ?? 0;
            const selected = bagType === type.id;
            return (
              <button
                key={type.id}
                type="button"
                data-testid={`bag-type-${type.id}`}
                aria-pressed={selected}
                onClick={() => onSelectType(type.id)}
                className={`relative flex flex-col items-center gap-1 rounded-xl border p-2.5 text-center transition ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] shadow-sm"
                    : "border-[var(--line)] bg-[var(--paper)] hover:border-[#c0ccd2] hover:bg-white"
                }`}
              >
                {count > 0 ? (
                  <span className="tabular absolute right-1.5 top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[10px] font-extrabold text-white">
                    {count}
                  </span>
                ) : null}
                <BagGlyph type={type.id} color={selected ? bagColor : undefined} size={30} />
                <span className="text-xs font-extrabold text-[var(--ink)]">{type.label}</span>
                <span className="line-clamp-1 text-[10px] font-medium text-[var(--ink-muted)]">{type.hint}</span>
              </button>
            );
          })}
        </div>

        {/* 6 色質感換色器 */}
        <div className="space-y-1.5 border-t border-[var(--line-soft)] pt-2.5">
          <p className="text-[11px] font-bold text-[var(--ink-soft)]">包包配色</p>
          <BagColorPicker value={bagColor} onChange={onSelectColor} />
        </div>

        <button
          type="button"
          className="wire-btn wire-btn-soft w-full"
          data-testid="add-bag"
          aria-label={`加入${bagLabel(bagType)}`}
          onClick={onAdd}
        >
          <IconPlus size={16} />
          <span>加入「{bagLabel(bagType)}」</span>
        </button>
      </section>
    </div>
  );
}
