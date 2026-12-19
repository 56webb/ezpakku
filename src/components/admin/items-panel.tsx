"use client";

import { useEffect, useMemo, useState } from "react";
import { IconCheck, IconEdit, IconPlus, IconSearch, IconTrash } from "@/components/icons";
import { BottomSheet, ErrorText } from "@/components/ui";
import { newId } from "@/components/admin/utils";
import { useCatalog, useCatalogActions } from "@/hooks/use-catalog";
import type { BlogPost } from "@/lib/blog";
import { categoryName } from "@/lib/catalog/local";
import type { CatalogAffiliate, CatalogItemCountryLink, CatalogItemRow } from "@/lib/catalog/types";
import { COUNTRY_LINK_OPTIONS } from "@/lib/item-country-links";
import { BAG_TYPES, DIGITAL_DOCS_BAG_NAME } from "@/lib/constants";
import type { BagPref } from "@/lib/bag-prefs";
import { ESSENTIAL_LOCK_TAG } from "@/lib/country-requirements";
import {
  canonicalItemRank,
  getSubgroupOptions,
  groupBySubgroup,
  resolveDefaultSubgroup,
} from "@/lib/item-subgroups";
import { SAFETY_TAGS } from "@/lib/rules/generator";
import { isSafeExternalUrl } from "@/lib/safe-url";
import { systemCategories } from "@/lib/seed";

type StatusFilter = "all" | "affiliate" | "inactive";

function buildBlankItem(sortOrder: number, presetName = ""): CatalogItemRow {
  return {
    id: newId("item"),
    categoryId: systemCategories[0].id,
    subgroup: null,
    name: presetName,
    description: "",
    templateKey: null,
    defaultBag: "main",
    bagPrefs: ["suitcase", "backpack", "sling"],
    tags: [],
    note: "",
    affiliateId: null,
    affiliateUrl: null,
    guideUrl: null,
    isActive: true,
    sortOrder,
  };
}

