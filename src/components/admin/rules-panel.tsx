"use client";

import { useMemo, useState } from "react";
import { IconCheck, IconPlus, IconSearch } from "@/components/icons";
import { BottomSheet } from "@/components/ui";
import { useCatalog, useCatalogActions } from "@/hooks/use-catalog";
import { PREVIEW_CLIMATES, TRAVEL_TYPES } from "@/lib/catalog/preview";
import type { CatalogItemRule } from "@/lib/catalog/types";

const CLIMATE_LABEL_MAP = new Map<string, string>(
  PREVIEW_CLIMATES.map((entry) => [entry.id, entry.label]),
);
const TRAVEL_TYPE_LABEL_MAP = new Map<string, string>(
  TRAVEL_TYPES.map((entry) => [entry.id, entry.label]),
);

function ruleBadges(rule: CatalogItemRule): string[] {
  const parts: string[] = [];
  if (rule.international === true) parts.push("僅出國");
  if (rule.international === false) parts.push("僅國內");
  for (const c of rule.climates) parts.push(CLIMATE_LABEL_MAP.get(c) ?? c);
  for (const t of rule.travelTypes) parts.push(TRAVEL_TYPE_LABEL_MAP.get(t) ?? t);
  if (rule.needsAdapter === true) parts.push("需轉接頭");
  if (rule.highVoltage === true) parts.push("高電壓國家");
  if (rule.minDays != null) parts.push(`至少 ${rule.minDays} 天`);
  return parts.length ? parts : ["永遠出現"];
}

