"use client";

import { useCallback, useEffect, useState } from "react";
import { BagGlyph, BottomSheet, ErrorText } from "@/components/ui";
import { IconEdit, IconPlus, IconTrash } from "@/components/icons";
import type { BagTypeCatalogEntry } from "@/lib/bag-type-catalog";
import { BAG_TYPES, type BagZone } from "@/lib/constants";
import type { BagType } from "@/lib/types";

type Draft = {
  id?: string;
  bagType: BagType;
  label: string;
  hint: string;
  zone: BagZone;
  sortOrder: string;
  isActive: boolean;
};

const EMPTY_DRAFT: Draft = {
  bagType: "custom_large",
  label: "",
  hint: "",
  zone: "checked",
  sortOrder: "60",
  isActive: true,
};

function zoneLabel(zone: BagZone): string {
  if (zone === "checked") return "大箱";
  if (zone === "carryon") return "小包（隨身）";
  return "小包（收納）";
}

export function BagTypesPanel({ onNotice }: { onNotice: (msg: string) => void }) {
  const [items, setItems] = useState<BagTypeCatalogEntry[]>([]);
  const [groupFilter, setGroupFilter] = useState<"all" | "large" | "small">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/bag-types", { cache: "no-store" });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "讀取箱包款式失敗");
      } else {
        const data = (await res.json()) as { bagTypes?: BagTypeCatalogEntry[] };
        setItems(data.bagTypes ?? []);
      }
    } catch {
      setError("無法連線讀取箱包款式");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/bag-types", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setError(body.error || "讀取箱包款式失敗");
        } else {
          const data = (await res.json()) as { bagTypes?: BagTypeCatalogEntry[] };
          setItems(data.bagTypes ?? []);
        }
      })
      .catch(() => {
        if (active) setError("無法連線讀取箱包款式");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const label = editing.label.trim();
    if (!label) {
      setError("箱包名稱不能空白");
      return;
    }
    const duplicate = items.some(
      (entry) => entry.id !== editing.id && entry.label.trim().toLowerCase() === label.toLowerCase(),
    );
    if (duplicate) {
      setError(`已存在名稱為「${label}」的箱包款式`);
      return;
    }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/bag-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          bagType: editing.bagType,
          label,
          hint: editing.hint.trim(),
          zone: editing.zone,
          sortOrder: Number(editing.sortOrder) || 10,
          isActive: editing.isActive,
        }),
      });
      const body = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(body.error || "儲存失敗");
        setSaving(false);
        return;
      }
      const wasEdit = Boolean(editing.id);
      const isActive = editing.isActive;
      setEditing(null);
      onNotice(
        isActive
          ? wasEdit
            ? "已更新箱包款式（立即生效）"
            : "已新增箱包款式（立即生效）"
          : wasEdit
            ? "已更新箱包款式（目前為隱藏狀態）"
            : "已新增箱包款式（目前為隱藏狀態）",
      );
      await reload();
    } catch {
      setError("儲存失敗，請稍後再試");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggle(entry: BagTypeCatalogEntry) {
    setError("");
    try {
      const res = await fetch("/api/admin/bag-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...entry,
          isActive: !entry.isActive,
        }),
      });
      if (!res.ok) {
        setError("切換上架狀態失敗");
        return;
      }
      onNotice(entry.isActive ? `已隱藏「${entry.label}」` : `已上架「${entry.label}」`);
      await reload();
    } catch {
      setError("切換上架狀態失敗");
    }
  }

  const [deleting, setDeleting] = useState<BagTypeCatalogEntry | null>(null);

  async function confirmDelete(entry: BagTypeCatalogEntry) {
    setDeleting(null);
    setError("");
    try {
      const res = await fetch(`/api/admin/bag-types?id=${encodeURIComponent(entry.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("刪除失敗");
        return;
      }
      onNotice(`已刪除「${entry.label}」`);
      await reload();
    } catch {
      setError("刪除失敗");
    }
  }

  function handleDelete(entry: BagTypeCatalogEntry) {
    setDeleting(entry);
  }

  const largeCount = items.filter((i) => i.zone === "checked").length;
  const smallCount = items.filter((i) => i.zone !== "checked").length;
  const visible =
    groupFilter === "large"
      ? items.filter((i) => i.zone === "checked")
      : groupFilter === "small"
        ? items.filter((i) => i.zone !== "checked")
        : items;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line-soft)] bg-white p-4">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">箱包款式管理（大箱／小包）</h2>
          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
            控制旅人挑選包包時看到的「大箱」與「小包」清單、名稱、副標說明與排序，存檔立即生效。
          </p>
        </div>
        <button
          type="button"
          className="wire-btn wire-btn-primary !min-h-[38px] gap-1 !px-4 !text-xs"
          onClick={() =>
            setEditing({
              ...EMPTY_DRAFT,
              zone: groupFilter === "small" ? "organizer" : "checked",
              bagType: groupFilter === "small" ? "custom" : "custom_large",
              sortOrder: String((items.length + 1) * 10),
            })
          }
        >
          <IconPlus size={14} />
          <span>新增箱包款式</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setGroupFilter("all")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
            groupFilter === "all"
              ? "bg-[var(--ink)] text-white"
              : "border border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
          }`}
        >
          全部（{items.length}）
        </button>
        <button
          type="button"
          onClick={() => setGroupFilter("large")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
            groupFilter === "large"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
          }`}
        >
          大箱（{largeCount}）
        </button>
        <button
          type="button"
          onClick={() => setGroupFilter("small")}
          className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold transition ${
            groupFilter === "small"
              ? "bg-[var(--accent)] text-white"
              : "border border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
          }`}
        >
          小包（{smallCount}）
        </button>
      </div>

      {error ? (
        <div className="rounded-xl border border-[var(--warn)]/40 bg-[var(--warn-soft)] px-3.5 py-2.5 text-xs font-bold text-[var(--warn)]">
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-2xl border border-[var(--line-soft)] bg-white p-6 text-center text-xs font-semibold text-[var(--ink-muted)]">
          載入中…
        </div>
      ) : (
        <ul className="divide-y divide-[var(--line-soft)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          {visible.map((entry) => (
            <li
              key={entry.id}
              className={`flex items-center justify-between gap-3 px-4 py-3 ${
                entry.isActive ? "" : "bg-[var(--paper)]/70 opacity-65"
              }`}
            >
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--paper)]">
                  <BagGlyph type={entry.bagType} color="#FBFBF9" size={24} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-black text-[var(--ink)]">{entry.label}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${
                        entry.zone === "checked"
                          ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                          : "bg-[var(--paper-subtle)] text-[var(--ink-soft)]"
                      }`}
                    >
                      {zoneLabel(entry.zone)}
                    </span>
                    <span className="tabular text-[10.5px] font-semibold text-[var(--ink-muted)]">
                      排序 {entry.sortOrder}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-[var(--ink-soft)]">
                    {entry.hint || "（無副標說明）"}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleToggle(entry)}
                  className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                    entry.isActive
                      ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)]"
                      : "border-[var(--line)] bg-white text-[var(--ink-muted)]"
                  }`}
                >
                  {entry.isActive ? "顯示中" : "已隱藏"}
                </button>
                <button
                  type="button"
                  aria-label={`編輯 ${entry.label}`}
                  onClick={() =>
                    setEditing({
                      id: entry.id,
                      bagType: entry.bagType,
                      label: entry.label,
                      hint: entry.hint,
                      zone: entry.zone,
                      sortOrder: String(entry.sortOrder),
                      isActive: entry.isActive,
                    })
                  }
                  className="icon-btn !h-8 !w-8 !rounded-lg"
                >
                  <IconEdit size={14} />
                </button>
                <button
                  type="button"
                  aria-label={`刪除 ${entry.label}`}
                  onClick={() => handleDelete(entry)}
                  className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <BottomSheet
        open={Boolean(editing)}
        title={editing?.id ? `編輯「${editing.label}」` : "新增箱包款式"}
        onClose={() => !saving && setEditing(null)}
      >
        {editing ? (
          <form className="flex flex-col gap-3.5" onSubmit={handleSave}>
            <ErrorText>{error}</ErrorText>
            <label className="wire-field">
              箱包名稱
              <input
                value={editing.label}
                onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                placeholder="例如：行李箱、登機箱、滑雪板袋"
                required
              />
            </label>

            <label className="wire-field">
              副標說明
              <input
                value={editing.hint}
                onChange={(e) => setEditing({ ...editing, hint: e.target.value })}
                placeholder="例如：24–32 吋硬殼箱"
              />
            </label>

            <div className="grid grid-cols-2 gap-2.5">
              <label className="wire-field">
                所屬分類（大箱／小包）
                <select
                  value={editing.zone}
                  onChange={(e) => setEditing({ ...editing, zone: e.target.value as BagZone })}
                >
                  <option value="checked">大箱（大型託運）</option>
                  <option value="carryon">小包（隨身包）</option>
                  <option value="organizer">小包（收納小袋）</option>
                </select>
              </label>

              <label className="wire-field">
                排序（數字小在前）
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })}
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-bold text-[var(--ink-soft)]">選擇箱包圖示外觀</p>
              <div className="grid grid-cols-4 gap-1.5">
                {[...BAG_TYPES, { id: "stroller" as BagType, label: "嬰兒推車" }].map((t) => {
                  const selected = editing.bagType === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditing({ ...editing, bagType: t.id })}
                      className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-[10.5px] font-bold transition ${
                        selected
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                          : "border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
                      }`}
                    >
                      <BagGlyph type={t.id} color={selected ? "#4E8C70" : "#FBFBF9"} size={20} />
                      <span className="truncate max-w-full">{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 text-sm font-bold text-[var(--ink)]">
              <span>前台顯示（啟用中）</span>
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
            </label>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={saving}
                className="wire-btn flex-1"
                onClick={() => setEditing(null)}
              >
                取消
              </button>
              <button
                type="submit"
                disabled={saving}
                className="wire-btn wire-btn-primary flex-1"
              >
                {saving ? "儲存中…" : "儲存並生效"}
              </button>
            </div>
          </form>
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(deleting)}
        title="確定要刪除箱包款式嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              確定要刪除箱包款式「<strong className="text-[var(--ink)]">{deleting.label}</strong>」嗎？（不會影響旅人已建立的舊旅程）
            </p>
            <div className="flex gap-2 pt-1">
              <button type="button" className="wire-btn flex-1" onClick={() => setDeleting(null)}>
                取消
              </button>
              <button
                type="button"
                className="wire-btn wire-btn-danger flex-1"
                onClick={() => void confirmDelete(deleting)}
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
