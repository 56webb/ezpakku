"use client";

import { useState } from "react";
import { IconEdit, IconPlus, IconTrash } from "@/components/icons";
import { BottomSheet } from "@/components/ui";
import { PresetForm } from "@/components/admin/preset-form";
import { newId } from "@/components/admin/utils";
import { useCatalog, useCatalogActions } from "@/hooks/use-catalog";
import type { CatalogBagPreset } from "@/lib/catalog/types";
import { BAG_COLORS } from "@/lib/constants";

export function PresetsPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const catalog = useCatalog();
  const actions = useCatalogActions();
  const [editing, setEditing] = useState<CatalogBagPreset | null>(null);
  const [deleting, setDeleting] = useState<CatalogBagPreset | null>(null);
  if (!catalog) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">
            預設箱子組合 <span className="tabular text-[var(--ink-soft)]">（{catalog.presets.length}）</span>
          </h2>
          <p className="text-xs text-[var(--ink-soft)]">管理範本模式使用的預設行李箱與隨身包組合</p>
        </div>
        <button
          type="button"
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-3.5 py-1.5 text-xs"
          onClick={() =>
            setEditing({
              id: newId("preset"),
              key: "",
              name: "",
              summary: "",
              luggagePlan: "checked",
              isActive: true,
              sortOrder: catalog.presets.length,
              bags: [
                {
                  id: newId("bag"),
                  name: "隨身包包",
                  type: "backpack",
                  color: BAG_COLORS[5],
                  kind: "personal",
                  sortOrder: 0,
                },
              ],
            })
          }
        >
          <IconPlus size={14} />
          <span>新增組合</span>
        </button>
      </div>

      <ul className="flex flex-col gap-2">
        {catalog.presets.map((preset) => (
          <li
            key={preset.id}
            className={`wire-card flex items-start justify-between gap-3 !p-3.5 ${preset.isActive ? "" : "opacity-75"}`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <p className="text-sm font-extrabold text-[var(--ink)]">{preset.name}</p>
                <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
                  {preset.bags.length} 個包
                </span>
                {!preset.isActive ? (
                  <span className="rounded-full bg-[var(--warn-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--warn)]">
                    已停用
                  </span>
                ) : null}
              </div>
              {preset.summary ? (
                <p className="mt-0.5 text-xs text-[var(--ink-soft)]">{preset.summary}</p>
              ) : null}
              <p className="mt-1 text-[11px] font-medium text-[var(--ink-muted)]">
                內含：{preset.bags.map((b) => b.name).join("、")}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  actions.upsertPreset({ ...preset, isActive: !preset.isActive });
                  onNotice(preset.isActive ? `已停用「${preset.name}」` : `已啟用「${preset.name}」`);
                }}
                className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                  preset.isActive
                    ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)]"
                    : "border-[var(--line)] bg-white text-[var(--ink-muted)]"
                }`}
              >
                {preset.isActive ? "啟用中" : "已停用"}
              </button>
              <button
                type="button"
                aria-label={`編輯 ${preset.name}`}
                onClick={() => setEditing(preset)}
                className="icon-btn !h-8 !w-8 !rounded-lg"
              >
                <IconEdit size={14} />
              </button>
              <button
                type="button"
                aria-label={`刪除 ${preset.name}`}
                onClick={() => setDeleting(preset)}
                className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
              >
                <IconTrash size={14} />
              </button>
            </div>
          </li>
        ))}
      </ul>

      <BottomSheet
        open={Boolean(editing)}
        title={editing && catalog.presets.some((p) => p.id === editing.id) ? `編輯「${editing.name}」` : "新增預設箱子組合"}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <PresetForm
            key={editing.id}
            value={editing}
            onCancel={() => setEditing(null)}
            onSave={(preset) => {
              const trimmedKey = preset.key.trim();
              const trimmedName = preset.name.trim();
              if (!trimmedKey || !trimmedName) {
                onNotice("代碼與名稱都不能空白");
                return;
              }
              const dupKey = catalog.presets.some(
                (entry) =>
                  entry.id !== preset.id &&
                  entry.key.trim().toLowerCase() === trimmedKey.toLowerCase(),
              );
              if (dupKey) {
                onNotice(`箱子組合代碼「${trimmedKey}」已存在，請改用其他代碼`);
                return;
              }
              const dupName = catalog.presets.some(
                (entry) =>
                  entry.id !== preset.id &&
                  entry.name.trim().toLowerCase() === trimmedName.toLowerCase(),
              );
              if (dupName) {
                onNotice(`箱子組合名稱「${trimmedName}」已存在，請改用其他名稱`);
                return;
              }
              actions.upsertPreset({ ...preset, key: trimmedKey, name: trimmedName });
              setEditing(null);
              onNotice(`已儲存箱子組合「${trimmedName}」`);
            }}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(deleting)}
        title="確定要刪除這組預設箱子嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              即將刪除「<strong className="text-[var(--ink)]">{deleting.name}</strong>」，刪除後記得發布至雲端才會同步。
            </p>
            <div className="flex gap-2 pt-1">
              <button type="button" className="wire-btn flex-1" onClick={() => setDeleting(null)}>
                取消
              </button>
              <button
                type="button"
                className="wire-btn wire-btn-danger flex-1"
                onClick={() => {
                  const target = deleting;
                  setDeleting(null);
                  actions.removePreset(target.id);
                  onNotice(`已刪除「${target.name}」`);
                }}
              >
                確定刪除
              </button>
            </div>
          </div>
        ) : null}
      </BottomSheet>
    </section>
  );
}
