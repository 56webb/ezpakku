"use client";

import { useState } from "react";
import {
  IconArrowDown,
  IconArrowUp,
  IconCheck,
  IconChevronDown,
  IconPlus,
  IconSearch,
} from "@/components/icons";
import { BagPicker } from "@/components/ui";
import { selectionKey } from "@/components/wizard/draft";
import { systemItems } from "@/lib/seed";
import type { Category } from "@/lib/types";
import type { Draft } from "@/components/wizard/draft";
import type { WizardPatch } from "@/components/wizard/types";

type Props = {
  draft: Draft;
  patch: WizardPatch;
  categories: Category[];
  toggleItem: (itemId: string) => void;
  assignBag: (bagLocalId: string) => void;
  moveCategory: (categoryId: string, direction: -1 | 1) => void;
  hideCategory: (categoryId: string) => void;
  addCategory: () => void;
  addCustom: () => void;
  goBack: () => void;
};

export function StepItems({
  draft,
  patch,
  categories,
  toggleItem,
  assignBag,
  moveCategory,
  hideCategory,
  addCategory,
  addCustom,
  goBack,
}: Props) {
  const [query, setQuery] = useState("");
  const [customOpen, setCustomOpen] = useState(false);
  const q = query.trim().toLowerCase();

  return (
    <div className="flex flex-col gap-3">
      {/* 搜尋 ＋ 批量選取列 */}
      <div className="flex items-center gap-2">
        <label className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
          <span className="text-[var(--ink-soft)]">
            <IconSearch size={15} />
          </span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="搜尋物品或分類…"
            className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
          />
        </label>
        <button
          type="button"
          data-testid="batch-toggle"
          className={`wire-btn !min-h-[40px] shrink-0 !px-3 !text-xs ${draft.batch ? "wire-btn-primary" : ""}`}
          onClick={() => {
            if (draft.pendingKey) {
              patch({ error: "請先把正在分配的物品放進包包" });
              return;
            }
            patch({ batch: !draft.batch, batchSelected: [], rebindingId: null, error: "" });
          }}
        >
          {draft.batch ? "結束批量" : "批量選取"}
        </button>
      </div>

      <p className="text-xs leading-5 text-[var(--ink-soft)]">
        勾選即依志願序自動分袋；點右側綠色包包名稱即可改放其他包包。
      </p>

      {draft.batch ? (
        <div className="wire-card !border-[var(--accent)]">
          <p className="text-xs font-extrabold text-[var(--accent-strong)]">
            已選取 {draft.batchSelected.length} 項，點選下方包包一次覆蓋分配：
          </p>
          <BagPicker
            bags={draft.bags.map((bag) => ({ id: bag.localId, name: bag.name, type: bag.type, color: bag.color }))}
            onPick={assignBag}
          />
        </div>
      ) : null}

      {categories.map((category) => {
        const allRows = [
          ...systemItems
            .filter((item) => item.categoryId === category.id)
            .map((item) => ({
              key: `item:${item.id}`,
              label: item.name,
              itemId: item.id,
              selection: draft.selections.find((selection) => selection.itemId === item.id) ?? null,
            })),
          ...draft.selections
            .filter((selection) => selection.customName && selection.categoryId === category.id)
            .map((selection) => ({
              key: `custom-row:${selection.localId}`,
              label: selection.customName ?? "",
              itemId: null as string | null,
              selection,
            })),
        ];

        const filtered = q
          ? allRows.filter(
              (row) => row.label.toLowerCase().includes(q) || category.name.toLowerCase().includes(q),
            )
          : allRows;

        if (q && filtered.length === 0) return null;

        const collapsed = !q && draft.collapsedCategoryIds.includes(category.id);
        const visibleRows = collapsed ? filtered.filter((row) => !row.selection) : filtered;
        const selectedCount = allRows.filter((row) => Boolean(row.selection)).length;

        return (
          <section key={category.id} className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
            <div className="category-head">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-black text-[var(--ink)]">{category.name}</h2>
                <span className="tabular rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]">
                  {selectedCount}/{allRows.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  className="pack-icon-btn !min-h-[26px] !px-1.5"
                  title="分類上移"
                  aria-label={`${category.name}上移`}
                  onClick={() => moveCategory(category.id, -1)}
                >
                  <IconArrowUp size={13} />
                </button>
                <button
                  type="button"
                  className="pack-icon-btn !min-h-[26px] !px-1.5"
                  title="分類下移"
                  aria-label={`${category.name}下移`}
                  onClick={() => moveCategory(category.id, 1)}
                >
                  <IconArrowDown size={13} />
                </button>
                <button
                  type="button"
                  className="pack-icon-btn !min-h-[26px] !text-[11px]"
                  onClick={() =>
                    patch({
                      collapsedCategoryIds: collapsed
                        ? draft.collapsedCategoryIds.filter((id) => id !== category.id)
                        : [...draft.collapsedCategoryIds, category.id],
                    })
                  }
                >
                  {collapsed ? "展開" : "折疊已勾"}
                </button>
                <button
                  type="button"
                  className="pack-icon-btn !min-h-[26px] !text-[11px]"
                  onClick={() => hideCategory(category.id)}
                >
                  移出
                </button>
              </div>
            </div>

            {collapsed ? (
              <p className="border-b border-[var(--line-soft)] bg-[var(--paper)] px-3.5 py-1.5 text-[11px] font-semibold text-[var(--ink-muted)]">
                已折疊 {filtered.length - visibleRows.length} 項已選物品
              </p>
            ) : null}

            <ul className="divide-y divide-[var(--line-soft)] px-3">
              {visibleRows.map((row) => {
                const checked = Boolean(row.selection) || draft.pendingKey === `item:${row.itemId}`;
                const batchOn = draft.batchSelected.includes(
                  row.selection ? selectionKey(row.selection) : `item:${row.itemId}`,
                );
                const assignedBagName = draft.bags.find(
                  (bag) => bag.localId === row.selection?.bagLocalId,
                )?.name;
                return (
                  <li key={row.key} className="py-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-sm font-bold text-[var(--ink)]">
                        <input
                          type="checkbox"
                          className="h-4 w-4 shrink-0 rounded accent-[var(--accent)]"
                          data-testid={row.itemId ? `item-${row.itemId}` : undefined}
                          checked={draft.batch ? batchOn : checked}
                          onChange={() => {
                            if (row.itemId) toggleItem(row.itemId);
                            else if (row.selection && draft.batch) {
                              const key = selectionKey(row.selection);
                              patch({
                                batchSelected: draft.batchSelected.includes(key)
                                  ? draft.batchSelected.filter((entry) => entry !== key)
                                  : [...draft.batchSelected, key],
                              });
                            } else if (row.selection) {
                              patch({
                                selections: draft.selections.filter(
                                  (selection) => selection.localId !== row.selection?.localId,
                                ),
                              });
                            }
                          }}
                        />
                        <span className="truncate">{row.label}</span>
                      </label>

                      {row.selection && !draft.batch ? (
                        <button
                          type="button"
                          className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[#d6ebe2]"
                          onClick={() =>
                            patch({
                              rebindingId:
                                draft.rebindingId === row.selection?.localId
                                  ? null
                                  : (row.selection?.localId ?? null),
                              pendingKey: null,
                            })
                          }
                        >
                          <span className="max-w-[92px] truncate">已放入 {assignedBagName}</span>
                          <IconChevronDown size={12} />
                        </button>
                      ) : null}
                    </div>

                    {draft.pendingKey === `item:${row.itemId}` ? (
                      <BagPicker
                        bags={draft.bags.map((bag) => ({
                          id: bag.localId,
                          name: bag.name,
                          type: bag.type,
                          color: bag.color,
                        }))}
                        onPick={assignBag}
                      />
                    ) : null}

                    {draft.rebindingId === row.selection?.localId ? (
                      <div className="mt-1">
                        <BagPicker
                          bags={draft.bags.map((bag) => ({
                            id: bag.localId,
                            name: bag.name,
                            type: bag.type,
                            color: bag.color,
                          }))}
                          onPick={assignBag}
                        />
                        <button
                          type="button"
                          className="mt-1.5 text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)]"
                          onClick={() => patch({ rebindingId: null })}
                        >
                          保持原包包
                        </button>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      {/* 折疊式新增分類／自訂物品 */}
      <div className="wire-card flex flex-col gap-3">
        <button
          type="button"
          onClick={() => setCustomOpen((open) => !open)}
          className="flex items-center justify-between text-sm font-extrabold text-[var(--ink)]"
        >
          <span className="inline-flex items-center gap-1.5">
            <IconPlus size={16} />
            <span>新增自訂物品或新分類</span>
          </span>
          <IconChevronDown size={16} className={`transition ${customOpen ? "rotate-180" : ""}`} />
        </button>

        {customOpen ? (
          <div className="flex flex-col gap-3 border-t border-[var(--line-soft)] pt-3">
            <form
              className="flex flex-col gap-2"
              onSubmit={(event) => {
                event.preventDefault();
                addCustom();
              }}
            >
              <label className="wire-field">
                自訂物品名稱
                <input
                  data-testid="field-custom-item"
                  placeholder="例：隱形眼鏡日拋、頸枕"
                  value={draft.customItemName}
                  onChange={(event) => patch({ customItemName: event.target.value })}
                />
              </label>
              <label className="wire-field">
                所屬分類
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
              <button type="submit" className="wire-btn wire-btn-soft">
                <IconCheck size={15} />
                <span>加入清單（自動分袋）</span>
              </button>
            </form>

            <form
              className="flex gap-2 border-t border-[var(--line-soft)] pt-3"
              onSubmit={(event) => {
                event.preventDefault();
                addCategory();
              }}
            >
              <input
                className="min-h-[42px] flex-1 rounded-xl border border-[var(--line)] bg-white px-3 text-sm"
                placeholder="新增分類名稱…"
                value={draft.newCategoryName}
                onChange={(event) => patch({ newCategoryName: event.target.value })}
              />
              <button type="submit" className="wire-btn shrink-0 !text-xs">
                加入分類
              </button>
            </form>
          </div>
        ) : null}
      </div>

      {/* 黏性底部下一步列 */}
      <div className="sticky bottom-0 z-10 -mx-4 flex gap-2 border-t border-[var(--line)] bg-white/95 px-4 py-3 backdrop-blur-md">
        <button type="button" className="wire-btn w-[30%]" data-testid="wizard-back" onClick={goBack}>
          上一步
        </button>
        <button
          type="button"
          className="wire-btn wire-btn-primary tabular flex-1"
          onClick={() => {
            if (draft.pendingKey) {
              patch({ error: "請先把正在分配的物品放進包包" });
              return;
            }
            patch({
              step: "name",
              name: draft.name || `${draft.location.trim()}${Number(draft.days)}日行李`,
              error: "",
            });
          }}
        >
          下一步：命名（已選 {draft.selections.length} 項）
        </button>
      </div>
    </div>
  );
}
