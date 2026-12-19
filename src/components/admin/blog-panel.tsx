"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { IconCopy, IconEdit, IconPlus, IconSearch, IconTrash } from "@/components/icons";
import { BottomSheet } from "@/components/ui";
import { estimateReadMinutes, type BlogPost } from "@/lib/blog";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export function BlogPanel({ onNotice }: { onNotice: (text: string) => void }) {
  const cloudReady = isSupabaseConfigured();
  const [posts, setPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(cloudReady);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [deleting, setDeleting] = useState<BlogPost | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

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

  async function togglePublish(post: BlogPost) {
    setBusyId(post.id);
    setError("");
    try {
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
      });
      const data = (await res.json()) as { post?: BlogPost; error?: string };
      if (!res.ok || !data.post) {
        setError(data.error ?? "更新文章狀態失敗");
        return;
      }
      const updated = data.post;
      setPosts((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      onNotice(updated.isPublished ? `已發布文章「${updated.title}」` : `已將「${updated.title}」改為草稿`);
    } catch {
      setError("網路異常，更新失敗");
    } finally {
      setBusyId(null);
    }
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
      onNotice(`已複製公開網址：${url}（可直接貼進「導購連結」綁定到物品）`);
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
            點擊「進入寫作工作室」開啟全螢幕雙欄同步預覽、圖片上傳與文中商品導購卡編輯器（公開列表：
            <a href="/blog" target="_blank" rel="noreferrer" className="font-bold text-[var(--accent)] underline">
              /blog
            </a>
            ）
          </p>
        </div>
        <Link
          href="/rymin/blog/new"
          className="wire-btn wire-btn-primary min-h-9 gap-1 px-4 py-1.5 text-xs"
        >
          <IconPlus size={14} />
          <span>進入寫作工作室</span>
        </Link>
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
              <Link href={`/rymin/blog/${post.id}`} className="group min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                    {post.category}
                  </span>
                  <span className="text-sm font-extrabold text-[var(--ink)] group-hover:text-[var(--accent-strong)]">
                    {post.title}
                  </span>
                  {!post.isPublished ? (
                    <span className="rounded-full bg-[var(--gold-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-gold)]">
                      草稿
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-[var(--ink-muted)]">
                  /blog/{post.slug} · 約 {estimateReadMinutes(post.content)} 分鐘
                  {post.ctaUrl ? " · 含文末導購卡" : ""}
                </p>
                {post.excerpt ? (
                  <p className="mt-1 line-clamp-1 text-xs text-[var(--ink-soft)]">{post.excerpt}</p>
                ) : null}
              </Link>

              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={busyId === post.id}
                  onClick={() => void togglePublish(post)}
                  className={`rounded-full border px-2 py-1 text-[11px] font-extrabold transition ${
                    post.isPublished
                      ? "border-[#cfe3d9] bg-[var(--accent-soft)]/60 text-[var(--accent-strong)]"
                      : "border-[var(--line)] bg-white text-[var(--ink-muted)]"
                  }`}
                >
                  {busyId === post.id ? "切換中…" : post.isPublished ? "已發布" : "草稿"}
                </button>
                <button
                  type="button"
                  aria-label="複製文章網址"
                  title="複製公開網址"
                  onClick={() => void copyPostUrl(post.slug)}
                  className="icon-btn !h-8 !w-8 !rounded-lg"
                >
                  <IconCopy size={14} />
                </button>
                <Link
                  href={`/rymin/blog/${post.id}`}
                  aria-label={`進入寫作工作室編輯 ${post.title}`}
                  title="進入全螢幕寫作工作室"
                  className="icon-btn !h-8 !w-8 !rounded-lg"
                >
                  <IconEdit size={14} />
                </Link>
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
      ) : posts.length > 0 && query.trim() ? (
        <div className="wire-card flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm font-bold text-[var(--ink)]">
            找不到符合「{query.trim()}」的文章
          </p>
          <button
            type="button"
            className="wire-btn !text-xs"
            onClick={() => setQuery("")}
          >
            清除搜尋條件
          </button>
        </div>
      ) : (
        <div className="wire-card flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm font-bold text-[var(--ink)]">還沒有發表任何文章</p>
          <p className="max-w-sm text-xs leading-5 text-[var(--ink-soft)]">
            打開全螢幕作家寫作工作室，享受左右雙欄即時預覽、一鍵上傳照片、插入重點框與文中商品導購卡！
          </p>
          <Link href="/rymin/blog/new" className="wire-btn wire-btn-primary !text-xs">
            開始寫第一篇文章
          </Link>
        </div>
      )}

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