export function ItemsPanel({
  onNotice,
  quickAddName,
  onConsumeQuickAdd,
}: {
  onNotice: (text: string) => void;
  quickAddName?: string;
  onConsumeQuickAdd?: () => void;
}) {
  const catalog = useCatalog();
  const actions = useCatalogActions();
  const [query, setQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [editing, setEditing] = useState<CatalogItemRow | null>(() =>
    quickAddName ? buildBlankItem(0, quickAddName) : null,
  );
  const [deleting, setDeleting] = useState<CatalogItemRow | null>(null);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/blog")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { posts?: BlogPost[] } | null) => {
        if (!active || !data?.posts) return;
        setBlogPosts(data.posts.filter((post) => post.isPublished));
      })
      .catch(() => {
        // 忽略離線或未登入
      });
    return () => {
      active = false;
    };
  }, []);

  const items = useMemo(() => catalog?.items ?? [], [catalog]);
  const affiliates = useMemo(() => catalog?.affiliates ?? [], [catalog]);

  const affiliateMap = useMemo(
    () => new Map(affiliates.map((entry) => [entry.id, entry])),
    [affiliates],
  );

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.categoryId, (map.get(item.categoryId) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((item) => {
        if (categoryFilter !== "all" && item.categoryId !== categoryFilter) return false;
        if (statusFilter === "inactive" && item.isActive) return false;
        if (statusFilter === "affiliate" && !(item.affiliateId || item.affiliateUrl)) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.description.toLowerCase().includes(q) ||
          item.note.toLowerCase().includes(q) ||
          (item.subgroup ?? "").toLowerCase().includes(q) ||
          categoryName(item.categoryId).toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.categoryId !== b.categoryId) {
          const ca = systemCategories.findIndex((c) => c.id === a.categoryId);
          const cb = systemCategories.findIndex((c) => c.id === b.categoryId);
          return ca - cb;
        }
        return canonicalItemRank(a.categoryId, a.name) - canonicalItemRank(b.categoryId, b.name);
      });
  }, [items, query, categoryFilter, statusFilter]);

  if (!catalog) return null;

  const inactiveCount = items.filter((i) => !i.isActive).length;
  const affiliateCount = items.filter((i) => i.affiliateId || i.affiliateUrl).length;

  function openNewItem(presetName = "") {
    setEditing(buildBlankItem(items.length, presetName));
  }

  return (
    <section className="flex flex-col gap-3">
      {/* 標題列 ＋ 新增按鈕 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">
            物品庫 <span className="tabular text-[var(--ink-soft)]">（{filtered.length} / {items.length}）</span>
          </h2>
          <p className="text-xs text-[var(--ink-soft)]">
            修改後記得點「發布至雲端」，所有旅人的新建清單與物品庫都會同步更新
          </p>
        </div>
        <button
          type="button"
          data-testid="admin-add-item"
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-3.5 py-1.5 text-xs"
          onClick={() => openNewItem()}
        >
          <IconPlus size={14} />
          <span>新增物品</span>
        </button>
      </div>

      {/* 搜尋框 ＋ 狀態快捷篩選 */}
      <div className="flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-white p-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
            <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜尋物品名稱、說明或分類…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                清除
              </button>
            ) : null}
          </label>

          <div className="flex items-center gap-1">
            {(
              [
                { id: "all", label: "全部" },
                { id: "affiliate", label: `有導購 (${affiliateCount})` },
                { id: "inactive", label: `已下架 (${inactiveCount})` },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-extrabold transition ${
                  statusFilter === opt.id
                    ? "bg-[var(--accent)] text-white"
                    : "bg-[var(--paper-subtle)] text-[var(--ink-soft)] hover:text-[var(--ink)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 分類橫向篩選 */}
        <div className="destination-picks">
          <button
            type="button"
            onClick={() => setCategoryFilter("all")}
            className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
              categoryFilter === "all"
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
            }`}
          >
            全部分類（{items.length}）
          </button>
          {systemCategories
            .filter((cat) => (categoryCounts.get(cat.id) ?? 0) > 0)
            .map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategoryFilter(cat.id)}
              className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                categoryFilter === cat.id
                  ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                  : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
              }`}
            >
              {cat.name}（{categoryCounts.get(cat.id) ?? 0}）
            </button>
          ))}
        </div>
      </div>

      {/* 物品清單（選單一分類且無搜尋字時，同步以淡灰子分組小標分區呈現） */}
      {filtered.length > 0 ? (
        !query.trim() && categoryFilter !== "all" ? (
          <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
            {groupBySubgroup(categoryFilter, filtered, (item) => item.name, (item) => item.subgroup).map((group) => (
              <div key={group.label || "default"}>
                {group.label ? (
                  <p className="border-b border-[var(--line-soft)] bg-[var(--paper)]/90 px-3.5 py-1.5 text-[11px] font-extrabold tracking-wide text-[var(--ink-muted)]">
                    {group.label}（{group.rows.length}）
                  </p>
                ) : null}
                <ul className="divide-y divide-[var(--line-soft)]">
                  {group.rows.map((item) => {
                    const aff = item.affiliateId ? affiliateMap.get(item.affiliateId) : null;
                    return (
                      <li
                        key={item.id}
                        className={`flex items-start justify-between gap-3 px-3.5 py-3 transition ${
                          item.isActive ? "" : "bg-[var(--paper)]/70 opacity-75"
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-sm font-extrabold text-[var(--ink)]">{item.name}</span>
                            {!item.isActive ? (
                              <span className="rounded-full bg-[var(--warn-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--warn)]">
                                已下架
                              </span>
                            ) : null}
                            {aff || item.affiliateUrl ? (
                              <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                                導購{aff ? `：${aff.label}` : ""}
                              </span>
                            ) : null}
                            {item.tags.map((tagId) => (
                              <span
                                key={tagId}
                                className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                                  tagId === ESSENTIAL_LOCK_TAG
                                    ? "bg-[var(--gold-soft)] text-[var(--accent-gold)]"
                                    : "bg-[var(--paper-subtle)] text-[var(--ink-soft)]"
                                }`}
                              >
                                {tagId === ESSENTIAL_LOCK_TAG ? "必帶" : (SAFETY_TAGS[tagId]?.label ?? tagId)}
                              </span>
                            ))}
                          </div>
                          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                            {categoryName(item.categoryId)} ·{" "}
                            {item.bagPrefs.includes("digital_docs")
                              ? "電子檔"
                              : item.defaultBag === "personal"
                                ? "隨身"
                                : "主行李"}
                            {item.description ? ` · ${item.description}` : ""}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            title={item.isActive ? "點此下架" : "點此重新上架"}
                            onClick={() => {
                              actions.upsertItem({ ...item, isActive: !item.isActive });
                              onNotice(item.isActive ? `已下架「${item.name}」` : `已上架「${item.name}」`);
                            }}
                            className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                              item.isActive
                                ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
                                : "border-[var(--line)] bg-white text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                            }`}
                          >
                            {item.isActive ? "上架中" : "已下架"}
                          </button>
                          <button
                            type="button"
                            aria-label={`編輯 ${item.name}`}
                            onClick={() => setEditing(item)}
                            className="icon-btn !h-8 !w-8 !rounded-lg"
                          >
                            <IconEdit size={14} />
                          </button>
                          <button
                            type="button"
                            aria-label={`刪除 ${item.name}`}
                            onClick={() => setDeleting(item)}
                            className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
                          >
                            <IconTrash size={14} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : (
        <ul className="divide-y divide-[var(--line-soft)] overflow-hidden rounded-2xl border border-[var(--line)] bg-white">
          {filtered.map((item) => {
            const aff = item.affiliateId ? affiliateMap.get(item.affiliateId) : null;
            return (
              <li
                key={item.id}
                className={`flex items-start justify-between gap-3 px-3.5 py-3 transition ${
                  item.isActive ? "" : "bg-[var(--paper)]/70 opacity-75"
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-extrabold text-[var(--ink)]">{item.name}</span>
                    {!item.isActive ? (
                      <span className="rounded-full bg-[var(--warn-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--warn)]">
                        已下架
                      </span>
                    ) : null}
                    {aff || item.affiliateUrl ? (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                        導購{aff ? `：${aff.label}` : ""}
                      </span>
                    ) : null}
                    {item.tags.map((tagId) => (
                      <span
                        key={tagId}
                        className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                          tagId === ESSENTIAL_LOCK_TAG
                            ? "bg-[var(--gold-soft)] text-[var(--accent-gold)]"
                            : "bg-[var(--paper-subtle)] text-[var(--ink-soft)]"
                        }`}
                      >
                        {tagId === ESSENTIAL_LOCK_TAG ? "必帶" : (SAFETY_TAGS[tagId]?.label ?? tagId)}
                      </span>
                    ))}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                    {categoryName(item.categoryId)} ·{" "}
                    {item.bagPrefs.includes("digital_docs")
                      ? "電子檔"
                      : item.defaultBag === "personal"
                        ? "隨身"
                        : "主行李"}
                    {item.description ? ` · ${item.description}` : ""}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    title={item.isActive ? "點此下架" : "點此重新上架"}
                    onClick={() => {
                      actions.upsertItem({ ...item, isActive: !item.isActive });
                      onNotice(item.isActive ? `已下架「${item.name}」` : `已上架「${item.name}」`);
                    }}
                    className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                      item.isActive
                        ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)] hover:bg-[var(--accent-soft)]"
                        : "border-[var(--line)] bg-white text-[var(--ink-muted)] hover:border-[var(--accent)] hover:text-[var(--accent)]"
                    }`}
                  >
                    {item.isActive ? "上架中" : "已下架"}
                  </button>
                  <button
                    type="button"
                    aria-label={`編輯 ${item.name}`}
                    onClick={() => setEditing(item)}
                    className="icon-btn !h-8 !w-8 !rounded-lg"
                  >
                    <IconEdit size={14} />
                  </button>
                  <button
                    type="button"
                    aria-label={`刪除 ${item.name}`}
                    onClick={() => setDeleting(item)}
                    className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
        )
      ) : (
        <div className="wire-card py-10 text-center text-xs font-semibold text-[var(--ink-muted)]">
          沒有符合條件的物品
        </div>
      )}

      {/* 新增／編輯 BottomSheet（原地彈出，不再跳回頁面最頂端） */}
      <BottomSheet
        open={Boolean(editing)}
        title={editing && items.some((i) => i.id === editing.id) ? `編輯「${editing.name}」` : "新增物品"}
        onClose={() => {
          setEditing(null);
          onConsumeQuickAdd?.();
        }}
      >
        {editing ? (
          <ItemForm
            key={editing.id}
            value={editing}
            affiliates={affiliates}
            blogPosts={blogPosts}
            initialCountryLinks={(catalog.countryLinks ?? []).filter((l) => l.itemId === editing.id)}
            onCancel={() => {
              setEditing(null);
              onConsumeQuickAdd?.();
            }}
            onSave={(item, countryLinks) => {
              const trimmedName = item.name.trim();
              if (!trimmedName) {
                onNotice("物品名稱不能空白");
                return;
              }
              const duplicate = catalog.items.some(
                (entry) =>
                  entry.id !== item.id &&
                  entry.name.trim().toLowerCase() === trimmedName.toLowerCase(),
              );
              if (duplicate) {
                onNotice(`物品庫已存在「${trimmedName}」，請使用不同名稱`);
                return;
              }
              actions.upsertItem({ ...item, name: trimmedName });
              actions.setItemCountryLinks(item.id, countryLinks);
              setEditing(null);
              onConsumeQuickAdd?.();
              onNotice(`已儲存「${trimmedName}」（記得點「發布至雲端」生效）`);
            }}
          />
        ) : null}
      </BottomSheet>

      {/* 刪除二次確認 BottomSheet */}
      <BottomSheet
        open={Boolean(deleting)}
        title="確定要刪除這項物品嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              即將刪除「<strong className="text-[var(--ink)]">{deleting.name}</strong>」及其專屬出現規則。若只是暫時不顯示，建議改用「下架」保留資料。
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
                  actions.removeItem(target.id);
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

const SAFETY_TAG_ENTRIES = Object.entries(SAFETY_TAGS);

function ItemForm({
  value,
  affiliates,
  blogPosts,
  initialCountryLinks,
  onSave,
  onCancel,
}: {
  value: CatalogItemRow;
  affiliates: CatalogAffiliate[];
  blogPosts: BlogPost[];
  initialCountryLinks: CatalogItemCountryLink[];
  onSave: (item: CatalogItemRow, countryLinks: CatalogItemCountryLink[]) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [countryLinks, setCountryLinks] = useState<CatalogItemCountryLink[]>(initialCountryLinks);
  const [formError, setFormError] = useState("");
  const activeAffiliates = affiliates.filter((entry) => entry.isActive);
  const presetSubgroups = getSubgroupOptions(draft.categoryId);
  const defaultSubgroup = resolveDefaultSubgroup(draft.categoryId, draft.name);
  const initialCustomMode = Boolean(
    value.subgroup && !getSubgroupOptions(value.categoryId).includes(value.subgroup),
  );
  const [customSubgroupMode, setCustomSubgroupMode] = useState(initialCustomMode);

  function toggleTag(tagId: string) {
    setDraft((prev) => ({
      ...prev,
      tags: prev.tags.includes(tagId)
        ? prev.tags.filter((entry) => entry !== tagId)
        : [...prev.tags, tagId],
    }));
  }

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const guideUrlTrimmed = (draft.guideUrl ?? "").trim();
        if (guideUrlTrimmed && !isSafeExternalUrl(guideUrlTrimmed, false)) {
          setFormError("介紹文章連結僅允許 https:// 開頭的安全網址");
          return;
        }
        const cleanedLinks: CatalogItemCountryLink[] = [];
        for (const link of countryLinks) {
          const linkGuide = (link.guideUrl ?? "").trim();
          if (linkGuide && !isSafeExternalUrl(linkGuide, false)) {
            setFormError(`依國家導購（${link.countryCode}）的文章連結僅允許 https:// 開頭的安全網址`);
            return;
          }
          cleanedLinks.push({
            ...link,
            countryCode: link.countryCode.trim().toUpperCase() || "JP",
            guideUrl: linkGuide || null,
            buttonText: link.buttonText.trim(),
            priority: Number(link.priority) || 10,
          });
        }
        setFormError("");
        const affiliate = activeAffiliates.find((entry) => entry.id === draft.affiliateId) ?? null;
        onSave(
          {
            ...draft,
            name: draft.name.trim(),
            subgroup: draft.subgroup?.trim() || null,
            description: draft.description.trim(),
            note: draft.note.trim(),
            templateKey: draft.templateKey?.trim() || null,
            tags: draft.tags.filter(Boolean),
            affiliateUrl: affiliate?.url ?? (draft.affiliateUrl?.trim() || null),
            guideUrl: guideUrlTrimmed || null,
          },
          cleanedLinks,
        );
      }}
    >
      <ErrorText>{formError}</ErrorText>
      <label className="wire-field">
        物品名稱
        <input
          value={draft.name}
          onChange={(event) => setDraft({ ...draft, name: event.target.value })}
          placeholder="例：萬國轉接頭（台灣用語、不加斜線）"
          required
        />
      </label>

      <div className="grid grid-cols-2 gap-2.5">
        <label className="wire-field">
          所屬分類
          <select
            value={draft.categoryId}
            onChange={(event) => {
              const nextCat = event.target.value;
              const nextPresets = getSubgroupOptions(nextCat);
              const keepSubgroup =
                draft.subgroup && nextPresets.includes(draft.subgroup) ? draft.subgroup : null;
              setDraft({ ...draft, categoryId: nextCat, subgroup: keepSubgroup });
              setCustomSubgroupMode(false);
            }}
          >
            {systemCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </label>

        <label className="wire-field">
          預設放置區
          <select
            value={draft.bagPrefs.includes("digital_docs") ? "digital_docs" : draft.defaultBag}
            onChange={(event) => {
              const v = event.target.value as "personal" | "main" | "digital_docs";
              if (v === "digital_docs") {
                const rest = draft.bagPrefs.filter((p) => p !== "digital_docs");
                setDraft({
                  ...draft,
                  defaultBag: "personal",
                  bagPrefs: ["digital_docs", ...rest],
                });
              } else {
                setDraft({
                  ...draft,
                  defaultBag: v,
                  bagPrefs: draft.bagPrefs.filter((p) => p !== "digital_docs"),
                });
              }
            }}
          >
            <option value="personal">隨身包</option>
            <option value="main">主行李箱</option>
            <option value="digital_docs">電子檔（出國專屬）</option>
          </select>
        </label>
      </div>

      {/* 可放箱包（允許放入的包款多選，控制前台建立與換包範圍） */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-bold text-[var(--ink-soft)]">
            可放箱包（允許放入的包款，可複選）
          </p>
          {draft.bagPrefs.length > 0 ? (
            <button
              type="button"
              onClick={() => setDraft({ ...draft, bagPrefs: [] })}
              className="text-[11px] font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
            >
              清空（不限實體包）
            </button>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: "digital_docs" as BagPref, label: DIGITAL_DOCS_BAG_NAME },
            ...BAG_TYPES.map((b) => ({ id: b.id as BagPref, label: b.label })),
          ].map((entry) => {
            const active = draft.bagPrefs.includes(entry.id);
            return (
              <button
                key={entry.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    bagPrefs: active
                      ? prev.bagPrefs.filter((p) => p !== entry.id)
                      : [...prev.bagPrefs, entry.id],
                  }))
                }
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                {active ? <IconCheck size={10} /> : null}
                <span>{entry.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 子分組設定（支援選現有子分組或自訂） */}
      <div className="flex flex-col gap-2">
        <label className="wire-field">
          子分組（顯示於分類內的小標）
          <select
            value={customSubgroupMode ? "__custom__" : (draft.subgroup ?? "")}
            onChange={(event) => {
              const v = event.target.value;
              if (v === "__custom__") {
                setCustomSubgroupMode(true);
                setDraft({ ...draft, subgroup: draft.subgroup ?? "" });
              } else {
                setCustomSubgroupMode(false);
                setDraft({ ...draft, subgroup: v || null });
              }
            }}
          >
            <option value="">
              自動依預設（目前：{defaultSubgroup ?? "其他／自訂"}）
            </option>
            {presetSubgroups.map((label) => (
              <option key={label} value={label}>
                {label}
              </option>
            ))}
            <option value="__custom__">＋ 自訂子分組名稱…</option>
          </select>
        </label>
        {customSubgroupMode ? (
          <input
            value={draft.subgroup ?? ""}
            onChange={(event) => setDraft({ ...draft, subgroup: event.target.value })}
            placeholder="輸入自訂子分組小標，例如：生理用品、美髮工具"
            className="w-full rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm outline-none focus:border-[var(--accent)]"
          />
        ) : null}
      </div>

      <label className="wire-field">
        簡短說明
        <input
          value={draft.description}
          onChange={(event) => setDraft({ ...draft, description: event.target.value })}
          placeholder="顯示在物品下方的提醒文字"
        />
      </label>

      <label className="wire-field">
        綁定導購連結（例如：蝦皮買）
        <select
          value={draft.affiliateId ?? ""}
          onChange={(event) => setDraft({ ...draft, affiliateId: event.target.value || null })}
        >
          <option value="">不綁定導購</option>
          {activeAffiliates.map((affiliate) => (
            <option key={affiliate.id} value={affiliate.id}>
              {affiliate.label}（{affiliate.platform || "導購"}）
            </option>
          ))}
        </select>
      </label>

      <div className="flex flex-col gap-2">
        <label className="wire-field">
          介紹文章連結（選填，前台固定顯示「看介紹 ↗」）
          {blogPosts.length > 0 ? (
            <select
              value={
                blogPosts.find(
                  (post) => `https://ezpakku.vercel.app/blog/${post.slug}` === (draft.guideUrl ?? "").trim(),
                )?.slug ?? ""
              }
              onChange={(event) => {
                const slug = event.target.value;
                if (!slug) return;
                setFormError("");
                setDraft({ ...draft, guideUrl: `https://ezpakku.vercel.app/blog/${slug}` });
              }}
            >
              <option value="">從已發布部落格文章選擇…</option>
              {blogPosts.map((post) => (
                <option key={post.id} value={post.slug}>
                  {post.title}（/blog/{post.slug}）
                </option>
              ))}
            </select>
          ) : null}
          <input
            type="url"
            value={draft.guideUrl ?? ""}
            onChange={(event) => {
              setFormError("");
              setDraft({ ...draft, guideUrl: event.target.value });
            }}
            placeholder="https://ezpakku.vercel.app/blog/..."
          />
        </label>
      </div>

      {/* 依國家／區域導購對照（例如日本 eSIM、韓國 eSIM） */}
      <div className="space-y-2 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]/70 p-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-xs font-black text-[var(--ink)]">
              依國家導購與文章（{countryLinks.length} 筆）
            </p>
            <p className="text-[11px] text-[var(--ink-soft)]">
              旅人選到對應國家時自動切換；未對到時退回上方預設導購
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setCountryLinks((prev) => [
                ...prev,
                {
                  id: newId("cl"),
                  itemId: draft.id,
                  countryCode: "JP",
                  affiliateId: activeAffiliates[0]?.id ?? null,
                  guideUrl: null,
                  buttonText: "",
                  priority: (prev.length + 1) * 10,
                },
              ])
            }
            className="wire-btn !min-h-[34px] shrink-0 gap-1 !px-2.5 !py-1 !text-xs"
          >
            <IconPlus size={13} />
            <span>新增國家</span>
          </button>
        </div>

        {countryLinks.length > 0 ? (
          <div className="space-y-2">
            {countryLinks.map((link, idx) => (
              <div
                key={link.id}
                className="flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-white p-2.5"
              >
                <div className="flex items-center gap-2">
                  <select
                    aria-label="國家或區域"
                    value={link.countryCode}
                    onChange={(event) => {
                      const nextCode = event.target.value;
                      setCountryLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, countryCode: nextCode } : row)),
                      );
                    }}
                    className="min-h-[36px] flex-1 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 text-xs font-bold"
                  >
                    {COUNTRY_LINK_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.label}（{opt.code}）
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    aria-label="排序"
                    value={link.priority}
                    onChange={(event) => {
                      const val = Number(event.target.value) || 10;
                      setCountryLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, priority: val } : row)),
                      );
                    }}
                    placeholder="排序"
                    className="min-h-[36px] w-16 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2 text-center text-xs font-bold"
                    title="排序（數字小在前）"
                  />
                  <button
                    type="button"
                    aria-label="刪除國家設定"
                    onClick={() =>
                      setCountryLinks((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--line-soft)] text-[var(--warn)] hover:bg-[var(--warn-soft)]"
                  >
                    <IconTrash size={13} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <select
                    aria-label="國家導購連結"
                    value={link.affiliateId ?? ""}
                    onChange={(event) => {
                      const val = event.target.value || null;
                      setCountryLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, affiliateId: val } : row)),
                      );
                    }}
                    className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2 text-xs"
                  >
                    <option value="">沿用預設導購</option>
                    {activeAffiliates.map((aff) => (
                      <option key={aff.id} value={aff.id}>
                        {aff.label}
                      </option>
                    ))}
                  </select>

                  <input
                    aria-label="國家按鈕文字"
                    value={link.buttonText}
                    onChange={(event) => {
                      const val = event.target.value;
                      setCountryLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, buttonText: val } : row)),
                      );
                    }}
                    placeholder="按鈕字（留白自動組字）"
                    maxLength={24}
                    className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2.5 text-xs"
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  {blogPosts.length > 0 ? (
                    <select
                      aria-label="選擇該國介紹文章"
                      value={
                        blogPosts.find(
                          (post) =>
                            `https://ezpakku.vercel.app/blog/${post.slug}` === (link.guideUrl ?? "").trim(),
                        )?.slug ?? ""
                      }
                      onChange={(event) => {
                        const slug = event.target.value;
                        if (!slug) return;
                        setFormError("");
                        setCountryLinks((prev) =>
                          prev.map((row, i) =>
                            i === idx
                              ? { ...row, guideUrl: `https://ezpakku.vercel.app/blog/${slug}` }
                              : row,
                          ),
                        );
                      }}
                      className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2 text-xs"
                    >
                      <option value="">選擇已發布介紹文章帶入…</option>
                      {blogPosts.map((post) => (
                        <option key={post.id} value={post.slug}>
                          {post.title}（/blog/{post.slug}）
                        </option>
                      ))}
                    </select>
                  ) : null}
                  <input
                    type="url"
                    aria-label="該國介紹文章網址"
                    value={link.guideUrl ?? ""}
                    onChange={(event) => {
                      setFormError("");
                      const val = event.target.value;
                      setCountryLinks((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, guideUrl: val } : row)),
                      );
                    }}
                    placeholder="該國介紹文章 https://ezpakku.vercel.app/blog/..."
                    className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2.5 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {/* 安檢與必帶標籤改為直覺中文膠囊點選 */}
      <div className="space-y-1.5">
        <p className="text-xs font-bold text-[var(--ink-soft)]">航空安檢與必帶提醒標籤（可複選）</p>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => toggleTag(ESSENTIAL_LOCK_TAG)}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
              draft.tags.includes(ESSENTIAL_LOCK_TAG)
                ? "border-[var(--accent-gold)] bg-[var(--accent-gold)] text-white"
                : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
            }`}
          >
            {draft.tags.includes(ESSENTIAL_LOCK_TAG) ? <IconCheck size={11} /> : null}
            <span>必帶（移出二次確認）</span>
          </button>
          {SAFETY_TAG_ENTRIES.map(([id, tag]) => {
            const active = draft.tags.includes(id);
            return (
              <button
                key={id}
                type="button"
                onClick={() => toggleTag(id)}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition ${
                  active
                    ? tag.forbidChecked
                      ? "border-[var(--warn)] bg-[var(--warn)] text-white"
                      : "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                {active ? <IconCheck size={11} /> : null}
                <span>{tag.title}</span>
              </button>
            );
          })}
        </div>
      </div>

      <label className="flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 text-sm font-bold text-[var(--ink)]">
        <span>前台顯示（上架中）</span>
        <input
          type="checkbox"
          className="h-4 w-4 accent-[var(--accent)]"
          checked={draft.isActive}
          onChange={(event) => setDraft({ ...draft, isActive: event.target.checked })}
        />
      </label>

      {/* 工程欄位收進折疊區，平時不干擾 */}
      <details className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]/60 px-3 py-2 text-xs">
        <summary className="cursor-pointer font-bold text-[var(--ink-muted)]">進階設定（選填）</summary>
        <div className="mt-2.5 flex flex-col gap-2.5">
          <label className="wire-field">
            清單備註預設值
            <input
              value={draft.note}
              onChange={(event) => setDraft({ ...draft, note: event.target.value })}
              placeholder="加入打包清單時預填的備註"
            />
          </label>
          <label className="wire-field">
            規則對應代碼（template key）
            <input
              value={draft.templateKey ?? ""}
              onChange={(event) => setDraft({ ...draft, templateKey: event.target.value })}
              placeholder="例如 passport（一般新增可留白）"
            />
          </label>
        </div>
      </details>

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn flex-1" onClick={onCancel}>
          取消
        </button>
        <button type="submit" className="wire-btn wire-btn-primary flex-1">
          儲存變更
        </button>
      </div>
    </form>
  );
}
