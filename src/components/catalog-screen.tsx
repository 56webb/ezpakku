"use client";

import { useEffect, useMemo, useState } from "react";
import { useCatalog } from "@/hooks/use-catalog";
import { fetchCloudCatalog } from "@/lib/catalog/cloud";
import { updateCatalog } from "@/lib/catalog/local";
import { canonicalItemRank, groupBySubgroup } from "@/lib/item-subgroups";
import { SAFETY_TAGS } from "@/lib/rules/generator";
import { matchesItemQuery } from "@/lib/search-synonyms";
import { systemCategories } from "@/lib/seed";
import { IconSearch } from "@/components/icons";
import { BottomNav, Phone } from "@/components/ui";

export function CatalogScreen() {
  const catalog = useCatalog();
  const [query, setQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  const items = useMemo(
    () => catalog?.items.filter((item) => item.isActive) ?? [],
    [catalog],
  );
  const affiliates = useMemo(() => catalog?.affiliates ?? [], [catalog]);

  useEffect(() => {
    let cancelled = false;
    void fetchCloudCatalog().then((cloud) => {
      if (cancelled || !cloud?.items?.length) return;
      updateCatalog((current) => ({
        ...current,
        items: cloud.items ?? current.items,
        affiliates: cloud.affiliates ?? current.affiliates,
      }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const q = query.trim().toLowerCase();
  const visibleCategories = useMemo(
    () => systemCategories.filter((cat) => items.some((item) => item.categoryId === cat.id)),
    [items],
  );
  const filteredItems = useMemo(
    () =>
      items
        .filter((item) => {
          if (activeCategory !== "all" && item.categoryId !== activeCategory) return false;
          if (!q) return true;
          return matchesItemQuery(q, item.name, item.description ?? "");
        })
        .sort((a, b) => {
          if (a.categoryId !== b.categoryId) {
            const ca = systemCategories.findIndex((c) => c.id === a.categoryId);
            const cb = systemCategories.findIndex((c) => c.id === b.categoryId);
            return ca - cb;
          }
          return canonicalItemRank(a.categoryId, a.name) - canonicalItemRank(b.categoryId, b.name);
        }),
    [activeCategory, items, q],
  );

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div>
            <p className="brand-mark">CATALOG</p>
            <h1 className="text-lg font-black text-[var(--ink)]">所有物品庫</h1>
          </div>
          <span className="tabular rounded-full bg-[var(--paper-subtle)] px-3 py-1 text-xs font-bold text-[var(--ink-soft)]">
            {q || activeCategory !== "all" ? `顯示 ${filteredItems.length} / ${items.length} 項` : `共 ${items.length} 項`}
          </span>
        </header>
      }
      footer={<BottomNav />}
    >
      <main className="mx-auto flex max-w-[860px] flex-col gap-3 p-4 pb-8">
        {/* 搜尋與分類膠囊 */}
        <div className="wire-card flex flex-col gap-2.5">
          <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2">
            <IconSearch size={15} className="text-[var(--ink-soft)]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜尋旅行物品、說明或關鍵字…"
              className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
            />
          </label>

          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            <button
              type="button"
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                activeCategory === "all"
                  ? "bg-[var(--ink)] text-white"
                  : "border border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
              }`}
            >
              全部
            </button>
            {visibleCategories.map((category) => (
              <button
                key={category.id}
                type="button"
                onClick={() => setActiveCategory(category.id)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
                  activeCategory === category.id
                    ? "bg-[var(--accent)] text-white"
                    : "border border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
                }`}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>

        {/* 物品卡片格線 */}
        {!catalog ? (
          <p className="py-8 text-center text-sm font-medium text-[var(--ink-soft)]">載入物品庫中…</p>
        ) : filteredItems.length === 0 ? (
          <p className="wire-card py-8 text-center text-sm font-medium text-[var(--ink-soft)]">
            沒有符合條件的物品。
          </p>
        ) : !q && activeCategory !== "all" ? (
          <div className="flex flex-col gap-4">
            {groupBySubgroup(activeCategory, filteredItems, (item) => item.name, (item) => item.subgroup).map((group) => (
              <div key={group.label || "default"} className="flex flex-col gap-2">
                {group.label ? (
                  <p className="px-1 text-xs font-extrabold tracking-wide text-[var(--ink-muted)]">
                    {group.label}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {group.rows.map((item) => {
                    const catName =
                      systemCategories.find((c) => c.id === item.categoryId)?.name ?? "其他";
                    const affiliate = item.affiliateId
                      ? affiliates.find((entry) => entry.id === item.affiliateId && entry.isActive)
                      : null;
                    const url = affiliate?.url ?? item.affiliateUrl;
                    const hasRealUrl = Boolean(url && !url.includes("example.com"));
                    const tags = item.tags ?? [];

                    return (
                      <article key={item.id} className="wire-card flex flex-col justify-between gap-2">
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="text-sm font-extrabold text-[var(--ink)]">{item.name}</h2>
                            <span className="shrink-0 rounded-md bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
                              {catName}
                            </span>
                          </div>
                          {tags.length > 0 ? (
                            <div className="mt-1.5 flex flex-wrap gap-1">
                              {tags.map((tagId) => {
                                const tag = SAFETY_TAGS[tagId];
                                return (
                                  <span
                                    key={tagId}
                                    className={`tag-chip ${tag?.forbidChecked ? "is-danger" : ""}`}
                                  >
                                    {tag?.label ?? tagId}
                                  </span>
                                );
                              })}
                            </div>
                          ) : null}
                          {item.description ? (
                            <p className="mt-1.5 text-xs leading-5 text-[var(--ink-soft)]">
                              {item.description}
                            </p>
                          ) : null}
                        </div>
                        {hasRealUrl && url ? (
                          <a
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)]"
                          >
                            精選推薦 ↗
                          </a>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {filteredItems.map((item) => {
              const catName =
                systemCategories.find((c) => c.id === item.categoryId)?.name ?? "其他";
              const affiliate = item.affiliateId
                ? affiliates.find((entry) => entry.id === item.affiliateId && entry.isActive)
                : null;
              const url = affiliate?.url ?? item.affiliateUrl;
              const hasRealUrl = Boolean(url && !url.includes("example.com"));
              const tags = item.tags ?? [];

              return (
                <article key={item.id} className="wire-card flex flex-col justify-between gap-2">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="text-sm font-extrabold text-[var(--ink)]">{item.name}</h2>
                      <span className="shrink-0 rounded-md bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
                        {catName}
                      </span>
                    </div>
                    {tags.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {tags.map((tagId) => {
                          const tag = SAFETY_TAGS[tagId];
                          return (
                            <span
                              key={tagId}
                              className={`tag-chip ${tag?.forbidChecked ? "is-danger" : ""}`}
                            >
                              {tag?.label ?? tagId}
                            </span>
                          );
                        })}
                      </div>
                    ) : null}
                    {item.description ? (
                      <p className="mt-1.5 text-xs leading-5 text-[var(--ink-soft)]">
                        {item.description}
                      </p>
                    ) : null}
                  </div>
                  {hasRealUrl && url ? (
                    <a
                      data-testid="item-affiliate"
                      className="text-xs font-extrabold text-[var(--accent)] hover:underline"
                      href={url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      查看推薦裝備 ↗
                    </a>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </Phone>
  );
}
