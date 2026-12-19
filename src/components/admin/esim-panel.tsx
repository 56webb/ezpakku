"use client";

import { useCallback, useEffect, useState } from "react";
import type { BlogPost } from "@/lib/blog";
import {
  ESIM_COUNTRY_PRESETS,
  ESIM_REGIONS,
  getGuideTopicMeta,
  GUIDE_TOPICS,
  GUIDE_TRIGGER_OPTIONS,
  type EsimRecommendation,
  type EsimScopeType,
  type GuideTopic,
  type GuideTriggerCondition,
} from "@/lib/esim-recommendations";
import { BottomSheet, ErrorText } from "@/components/ui";

type Draft = {
  id?: string;
  topic: GuideTopic;
  scopeType: EsimScopeType;
  scopeValue: string;
  title: string;
  badge: string;
  shortPitch: string;
  detailPitch: string;
  blogUrl: string;
  ctaLabel: string;
  promoCode: string;
  matchKeywords: string;
  triggerCondition: GuideTriggerCondition;
  sortOrder: string;
  isActive: boolean;
};

const DEFAULT_META = getGuideTopicMeta("esim");

const EMPTY_DRAFT: Draft = {
  topic: "esim",
  scopeType: "country",
  scopeValue: "日本",
  title: "",
  badge: DEFAULT_META.defaultBadge,
  shortPitch: "",
  detailPitch: "",
  blogUrl: "/blog/",
  ctaLabel: "看實測攻略",
  promoCode: "",
  matchKeywords: DEFAULT_META.defaultKeywords,
  triggerCondition: DEFAULT_META.defaultTrigger,
  sortOrder: "10",
  isActive: true,
};

function scopeLabel(rec: EsimRecommendation): string {
  if (rec.scopeType === "global") return "全球預設";
  if (rec.scopeType === "region") return `區域：${rec.scopeValue}`;
  return `國家：${rec.scopeValue}`;
}

function triggerShortLabel(condition: GuideTriggerCondition): string {
  if (condition === "high_voltage") return "僅 220V／異型插座國";
  if (condition === "long_haul") return "僅長途飛行國";
  if (condition === "winter") return "僅冬季／滑雪";
  if (condition === "beach") return "僅海島／玩水";
  if (condition === "with_kids") return "僅親子行程";
  return "";
}