export function RulesPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const catalog = useCatalog();
  const actions = useCatalogActions();
  const [query, setQuery] = useState("");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerQuery, setPickerQuery] = useState("");
  const [editingItemId, setEditingItemId] = useState<string | null>(null);

  const items = useMemo(() => catalog?.items ?? [], [catalog]);
  const rules = useMemo(() => catalog?.rules ?? [], [catalog]);

  const itemMap = useMemo(() => new Map(items.map((i) => [i.id, i])), [items]);
  const ruleMap = useMemo(() => new Map(rules.map((r) => [r.itemId, r])), [rules]);

  const filteredRules = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter((entry) => {
      const name = itemMap.get(entry.itemId)?.name ?? "";
      return (
        name.toLowerCase().includes(q) ||
        ruleBadges(entry).some((badge) => badge.toLowerCase().includes(q))
      );
    });
  }, [rules, query, itemMap]);

  const pickerCandidates = useMemo(() => {
    const q = pickerQuery.trim().toLowerCase();
    return items
      .filter((item) => item.isActive)
      .filter((item) => !q || item.name.toLowerCase().includes(q))
      .slice(0, 40);
  }, [items, pickerQuery]);

  if (!catalog) return null;

  const editingItem = editingItemId ? itemMap.get(editingItemId) ?? null : null;
  const editingRule: CatalogItemRule | null = editingItem
    ? ruleMap.get(editingItem.id) ?? {
        itemId: editingItem.id,
        international: null,
        climates: [],
        travelTypes: [],
        luggage: [],
        needsAdapter: null,
        highVoltage: null,
        minDays: null,
      }
    : null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">
            出現規則 <span className="tabular text-[var(--ink-soft)]">（{rules.length}）</span>
          </h2>
          <p className="text-xs text-[var(--ink-soft)]">
            點任一規則卡片即可直接修改條件；未設規則的物品預設隨時可選
          </p>
        </div>
        <button
          type="button"
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-3.5 py-1.5 text-xs"
          onClick={() => {
            setPickerQuery("");
            setPickerOpen(true);
          }}
        >
          <IconPlus size={14} />
          <span>設定物品規則</span>
        </button>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
        <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋物品名稱或條件（例：滑雪、出國、轉接頭）…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
        />
      </label>

      {filteredRules.length > 0 ? (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {filteredRules.map((entry) => {
            const item = itemMap.get(entry.itemId);
            const badges = ruleBadges(entry);
            return (
              <li key={entry.itemId}>
                <button
                  type="button"
                  onClick={() => setEditingItemId(entry.itemId)}
                  className="wire-card flex w-full flex-col items-start gap-2 !p-3.5 text-left transition hover:border-[var(--accent)]"
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span className="truncate text-sm font-extrabold text-[var(--ink)]">
                      {item?.name ?? entry.itemId}
                    </span>
                    <span className="shrink-0 text-[11px] font-bold text-[var(--accent)]">編輯 ›</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {badges.map((badge) => (
                      <span
                        key={badge}
                        className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]"
                      >
                        {badge}
                      </span>
                    ))}
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="wire-card py-10 text-center text-xs font-semibold text-[var(--ink-muted)]">
          沒有符合的物品規則
        </div>
      )}

      {/* 搜尋物品挑選抽屜（取代原本 183 項難拉的原生下拉選單） */}
      <BottomSheet
        open={pickerOpen}
        title="選擇要設定規則的物品"
        onClose={() => setPickerOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
            <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
            <input
              value={pickerQuery}
              onChange={(event) => setPickerQuery(event.target.value)}
              placeholder="輸入物品關鍵字快速篩選…"
              className="w-full bg-transparent text-sm outline-none"
              autoFocus
            />
          </label>
          <ul className="max-h-72 divide-y divide-[var(--line-soft)] overflow-y-auto rounded-xl border border-[var(--line-soft)]">
            {pickerCandidates.map((item) => {
              const hasRule = ruleMap.has(item.id);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setPickerOpen(false);
                      setEditingItemId(item.id);
                    }}
                    className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left text-sm transition hover:bg-[var(--paper)]"
                  >
                    <span className="font-bold text-[var(--ink)]">{item.name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        hasRule
                          ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                          : "bg-[var(--paper-subtle)] text-[var(--ink-muted)]"
                      }`}
                    >
                      {hasRule ? "已有規則" : "尚未設定"}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </BottomSheet>

      {/* 編輯單一物品規則抽屜 */}
      <BottomSheet
        open={Boolean(editingItem && editingRule)}
        title={editingItem ? `「${editingItem.name}」出現條件` : "設定規則"}
        onClose={() => setEditingItemId(null)}
      >
        {editingItem && editingRule ? (
          <RuleForm
            key={editingItem.id}
            value={editingRule}
            onSave={(next) => {
              const isBlank =
                next.international == null &&
                next.climates.length === 0 &&
                next.travelTypes.length === 0 &&
                next.luggage.length === 0 &&
                next.needsAdapter == null &&
                next.highVoltage == null &&
                next.minDays == null;
              if (isBlank) {
                onNotice("請至少設定一個出現條件（若不限制請點「清除規則」）");
                return;
              }
              actions.upsertRule(next);
              setEditingItemId(null);
              onNotice(`已儲存「${editingItem.name}」的出現規則`);
            }}
            onClear={() => {
              actions.removeRule(editingItem.id);
              setEditingItemId(null);
              onNotice(`已清除「${editingItem.name}」的規則`);
            }}
          />
        ) : null}
      </BottomSheet>
    </section>
  );
}

function RuleForm({
  value,
  onSave,
  onClear,
}: {
  value: CatalogItemRule;
  onSave: (rule: CatalogItemRule) => void;
  onClear: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const toggle = <T extends string>(list: T[], entry: T): T[] =>
    list.includes(entry) ? list.filter((item) => item !== entry) : [...list, entry];

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSave(draft);
      }}
    >
      <label className="wire-field">
        國內／出國限制
        <select
          value={draft.international == null ? "" : draft.international ? "yes" : "no"}
          onChange={(event) =>
            setDraft({
              ...draft,
              international: event.target.value === "" ? null : event.target.value === "yes",
            })
          }
        >
          <option value="">不限（國內外皆可）</option>
          <option value="yes">僅出國行程</option>
          <option value="no">僅國內行程</option>
        </select>
      </label>

      <div className="space-y-1.5">
        <p className="text-xs font-bold text-[var(--ink-soft)]">適用氣候（不勾＝所有氣候）</p>
        <div className="flex flex-wrap gap-1.5">
          {PREVIEW_CLIMATES.filter((entry) => entry.id !== "auto").map((climate) => {
            const active = draft.climates.includes(climate.id);
            return (
              <button
                key={climate.id}
                type="button"
                onClick={() => setDraft({ ...draft, climates: toggle(draft.climates, climate.id) })}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                {active ? <IconCheck size={11} /> : null}
                <span>{climate.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-1.5">
        <p className="text-xs font-bold text-[var(--ink-soft)]">適用旅行情境（不勾＝所有情境）</p>
        <div className="flex flex-wrap gap-1.5">
          {TRAVEL_TYPES.map((type) => {
            const active = draft.travelTypes.includes(type.id);
            return (
              <button
                key={type.id}
                type="button"
                onClick={() => setDraft({ ...draft, travelTypes: toggle(draft.travelTypes, type.id) })}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                {active ? <IconCheck size={11} /> : null}
                <span>{type.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="wire-field">
        最少行程天數（留白＝不限）
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={draft.minDays ?? ""}
          onChange={(event) =>
            setDraft({
              ...draft,
              minDays: event.target.value === "" ? null : Number(event.target.value),
            })
          }
          placeholder="例如 4"
        />
      </label>

      <div className="grid grid-cols-2 gap-2">
        <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-bold">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--accent)]"
            checked={draft.needsAdapter === true}
            onChange={(event) => setDraft({ ...draft, needsAdapter: event.target.checked ? true : null })}
          />
          <span>需要轉接頭</span>
        </label>
        <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-xs font-bold">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--accent)]"
            checked={draft.highVoltage === true}
            onChange={(event) => setDraft({ ...draft, highVoltage: event.target.checked ? true : null })}
          />
          <span>高電壓國家</span>
        </label>
      </div>

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn flex-1 text-[var(--warn)]" onClick={onClear}>
          清除規則
        </button>
        <button type="submit" className="wire-btn wire-btn-primary flex-1">
          儲存規則
        </button>
      </div>
    </form>
  );
}
