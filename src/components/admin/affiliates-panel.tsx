"use client";

import { useMemo, useState } from "react";
import { IconEdit, IconPlus, IconSearch, IconTrash } from "@/components/icons";
import { BottomSheet, ErrorText } from "@/components/ui";
import { newId } from "@/components/admin/utils";
import { useCatalog, useCatalogActions } from "@/hooks/use-catalog";
import type { CatalogAffiliate } from "@/lib/catalog/types";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";

function autoKeyFromLabel(label: string): string {
  const ascii = label
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ascii || `link-${Date.now().toString(36).slice(-5)}`;
}

export function AffiliatesPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const catalog = useCatalog();
  const actions = useCatalogActions();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<CatalogAffiliate | null>(null);
  const [deleting, setDeleting] = useState<CatalogAffiliate | null>(null);

  const affiliates = useMemo(() => catalog?.affiliates ?? [], [catalog]);
  const items = useMemo(() => catalog?.items ?? [], [catalog]);

  // 統計每條導購連結目前綁定了哪些物品
  const boundItemsMap = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of items) {
      if (!item.affiliateId) continue;
      const list = map.get(item.affiliateId) ?? [];
      list.push(item.name);
      map.set(item.affiliateId, list);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return affiliates;
    return affiliates.filter(
      (a) =>
        a.label.toLowerCase().includes(q) ||
        a.platform.toLowerCase().includes(q) ||
        a.url.toLowerCase().includes(q),
    );
  }, [affiliates, query]);

  if (!catalog) return null;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">
            導購連結 <span className="tabular text-[var(--ink-soft)]">（{affiliates.length}）</span>
          </h2>
          <p className="text-xs text-[var(--ink-soft)]">
            可放你的部落格開箱文或電商導購連結，可自訂前台顯示的按鈕文字（留白預設「推薦 ↗」）
          </p>
        </div>
        <button
          type="button"
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-3.5 py-1.5 text-xs"
          onClick={() =>
            setEditing({
              id: newId("aff"),
              key: "",
              label: "",
              url: "https://",
              platform: "部落格",
              buttonText: "",
              isActive: true,
            })
          }
        >
          <IconPlus size={14} />
          <span>新增導購</span>
        </button>
      </div>

      <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
        <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋導購名稱、平台或網址…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
        />
      </label>

      {filtered.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {filtered.map((affiliate) => {
            const boundNames = boundItemsMap.get(affiliate.id) ?? [];
            return (
              <li
                key={affiliate.id}
                className={`wire-card flex flex-col gap-2 !p-3.5 ${affiliate.isActive ? "" : "opacity-75"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="text-sm font-extrabold text-[var(--ink)]">{affiliate.label}</p>
                      <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                        {affiliate.platform || "導購"}
                      </span>
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                        按鈕：{affiliate.buttonText?.trim() || "推薦"} ↗
                      </span>
                      <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                        已綁 {boundNames.length} 項物品
                      </span>
                    </div>
                    {toSafeHref(affiliate.url) ? (
                      <a
                        className="mt-1 block truncate text-xs text-[var(--accent)] underline"
                        href={toSafeHref(affiliate.url)!}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {affiliate.url}
                      </a>
                    ) : (
                      <span className="mt-1 block truncate text-xs font-semibold text-[var(--warn)]">
                        不安全的網址：{affiliate.url}
                      </span>
                    )}
                    {boundNames.length > 0 ? (
                      <p className="mt-1 text-[11px] font-medium text-[var(--ink-soft)]">
                        綁定物品：{boundNames.slice(0, 5).join("、")}
                        {boundNames.length > 5 ? ` 等 ${boundNames.length} 項` : ""}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        actions.upsertAffiliate({ ...affiliate, isActive: !affiliate.isActive });
                        onNotice(affiliate.isActive ? `已停用「${affiliate.label}」` : `已啟用「${affiliate.label}」`);
                      }}
                      className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                        affiliate.isActive
                          ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)]"
                          : "border-[var(--line)] bg-white text-[var(--ink-muted)]"
                      }`}
                    >
                      {affiliate.isActive ? "啟用中" : "已停用"}
                    </button>
                    <button
                      type="button"
                      aria-label={`編輯 ${affiliate.label}`}
                      onClick={() => setEditing(affiliate)}
                      className="icon-btn !h-8 !w-8 !rounded-lg"
                    >
                      <IconEdit size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`刪除 ${affiliate.label}`}
                      onClick={() => setDeleting(affiliate)}
                      className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <div className="wire-card py-10 text-center text-xs font-semibold text-[var(--ink-muted)]">
          尚未建立任何導購連結，點右上角「＋ 新增導購」開始建立
        </div>
      )}

      <BottomSheet
        open={Boolean(editing)}
        title={editing && affiliates.some((a) => a.id === editing.id) ? `編輯「${editing.label}」` : "新增導購連結"}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <AffiliateForm
            key={editing.id}
            value={editing}
            existing={affiliates}
            onCancel={() => setEditing(null)}
            onSave={(affiliate) => {
              const resolvedKey = affiliate.key.trim() || autoKeyFromLabel(affiliate.label);
              actions.upsertAffiliate({
                ...affiliate,
                key: resolvedKey,
              });
              setEditing(null);
              onNotice(`已儲存導購「${affiliate.label}」（記得點「發布至雲端」生效）`);
            }}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(deleting)}
        title="確定要刪除這條導購連結嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              刪除「<strong className="text-[var(--ink)]">{deleting.label}</strong>」後，已綁定此連結的物品（共{" "}
              {boundItemsMap.get(deleting.id)?.length ?? 0} 項）會自動解除導購。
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
                  actions.removeAffiliate(target.id);
                  onNotice(`已刪除「${target.label}」`);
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

const PLATFORM_PRESETS = ["部落格", "蝦皮", "momo", "Amazon", "Klook", "KKday"];

function AffiliateForm({
  value,
  existing,
  onSave,
  onCancel,
}: {
  value: CatalogAffiliate;
  existing: CatalogAffiliate[];
  onSave: (affiliate: CatalogAffiliate) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [formError, setFormError] = useState("");
  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const label = draft.label.trim();
        const url = draft.url.trim();
        const key = draft.key.trim();
        if (!label || !url) {
          setFormError("名稱與網址都不能空白");
          return;
        }
        if (!isSafeExternalUrl(url, false)) {
          setFormError("導購網址僅允許 https:// 開頭的安全網址");
          return;
        }
        const dupLabel = existing.some(
          (entry) => entry.id !== draft.id && entry.label.trim().toLowerCase() === label.toLowerCase(),
        );
        if (dupLabel) {
          setFormError(`已存在名稱為「${label}」的導購連結`);
          return;
        }
        if (
          key &&
          existing.some((entry) => entry.id !== draft.id && entry.key.trim().toLowerCase() === key.toLowerCase())
        ) {
          setFormError(`識別代碼「${key}」已被使用`);
          return;
        }
        setFormError("");
        onSave({
          ...draft,
          key,
          label,
          url,
          platform: draft.platform.trim(),
          buttonText: (draft.buttonText ?? "").trim().slice(0, 24),
        });
      }}
    >
      <ErrorText>{formError}</ErrorText>
      <label className="wire-field">
        顯示名稱
        <input
          value={draft.label}
          onChange={(event) => setDraft({ ...draft, label: event.target.value })}
          placeholder="例：高評價萬國轉接頭開箱實測"
          required
        />
      </label>

      <label className="wire-field">
        導購／文章網址
        <input
          type="url"
          value={draft.url}
          onChange={(event) => setDraft({ ...draft, url: event.target.value })}
          placeholder="https://..."
          required
        />
      </label>

      <div className="space-y-1.5">
        <label className="wire-field">
          前台按鈕文字（選填，留白顯示「推薦」）
          <input
            value={draft.buttonText ?? ""}
            onChange={(event) => setDraft({ ...draft, buttonText: event.target.value })}
            placeholder="例：我用這張、合規款、愛用款、挑法看這"
            maxLength={24}
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {["我用這張", "愛用款", "實測款", "合規款", "去看看", "哪裡買"].map((preset) => (
            <button
              key={preset}
              type="button"
              onClick={() => setDraft({ ...draft, buttonText: preset })}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                (draft.buttonText ?? "") === preset
                  ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                  : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
              }`}
            >
              {preset} ↗
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="wire-field">
          來源平台
          <input
            value={draft.platform}
            onChange={(event) => setDraft({ ...draft, platform: event.target.value })}
            placeholder="部落格 / 蝦皮 / momo"
          />
        </label>
        <div className="flex flex-wrap gap-1.5">
          {PLATFORM_PRESETS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDraft({ ...draft, platform: p })}
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold transition ${
                draft.platform === p
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 text-sm font-bold text-[var(--ink)]">
        <span>啟用中</span>
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--accent)]"
          checked={draft.isActive}
          onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })}
        />
      </label>

      <details className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]/60 px-3 py-2 text-xs">
        <summary className="cursor-pointer font-bold text-[var(--ink-muted)]">進階代碼（留白將自動產生）</summary>
        <label className="wire-field mt-2">
          識別代碼（key）
          <input
            value={draft.key}
            onChange={(event) => setDraft({ ...draft, key: event.target.value })}
            placeholder="留白自動產生"
          />
        </label>
      </details>

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn flex-1" onClick={onCancel}>
          取消
        </button>
        <button type="submit" className="wire-btn wire-btn-primary flex-1">
          儲存導購
        </button>
      </div>
    </form>
  );
}
