"use client";

import { useCallback, useEffect, useState } from "react";
import type { AdminStatsResponse } from "@/app/api/admin/stats/route";
import { IconPlus } from "@/components/icons";
import { useCatalog } from "@/hooks/use-catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type Props = {
  onQuickAddItem: (name: string) => void;
  onQuickAddGuide?: (country: string) => void;
};

const SLOT_LABELS: Record<string, string> = {
  area_a: "A 區物品旁",
  area_b: "B 區電子檔",
  area_c: "C 區入境須知",
  blog_cta: "部落格導購",
};

export function OverviewPanel({ onQuickAddItem, onQuickAddGuide }: Props) {
  const catalog = useCatalog();
  const cloudReady = isSupabaseConfigured();
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(cloudReady);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!cloudReady) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stats", { cache: "no-store" });
      if (!res.ok) {
        setError("暫時無法讀取雲端統計（請確認以管理員帳號登入）");
        setLoading(false);
        return;
      }
      const data = (await res.json()) as AdminStatsResponse;
      setStats(data);
    } catch {
      setError("網路異常，無法讀取統計資料");
    } finally {
      setLoading(false);
    }
  }, [cloudReady]);

  useEffect(() => {
    if (!cloudReady) return;
    let active = true;
    fetch("/api/admin/stats", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setError("暫時無法讀取雲端統計（請確認以管理員帳號登入）");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as AdminStatsResponse;
        if (!active) return;
        setStats(data);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("網路異常，無法讀取統計資料");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cloudReady]);

  if (!catalog) return null;

  const activeItems = catalog.items.filter((i) => i.isActive).length;
  const inactiveItems = catalog.items.length - activeItems;
  const boundAffiliates = catalog.items.filter((i) => i.isActive && (i.affiliateId || i.affiliateUrl)).length;
  const maxDest = stats?.topDestinations[0]?.count ?? 1;

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">營運總覽</h2>
          <p className="text-xs text-[var(--ink-soft)]">即時掌握會員成長、熱門目的地與用戶自訂物品需求</p>
        </div>
        {cloudReady ? (
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="wire-btn min-h-8 px-3 py-1 text-xs"
          >
            {loading ? "更新中…" : "重新整理"}
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="rounded-2xl border border-[var(--warn)]/35 bg-[var(--warn-soft)] px-4 py-3 text-xs font-bold text-[var(--warn)]">
          {error}
        </div>
      ) : null}

      {/* 4 格核心 KPI */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="wire-card flex flex-col gap-1 !p-3.5">
          <span className="text-[11px] font-bold text-[var(--ink-soft)]">總會員數</span>
          <span className="tabular text-2xl font-black text-[var(--ink)]">
            {stats ? stats.usersTotal : cloudReady ? "—" : "本機"}
          </span>
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {stats ? `Google ${stats.usersGoogle} · LINE ${stats.usersLine}` : "需連線雲端"}
          </span>
        </div>

        <div className="wire-card flex flex-col gap-1 !p-3.5">
          <span className="text-[11px] font-bold text-[var(--ink-soft)]">累積旅程</span>
          <span className="tabular text-2xl font-black text-[var(--accent)]">
            {stats ? stats.journeysTotal : cloudReady ? "—" : "本機"}
          </span>
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
            {stats ? `近 7 天新增 ${stats.journeysLast7d} 趟` : "需連線雲端"}
          </span>
        </div>

        <div className="wire-card flex flex-col gap-1 !p-3.5">
          <span className="text-[11px] font-bold text-[var(--ink-soft)]">上架物品</span>
          <span className="tabular text-2xl font-black text-[var(--ink)]">{activeItems}</span>
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
            已下架 {inactiveItems} 項
          </span>
        </div>

        <div className="wire-card flex flex-col gap-1 !p-3.5">
          <span className="text-[11px] font-bold text-[var(--ink-soft)]">已綁導購物品</span>
          <span className="tabular text-2xl font-black text-[var(--accent-strong)]">{boundAffiliates}</span>
          <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
            共 {catalog.affiliates.filter((a) => a.isActive).length} 條啟用導購
          </span>
        </div>
      </div>

      {/* 攻略與導購點擊排行 ＋ 熱門國家覆蓋率與斷鏈健檢 */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="wire-card flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-black text-[var(--ink)]">攻略與導購點擊排行</h3>
              <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-soft)]">
                自動排除管理員本人測試點擊，追蹤清單導流到部落格導購
              </p>
            </div>
            <div className="text-right">
              <p className="tabular text-lg font-black text-[var(--accent)]">
                {stats ? stats.clicksTotal : "—"}
              </p>
              <p className="text-[10.5px] font-semibold text-[var(--ink-muted)]">
                {stats ? `近 7 天 ${stats.clicksLast7d} 次` : ""}
              </p>
            </div>
          </div>

          {stats ? (
            <div className="grid grid-cols-4 gap-1.5 rounded-xl bg-[var(--paper)] p-2 text-center">
              {(["area_a", "area_b", "area_c", "blog_cta"] as const).map((slotKey) => (
                <div key={slotKey} className="flex flex-col gap-0.5">
                  <span className="text-[10px] font-bold text-[var(--ink-soft)]">
                    {SLOT_LABELS[slotKey]}
                  </span>
                  <span className="tabular text-sm font-black text-[var(--ink)]">
                    {stats.clicksBySlot[slotKey]}
                  </span>
                </div>
              ))}
            </div>
          ) : null}

          {stats && stats.topClicks.length > 0 ? (
            <ul className="divide-y divide-[var(--line-soft)]">
              {stats.topClicks.map((entry, idx) => (
                <li
                  key={`${entry.slot}-${entry.targetUrl}-${idx}`}
                  className="flex items-center justify-between gap-2 py-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="rounded-full bg-[var(--paper-subtle)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--ink-soft)]">
                        {SLOT_LABELS[entry.slot] ?? entry.slot}
                      </span>
                      {entry.country ? (
                        <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                          {entry.country}
                        </span>
                      ) : null}
                      <span className="truncate text-xs font-bold text-[var(--ink)]">
                        {entry.label}
                      </span>
                    </div>
                  </div>
                  <span className="tabular shrink-0 text-xs font-black text-[var(--accent-strong)]">
                    {entry.count} 次
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
              {loading ? "讀取中…" : "尚未有旅人點擊攻略或導購連結"}
            </p>
          )}
        </div>

        <div className="wire-card flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-black text-[var(--ink)]">熱門國家攻略覆蓋率與斷鏈健檢</h3>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-soft)]">
              優先幫旅人最多、卻尚未覆蓋的出國國家補上文章
            </p>
          </div>

          {stats && stats.brokenGuides.length > 0 ? (
            <div className="rounded-xl border border-[#f5c2b8] bg-[#fff5f2] p-3">
              <p className="text-[11px] font-extrabold text-[#a63420]">
                發現 {stats.brokenGuides.length} 筆站內攻略連結異常（旅人點入會 404）
              </p>
              <ul className="mt-1.5 flex flex-col gap-1 text-[11.5px] text-[var(--ink)]">
                {stats.brokenGuides.map((b) => (
                  <li key={b.id} className="leading-4">
                    <span className="font-extrabold">{b.title}</span>（{b.scopeLabel}）→{" "}
                    <code className="rounded bg-white px-1 text-[10.5px]">{b.blogUrl}</code>{" "}
                    <span className="font-bold text-[#a63420]">
                      {b.reason === "draft" ? "文章尚未發布（草稿）" : "找不到對應文章"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : stats ? (
            <div className="rounded-xl border border-[#cfe3d9] bg-[var(--accent-soft)]/35 px-3 py-2 text-[11px] font-bold text-[var(--accent-strong)]">
              目前所有上架中的站內攻略連結皆正常，無 404 斷鏈。
            </div>
          ) : null}

          {stats && stats.countryCoverage.length > 0 ? (
            <ul className="divide-y divide-[var(--line-soft)]">
              {stats.countryCoverage.map((row) => (
                <li key={row.country} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <span className="text-xs font-extrabold text-[var(--ink)]">{row.country}</span>
                    <span className="tabular ml-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                      {row.journeyCount} 趟旅程
                    </span>
                  </div>
                  {row.covered ? (
                    <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-strong)]">
                      已覆蓋 {row.activeGuideCount} 篇
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onQuickAddGuide?.(row.country)}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--accent-gold)]/50 bg-[var(--gold-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-gold)] transition hover:brightness-95"
                    >
                      <IconPlus size={11} />
                      <span>補上攻略</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
              {loading ? "讀取中…" : "尚無國外旅程紀錄"}
            </p>
          )}
        </div>
      </div>

      {/* 熱門目的地 & 用戶最常自訂新增物品 */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="wire-card flex flex-col gap-3">
          <h3 className="text-sm font-black text-[var(--ink)]">最熱門目的地（Top 8）</h3>
          {stats && stats.topDestinations.length > 0 ? (
            <ul className="flex flex-col gap-2">
              {stats.topDestinations.map((dest, idx) => {
                const pct = Math.max(8, Math.round((dest.count / maxDest) * 100));
                return (
                  <li key={dest.name} className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-[var(--ink)]">
                        {idx + 1}. {dest.name}
                      </span>
                      <span className="tabular text-[var(--ink-soft)]">{dest.count} 趟</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--paper-subtle)]">
                      <div
                        className="h-full rounded-full bg-[var(--accent)]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
              {loading ? "讀取中…" : "尚無雲端旅程統計資料"}
            </p>
          )}
        </div>

        <div className="wire-card flex flex-col gap-3">
          <div>
            <h3 className="text-sm font-black text-[var(--ink)]">用戶最常手動新增的物品</h3>
            <p className="mt-0.5 text-[11px] font-medium text-[var(--ink-soft)]">
              點「上架」可直接加進官方物品庫，順便綁定導購連結
            </p>
          </div>
          {stats && stats.topCustomItems.length > 0 ? (
            <ul className="divide-y divide-[var(--line-soft)]">
              {stats.topCustomItems.map((entry) => {
                const alreadyInCatalog = catalog.items.some(
                  (item) => item.name.trim() === entry.name.trim(),
                );
                return (
                  <li key={entry.name} className="flex items-center justify-between gap-2 py-2">
                    <div className="min-w-0">
                      <span className="truncate text-xs font-bold text-[var(--ink)]">{entry.name}</span>
                      <span className="tabular ml-2 text-[11px] font-semibold text-[var(--ink-muted)]">
                        {entry.count} 次
                      </span>
                    </div>
                    {alreadyInCatalog ? (
                      <span className="shrink-0 rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--ink-muted)]">
                        已在物品庫
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickAddItem(entry.name)}
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[var(--accent)]/40 bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[#d2ebdf]"
                      >
                        <IconPlus size={11} />
                        <span>上架</span>
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="py-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
              {loading ? "讀取中…" : "目前沒有用戶自訂新增紀錄"}
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
