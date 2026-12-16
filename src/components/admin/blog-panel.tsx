"use client";

import { useEffect, useMemo, useState } from "react";
import { BlogMarkdown } from "@/components/blog-markdown";
import { IconCopy, IconEdit, IconPlus, IconSearch, IconTrash } from "@/components/icons";
import { BottomSheet } from "@/components/ui";
import { BLOG_CATEGORIES, normalizeSlug, type BlogPost } from "@/lib/blog";
import { isSupabaseConfigured } from "@/lib/supabase/env";

type BlogDraft = {
  id?: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  coverImage: string;
  content: string;
  ctaLabel: string;
  ctaUrl: string;
  isPublished: boolean;
};

function emptyBlogDraft(): BlogDraft {
  return {
    slug: "",
    title: "",
    excerpt: "",
    category: BLOG_CATEGORIES[0],
    coverImage: "",
    content: "## 為什麼推薦這項旅行好物？\n\n在這裡寫下你的實測心得與挑選重點。\n\n- 優點一：\n- 優點二：\n\n> 小提醒：出發前別忘了確認當地電壓與航空規定。",
    ctaLabel: "",
    ctaUrl: "",
    isPublished: false,
  };
}

export function BlogPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const cloudReady = isSupabaseConfigured();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(cloudReady);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<BlogDraft | null>(null);
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!cloudReady) return;
    let active = true;
    fetch("/api/admin/blog", { cache: "no-store" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setError("無法讀取文章清單（請確認管理員登入狀態）");
          setLoading(false);
          return;
        }
        const data = (await res.json()) as { posts: BlogPost[] };
        if (!active) return;
        setPosts(data.posts ?? []);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setError("網路異常，無法讀取文章");
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [cloudReady]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q),
    );
  }, [posts, query]);

  async function saveDraft(draft: BlogDraft) {
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as { post?: BlogPost; error?: string };
      if (!res.ok || !data.post) {
        setError(data.error ?? "儲存文章失敗");
        setSaving(false);
        return;
      }
      const saved = data.post;
      setPosts((prev) => {
        const exists = prev.some((p) => p.id === saved.id);
        return exists ? prev.map((p) => (p.id === saved.id ? saved : p)) : [saved, ...prev];
      });
      setEditing(null);
      onNotice(saved.isPublished ? `已發布文章「${saved.title}」` : `已儲存草稿「${saved.title}」`);
    } catch {
      setError("網路異常，儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  async function togglePublish(post: BlogPost) {
    await saveDraft({
      id: post.id,
      slug: post.slug,
      title: post.title,
      excerpt: post.excerpt,
      category: post.category,
      coverImage: post.coverImage,
      content: post.content,
      ctaLabel: post.ctaLabel,
      ctaUrl: post.ctaUrl,
      isPublished: !post.isPublished,
    });
  }

  async function confirmDelete(post: BlogPost) {
    setError("");
    try {
      const res = await fetch(`/api/admin/blog?id=${encodeURIComponent(post.id)}`, { method: "DELETE" });
      if (!res.ok) {
        setError("刪除文章失敗");
        return;
      }
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      setDeleting(null);
      onNotice(`已刪除文章「${post.title}」`);
    } catch {
      setError("網路異常，刪除失敗");
    }
  }

  async function copyPostUrl(slug: string) {
    const url = `${window.location.origin}/blog/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      onNotice(`已複製文章網址：${url}（可直接貼進「導購連結」綁定到物品）`);
    } catch {
      onNotice(`文章網址：${url}`);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-black text-[var(--ink)]">
            站內部落格文章 <span className="tabular text-[var(--ink-soft)]">（{posts.length}）</span>
          </h2>
          <p className="text-xs text-[var(--ink-soft)]">
            發布後即時上線至 <a href="/blog" target="_blank" rel="noreferrer" className="font-bold text-[var(--accent)] underline">/blog</a>，免按雲端發布、自動收錄 Google Sitemap
          </p>
        </div>
        <button
          type="button"
          disabled={!cloudReady}
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-3.5 py-1.5 text-xs disabled:opacity-45"
          onClick={() => setEditing(emptyBlogDraft())}
        >
          <IconPlus size={14} />
          <span>寫新文章</span>
        </button>
      </div>

      {error ? (
        <div className="rounded-2xl border border-[var(--warn)]/35 bg-[var(--warn-soft)] px-4 py-3 text-xs font-bold text-[var(--warn)]">
          {error}
        </div>
      ) : null}

      <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-white px-3 py-2">
        <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="搜尋文章標題、分類或網址代碼…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
        />
      </label>

      {loading ? (
        <div className="wire-card py-10 text-center text-xs font-semibold text-[var(--ink-muted)]">
          載入文章清單中…
        </div>
      ) : filtered.length > 0 ? (
        <ul className="flex flex-col gap-2">
          {filtered.map((post) => (
            <li key={post.id} className="wire-card flex items-start justify-between gap-3 !p-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                    {post.category}
                  </span>
                  <span className="text-sm font-extrabold text-[var(--ink)]">{post.title}</span>
                  {!post.isPublished ? (
                    <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-gold)]">
                      草稿
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
                  /blog/{post.slug}
                  {post.ctaUrl ? " · 含精選導購卡" : ""}
                </p>
                {post.excerpt ? (
                  <p className="mt-1 line-clamp-1 text-xs text-[var(--ink-soft)]">{post.excerpt}</p>
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void togglePublish(post)}
                  className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                    post.isPublished
                      ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)]"
                      : "border-[var(--line)] bg-white text-[var(--ink-muted)]"
                  }`}
                >
                  {post.isPublished ? "已發布" : "草稿"}
                </button>
                <button
                  type="button"
                  aria-label="複製文章網址"
                  title="複製網址貼進導購連結"
                  onClick={() => void copyPostUrl(post.slug)}
                  className="icon-btn !h-8 !w-8 !rounded-lg"
                >
                  <IconCopy size={14} />
                </button>
                <button
                  type="button"
                  aria-label={`編輯 ${post.title}`}
                  onClick={() =>
                    setEditing({
                      id: post.id,
                      slug: post.slug,
                      title: post.title,
                      excerpt: post.excerpt,
                      category: post.category,
                      coverImage: post.coverImage,
                      content: post.content,
                      ctaLabel: post.ctaLabel,
                      ctaUrl: post.ctaUrl,
                      isPublished: post.isPublished,
                    })
                  }
                  className="icon-btn !h-8 !w-8 !rounded-lg"
                >
                  <IconEdit size={14} />
                </button>
                <button
                  type="button"
                  aria-label={`刪除 ${post.title}`}
                  onClick={() => setDeleting(post)}
                  className="icon-btn !h-8 !w-8 !rounded-lg text-[var(--warn)] hover:!border-[var(--warn)]"
                >
                  <IconTrash size={14} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="wire-card py-10 text-center text-xs font-semibold text-[var(--ink-muted)]">
          尚未建立文章，點右上角「＋ 寫新文章」立刻發表第一篇旅行裝備導購文！
        </div>
      )}

      <BottomSheet
        open={Boolean(editing)}
        title={editing?.id ? "編輯文章" : "撰寫新文章"}
        onClose={() => setEditing(null)}
      >
        {editing ? (
          <BlogEditorForm
            key={editing.id ?? "new-blog"}
            value={editing}
            saving={saving}
            onCancel={() => setEditing(null)}
            onSubmit={(draft) => void saveDraft(draft)}
          />
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={Boolean(deleting)}
        title="確定要刪除這篇文章嗎？"
        onClose={() => setDeleting(null)}
      >
        {deleting ? (
          <div className="flex flex-col gap-3">
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              刪除「<strong className="text-[var(--ink)]">{deleting.title}</strong>」後將無法復原，原網址 `/blog/{deleting.slug}` 會失效。若只是想暫時隱藏，建議改切回「草稿」。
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

function BlogEditorForm({
  value,
  saving,
  onSubmit,
  onCancel,
}: {
  value: BlogDraft;
  saving: boolean;
  onSubmit: (draft: BlogDraft) => void;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState(value);
  const [mode, setMode] = useState<"write" | "preview">("write");

  return (
    <form
      className="flex flex-col gap-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({
          ...draft,
          slug: draft.slug.trim() ? normalizeSlug(draft.slug) : normalizeSlug(draft.title),
        });
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-0.5 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode("write")}
            className={`rounded-full px-3 py-1 transition ${
              mode === "write" ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)]"
            }`}
          >
            撰寫
          </button>
          <button
            type="button"
            onClick={() => setMode("preview")}
            className={`rounded-full px-3 py-1 transition ${
              mode === "preview" ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)]"
            }`}
          >
            即時預覽
          </button>
        </div>
        <label className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink)]">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[var(--accent)]"
            checked={draft.isPublished}
            onChange={(event) => setDraft({ ...draft, isPublished: event.target.checked })}
          />
          <span>公開發布</span>
        </label>
      </div>

      {mode === "preview" ? (
        <div className="max-h-[55vh] overflow-y-auto rounded-2xl border border-[var(--line)] bg-white p-4">
          <p className="text-xs font-bold text-[var(--accent)]">{draft.category}</p>
          <h3 className="mt-1 text-lg font-black text-[var(--ink)]">{draft.title || "（尚未輸入標題）"}</h3>
          {draft.excerpt ? <p className="mt-1 text-xs text-[var(--ink-soft)]">{draft.excerpt}</p> : null}
          <div className="mt-3 border-t border-[var(--line-soft)] pt-3">
            <BlogMarkdown content={draft.content} />
          </div>
        </div>
      ) : (
        <>
          <label className="wire-field">
            文章標題
            <input
              value={draft.title}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              placeholder="例：2026 日本自由行必備萬國轉接頭推薦實測"
              required
            />
          </label>

          <div className="grid grid-cols-2 gap-2.5">
            <label className="wire-field">
              文章分類
              <select
                value={draft.category}
                onChange={(event) => setDraft({ ...draft, category: event.target.value })}
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <label className="wire-field">
              英文網址代碼（slug）
              <input
                value={draft.slug}
                onChange={(event) => setDraft({ ...draft, slug: event.target.value })}
                placeholder="例：japan-adapter-guide"
              />
            </label>
          </div>

          <label className="wire-field">
            文章摘要（Google 搜尋顯示用）
            <input
              value={draft.excerpt}
              onChange={(event) => setDraft({ ...draft, excerpt: event.target.value })}
              placeholder="一句話介紹這篇文章能解決什麼旅行痛點"
            />
          </label>

          <label className="wire-field">
            封面圖片網址（選填）
            <input
              type="url"
              value={draft.coverImage}
              onChange={(event) => setDraft({ ...draft, coverImage: event.target.value })}
              placeholder="https://..."
            />
          </label>

          <label className="wire-field">
            文章正文（支援簡易 Markdown）
            <textarea
              rows={8}
              value={draft.content}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              placeholder="支援 ## 標題、**粗體**、- 條列、> 引用、[文字](網址)、![圖說](圖片網址)"
            />
          </label>

          <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] p-3">
            <p className="text-xs font-extrabold text-[var(--ink)]">文末精選商品導購卡片（選填）</p>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="wire-field">
                推薦標題／按鈕文案
                <input
                  value={draft.ctaLabel}
                  onChange={(event) => setDraft({ ...draft, ctaLabel: event.target.value })}
                  placeholder="例：點此看同款萬國轉接頭（蝦皮）"
                />
              </label>
              <label className="wire-field">
                導購連結網址
                <input
                  type="url"
                  value={draft.ctaUrl}
                  onChange={(event) => setDraft({ ...draft, ctaUrl: event.target.value })}
                  placeholder="https://..."
                />
              </label>
            </div>
          </div>
        </>
      )}

      <div className="flex gap-2 pt-1">
        <button type="button" className="wire-btn flex-1" onClick={onCancel}>
          取消
        </button>
        <button type="submit" disabled={saving} className="wire-btn wire-btn-primary flex-1">
          {saving ? "儲存中…" : draft.isPublished ? "儲存並公開發布" : "儲存草稿"}
        </button>
      </div>
    </form>
  );
}