export function EsimPanel({
  onNotice,
  quickAddCountry,
  onConsumeQuickAdd,
}: {
  onNotice: (msg: string) => void;
  quickAddCountry?: string;
  onConsumeQuickAdd?: () => void;
}) {
  const [items, setItems] = useState<EsimRecommendation[]>([]);
  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [topicFilter, setTopicFilter] = useState<"all" | GuideTopic>("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<Draft | null>(() =>
    quickAddCountry
      ? {
          ...EMPTY_DRAFT,
          scopeType: "country",
          scopeValue: quickAddCountry,
          title: `${quickAddCountry} eSIM 實測攻略`,
        }
      : null,
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (quickAddCountry) onConsumeQuickAdd?.();
  }, [quickAddCountry, onConsumeQuickAdd]);

  const reload = useCallback(async () => {
    try {
      const [esimRes, blogRes] = await Promise.all([
        fetch("/api/admin/esim", { cache: "no-store" }),
        fetch("/api/admin/blog", { cache: "no-store" }),
      ]);
      if (!esimRes.ok) {
        const body = (await esimRes.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "讀取攻略推薦清單失敗");
      } else {
        const data = (await esimRes.json()) as { recommendations?: EsimRecommendation[] };
        setItems(data.recommendations ?? []);
      }
      if (blogRes.ok) {
        const bData = (await blogRes.json()) as { posts?: BlogPost[] };
        setBlogPosts(bData.posts ?? []);
      }
    } catch {
      setError("無法連線讀取攻略推薦清單");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/admin/esim", { cache: "no-store" }),
      fetch("/api/admin/blog", { cache: "no-store" }),
    ])
      .then(async ([esimRes, blogRes]) => {
        if (!active) return;
        if (!esimRes.ok) {
          const body = (await esimRes.json().catch(() => ({}))) as { error?: string };
          setError(body.error || "讀取攻略推薦清單失敗");
        } else {
          const data = (await esimRes.json()) as { recommendations?: EsimRecommendation[] };
          setItems(data.recommendations ?? []);
        }
        if (blogRes.ok) {
          const bData = (await blogRes.json()) as { posts?: BlogPost[] };
          setBlogPosts(bData.posts ?? []);
        }
      })
      .catch(() => {
        if (active) setError("無法連線讀取攻略推薦清單");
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
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/esim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing.id,
          topic: editing.topic,
          scopeType: editing.scopeType,
          scopeValue: editing.scopeType === "global" ? "" : editing.scopeValue.trim(),
          title: editing.title.trim(),
          badge: editing.badge.trim(),
          shortPitch: editing.shortPitch.trim(),
          detailPitch: editing.detailPitch.trim(),
          blogUrl: editing.blogUrl.trim(),
          ctaLabel: editing.ctaLabel.trim() || "看實測攻略",
          promoCode: editing.promoCode.trim(),
          matchKeywords: editing.matchKeywords.trim(),
          triggerCondition: editing.triggerCondition,
          sortOrder: Number(editing.sortOrder) || 10,
          isActive: editing.isActive,
        }),
      });
      const body = (await res.json()) as { recommendation?: EsimRecommendation; error?: string };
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
            ? "已更新各國攻略推薦（立即生效）"
            : "已新增各國攻略推薦（立即生效）"
          : wasEdit
            ? "已更新各國攻略推薦（目前為隱藏狀態）"
            : "已新增各國攻略推薦（目前為隱藏狀態）",
      );
      await reload();
    } catch {
      setError("儲存失敗，請稍後再試");
    } finally {
      setSaving(false);
    }
  }

  const [deleting, setDeleting] = useState<EsimRecommendation | null>(null);

  async function confirmDelete(rec: EsimRecommendation) {
    setDeleting(null);
    setError("");
    try {
      const res = await fetch(`/api/admin/esim?id=${encodeURIComponent(rec.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        setError(body.error || "刪除失敗");
        return;
      }
      onNotice(`已刪除「${rec.title}」`);
      await reload();
    } catch {
      setError("刪除失敗");
    }
  }

  function handleDelete(rec: EsimRecommendation) {
    setDeleting(rec);
  }

  async function handleToggleActive(rec: EsimRecommendation) {
    setError("");
    try {
      const res = await fetch("/api/admin/esim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...rec,
          isActive: !rec.isActive,
        }),
      });
      if (!res.ok) {
        setError("切換狀態失敗");
        return;
      }
      onNotice(rec.isActive ? `已下架「${rec.title}」` : `已上架「${rec.title}」`);
      await reload();
    } catch {
      setError("切換狀態失敗");
    }
  }

  const visibleItems =
    topicFilter === "all" ? items : items.filter((entry) => entry.topic === topicFilter);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--line-soft)] bg-white p-4">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">各國裝備與行前攻略推薦</h2>
          <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
            涵蓋 eSIM、轉接頭、防盜、旅平險、交通卡、行動電源、包中包、長途飛行、季節與親子。存檔即刻生效，A/B/C 三區皆導向你的部落格。
          </p>
        </div>
        <button
          type="button"
          className="wire-btn wire-btn-primary !min-h-[38px] !px-4 !text-xs"
          onClick={() => setEditing({ ...EMPTY_DRAFT })}
        >
          ＋ 新增攻略推薦
        </button>
      </div>

      {/* 主題快速篩選 */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setTopicFilter("all")}
          className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
            topicFilter === "all"
              ? "bg-[var(--ink)] text-white"
              : "border border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
          }`}
        >
          全部（{items.length}）
        </button>
        {GUIDE_TOPICS.map((t) => {
          const count = items.filter((i) => i.topic === t.id).length;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTopicFilter(t.id)}
              className={`rounded-full px-3 py-1 text-[11px] font-extrabold transition ${
                topicFilter === t.id
                  ? "bg-[var(--accent)] text-white"
                  : "border border-[var(--line-soft)] bg-white text-[var(--ink-soft)]"
              }`}
            >
              {t.label}
              {count > 0 ? ` (${count})` : ""}
            </button>
          );
        })}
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
      ) : visibleItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[var(--line)] bg-white p-6 text-center">
          <p className="text-sm font-bold text-[var(--ink)]">這個主題尚未建立推薦</p>
          <p className="mt-1 text-xs text-[var(--ink-soft)]">
            新增後，A 區（對應物品旁）、B 區（電子檔卡片）、C 區（入境須知）都會自動依國家與情境導向你的部落格文章。
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          {visibleItems.map((rec) => {
            const topicMeta = getGuideTopicMeta(rec.topic);
            const triggerText = triggerShortLabel(rec.triggerCondition);
            return (
              <article
                key={rec.id}
                className="rounded-2xl border border-[var(--line-soft)] bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                          rec.isActive
                            ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                            : "bg-[var(--paper-subtle)] text-[var(--ink-muted)]"
                        }`}
                      >
                        {rec.isActive ? "上架中" : "已停用"}
                      </span>
                      <span className="rounded-full bg-[var(--ink)] px-2 py-0.5 text-[10.5px] font-extrabold text-white">
                        {topicMeta.label}
                      </span>
                      <span className="rounded-full bg-[var(--paper)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--ink)]">
                        {scopeLabel(rec)}
                      </span>
                      {triggerText ? (
                        <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-gold)]">
                          {triggerText}
                        </span>
                      ) : null}
                      <span className="text-[10.5px] font-bold text-[var(--ink-muted)]">
                        排序 {rec.sortOrder}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-sm font-black text-[var(--ink)]">{rec.title}</h3>
                    {rec.shortPitch ? (
                      <p className="mt-0.5 text-xs text-[var(--ink-soft)]">B 區：{rec.shortPitch}</p>
                    ) : null}
                    {rec.detailPitch ? (
                      <p className="mt-0.5 text-xs text-[var(--ink-soft)]">C 區：{rec.detailPitch}</p>
                    ) : null}
                    <p className="mt-1 text-[11px] font-semibold text-[var(--accent-strong)]">
                      導向：{rec.blogUrl || "（尚未填寫連結）"}
                      {rec.promoCode ? ` · 折扣碼 ${rec.promoCode}` : ""}
                    </p>
                    {rec.matchKeywords ? (
                      <p className="mt-0.5 text-[11px] text-[var(--ink-muted)]">
                        A 區命中物品關鍵字：{rec.matchKeywords}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      className="wire-btn !min-h-[32px] !px-2.5 !text-[11px]"
                      onClick={() => handleToggleActive(rec)}
                    >
                      {rec.isActive ? "下架" : "上架"}
                    </button>
                    <button
                      type="button"
                      className="wire-btn !min-h-[32px] !px-2.5 !text-[11px]"
                      onClick={() =>
                        setEditing({
                          id: rec.id,
                          topic: rec.topic,
                          scopeType: rec.scopeType,
                          scopeValue: rec.scopeValue,
                          title: rec.title,
                          badge: rec.badge,
                          shortPitch: rec.shortPitch,
                          detailPitch: rec.detailPitch,
                          blogUrl: rec.blogUrl,
                          ctaLabel: rec.ctaLabel,
                          promoCode: rec.promoCode,
                          matchKeywords: rec.matchKeywords || topicMeta.defaultKeywords,
                          triggerCondition: rec.triggerCondition,
                          sortOrder: String(rec.sortOrder),
                          isActive: rec.isActive,
                        })
                      }
                    >
                      編輯
                    </button>
                    <button
                      type="button"
                      className="wire-btn !min-h-[32px] !px-2.5 !text-[11px] text-[var(--warn)]"
                      onClick={() => handleDelete(rec)}
                    >
                      刪除
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <BottomSheet
        open={Boolean(editing)}
        title={editing?.id ? "編輯攻略推薦" : "新增攻略推薦"}
        onClose={() => !saving && setEditing(null)}
      >
        {editing ? (
          <form className="flex flex-col gap-3" onSubmit={handleSave}>
            <ErrorText>{error}</ErrorText>
            <div className="grid grid-cols-2 gap-2">
              <label className="wire-field">
                推薦主題
                <select
                  value={editing.topic}
                  onChange={(e) => {
                    const nextTopic = e.target.value as GuideTopic;
                    const meta = getGuideTopicMeta(nextTopic);
                    setEditing({
                      ...editing,
                      topic: nextTopic,
                      badge: editing.id ? editing.badge : meta.defaultBadge,
                      matchKeywords: meta.defaultKeywords,
                      triggerCondition: meta.defaultTrigger,
                    });
                  }}
                >
                  {GUIDE_TOPICS.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="wire-field">
                觸發條件
                <select
                  value={editing.triggerCondition}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      triggerCondition: e.target.value as GuideTriggerCondition,
                    })
                  }
                >
                  {GUIDE_TRIGGER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="wire-field">
                適用層級
                <select
                  value={editing.scopeType}
                  onChange={(e) => {
                    const nextType = e.target.value as EsimScopeType;
                    setEditing({
                      ...editing,
                      scopeType: nextType,
                      scopeValue:
                        nextType === "global"
                          ? ""
                          : nextType === "region"
                            ? ESIM_REGIONS[0]
                            : ESIM_COUNTRY_PRESETS[0],
                    });
                  }}
                >
                  <option value="country">精準國家</option>
                  <option value="region">區域群組</option>
                  <option value="global">全球預設</option>
                </select>
              </label>

              {editing.scopeType === "country" ? (
                <label className="wire-field">
                  國家名稱
                  <input
                    list="esim-country-presets"
                    value={editing.scopeValue}
                    onChange={(e) => setEditing({ ...editing, scopeValue: e.target.value })}
                    placeholder="例如：日本"
                    required
                  />
                  <datalist id="esim-country-presets">
                    {ESIM_COUNTRY_PRESETS.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </label>
              ) : editing.scopeType === "region" ? (
                <label className="wire-field">
                  區域群組
                  <select
                    value={editing.scopeValue}
                    onChange={(e) => setEditing({ ...editing, scopeValue: e.target.value })}
                  >
                    {ESIM_REGIONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="flex items-end pb-2 text-xs font-semibold text-[var(--ink-soft)]">
                  所有符合觸發條件的國外旅程皆適用
                </div>
              )}
            </div>

            {blogPosts.length > 0 ? (
              <label className="wire-field">
                快速帶入已撰寫的部落格文章
                <select
                  value=""
                  onChange={(e) => {
                    const slug = e.target.value;
                    if (!slug) return;
                    const found = blogPosts.find((p) => p.slug === slug);
                    setEditing({
                      ...editing,
                      blogUrl: `/blog/${slug}`,
                      title: editing.title || found?.title || "",
                      shortPitch: editing.shortPitch || found?.excerpt?.slice(0, 80) || "",
                    });
                  }}
                >
                  <option value="">— 選一篇你的部落格文章自動帶入連結 —</option>
                  {blogPosts.map((post) => (
                    <option key={post.id} value={post.slug}>
                      {post.isPublished ? "● " : "○ "}
                      {post.title}（/blog/{post.slug}）
                    </option>
                  ))}
                </select>
              </label>
            ) : null}

            <label className="wire-field">
              導向部落格文章路徑（A / B / C 區共用）
              <input
                value={editing.blogUrl}
                onChange={(e) => setEditing({ ...editing, blogUrl: e.target.value })}
                placeholder="/blog/europe-security"
                required
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="wire-field col-span-2">
                推薦標題
                <input
                  value={editing.title}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                  placeholder="例如：歐洲防偷配件實測整理"
                  required
                />
              </label>
              <label className="wire-field">
                特色徽章
                <input
                  value={editing.badge}
                  onChange={(e) => setEditing({ ...editing, badge: e.target.value })}
                  placeholder="防偷必看"
                />
              </label>
            </div>

            <label className="wire-field">
              A 區命中物品關鍵字（逗號分隔，清單出現這些字就會掛上文章連結）
              <input
                value={editing.matchKeywords}
                onChange={(e) => setEditing({ ...editing, matchKeywords: e.target.value })}
                placeholder="例如：行動電源,行充 或 轉接頭,變壓器,吹風機"
              />
            </label>

            <label className="wire-field">
              B 區精簡亮點（顯示在電子檔卡片內，建議 1 句話）
              <input
                value={editing.shortPitch}
                onChange={(e) => setEditing({ ...editing, shortPitch: e.target.value })}
                placeholder="例如：實測東京大阪不斷線，掃碼免換卡"
              />
            </label>

            <label className="wire-field">
              C 區完整說明（顯示在入境須知抽屜內，可寫 2～3 句實測重點）
              <textarea
                rows={3}
                value={editing.detailPitch}
                onChange={(e) => setEditing({ ...editing, detailPitch: e.target.value })}
                placeholder="例如：整理實際帶去巴黎與義大利防扒手最實用的 3 樣配件，避免手機被搶或護照遺失。"
              />
            </label>

            <div className="grid grid-cols-3 gap-2">
              <label className="wire-field">
                按鈕文字
                <input
                  value={editing.ctaLabel}
                  onChange={(e) => setEditing({ ...editing, ctaLabel: e.target.value })}
                  placeholder="看實測攻略"
                />
              </label>
              <label className="wire-field">
                折扣碼（選填）
                <input
                  value={editing.promoCode}
                  onChange={(e) => setEditing({ ...editing, promoCode: e.target.value })}
                  placeholder="選填"
                />
              </label>
              <label className="wire-field">
                排序（小在前）
                <input
                  type="number"
                  value={editing.sortOrder}
                  onChange={(e) => setEditing({ ...editing, sortOrder: e.target.value })}
                />
              </label>
            </div>

            <label className="flex items-center gap-2 text-xs font-bold text-[var(--ink)]">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              立即上架顯示給旅人
            </label>

            <div className="mt-1 flex gap-2">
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
        title="確定要刪除這筆攻略推薦嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              確定要刪除「<strong className="text-[var(--ink)]">{deleting.title}</strong>」（{scopeLabel(deleting)}）嗎？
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
