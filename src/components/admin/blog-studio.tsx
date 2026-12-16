"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { BlogMarkdown } from "@/components/blog-markdown";
import { IconCheck, IconChevronLeft, IconCopy, IconSettings } from "@/components/icons";
import { BottomSheet, ToastBar } from "@/components/ui";
import { BLOG_CATEGORIES, estimateReadMinutes, normalizeSlug, type BlogPost } from "@/lib/blog";

type ViewMode = "split" | "write" | "preview";

type StudioDraft = {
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

function draftFromPost(post: BlogPost | null): StudioDraft {
  if (!post) {
    return {
      slug: "",
      title: "",
      excerpt: "",
      category: BLOG_CATEGORIES[0],
      coverImage: "",
      content: "",
      ctaLabel: "",
      ctaUrl: "",
      isPublished: false,
    };
  }
  return {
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
  };
}

export function BlogStudio({ initialPost }: { initialPost: BlogPost | null }) {
  const router = useRouter();
  const [draft, setDraft] = useState<StudioDraft>(() => draftFromPost(initialPost));
  const [viewMode, setViewMode] = useState<ViewMode>("split");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [cardModalOpen, setCardModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [autoSavedAt, setAutoSavedAt] = useState("");
  const [toast, setToast] = useState("");
  const [error, setError] = useState("");
  const [recoverableDraft, setRecoverableDraft] = useState<StudioDraft | null>(null);

  // 插入文中商品卡暫存
  const [cardDraft, setCardDraft] = useState({
    title: "",
    desc: "",
    badge: "實測推薦",
    url: "https://",
  });
  // 插入超連結暫存
  const [linkDraft, setLinkDraft] = useState({ label: "", url: "https://" });

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const inlineImageInputRef = useRef<HTMLInputElement | null>(null);
  const coverImageInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  const backupKey = `ezpakku:blog-studio-backup:${draft.id ?? "new"}`;

  function showToast(msg: string) {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast(msg);
    toastTimer.current = window.setTimeout(() => setToast(""), 2800);
  }

  // 檢查是否有未儲存的本機暫存備份
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(backupKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StudioDraft;
      if (parsed && (parsed.title !== draft.title || parsed.content !== draft.content)) {
        const timer = window.setTimeout(() => setRecoverableDraft(parsed), 0);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // 忽略解析失敗
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backupKey]);

  // 每修改 1.5 秒自動備份至 localStorage，避免寫到一半斷線或誤關視窗遺失心血
  useEffect(() => {
    if (!dirty) return;
    const timer = window.setTimeout(() => {
      try {
        window.localStorage.setItem(backupKey, JSON.stringify(draft));
        setAutoSavedAt(
          new Date().toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false }),
        );
      } catch {
        // 忽略無痕模式儲存限制
      }
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [draft, dirty, backupKey]);

  function updateDraft(patch: Partial<StudioDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
    setDirty(true);
    setError("");
  }

  /** 在編輯器游標處插入或包覆文字 */
  function insertAround(prefix: string, suffix = "", placeholder = "") {
    const el = textareaRef.current;
    if (!el) {
      updateDraft({ content: `${draft.content}${prefix}${placeholder}${suffix}` });
      return;
    }
    const start = el.selectionStart ?? draft.content.length;
    const end = el.selectionEnd ?? draft.content.length;
    const selected = draft.content.slice(start, end) || placeholder;
    const before = draft.content.slice(0, start);
    const after = draft.content.slice(end);
    const next = `${before}${prefix}${selected}${suffix}${after}`;
    updateDraft({ content: next });
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  }

  /** 在新行插入區塊語法 */
  function insertBlock(block: string) {
    const el = textareaRef.current;
    const pos = el?.selectionStart ?? draft.content.length;
    const before = draft.content.slice(0, pos);
    const after = draft.content.slice(pos);
    const needLeading = before.length > 0 && !before.endsWith("\n\n") ? (before.endsWith("\n") ? "\n" : "\n\n") : "";
    const needTrailing = after.length > 0 && !after.startsWith("\n") ? "\n\n" : "\n";
    const next = `${before}${needLeading}${block}${needTrailing}${after}`;
    updateDraft({ content: next });
    window.requestAnimationFrame(() => {
      if (!el) return;
      el.focus();
      const nextPos = before.length + needLeading.length + block.length;
      el.setSelectionRange(nextPos, nextPos);
    });
  }

  async function uploadImageFile(file: File, mode: "cover" | "inline") {
    setUploading(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/blog/upload", { method: "POST", body: fd });
      const data = (await res.json()) as { url?: string; error?: string };
      if (!res.ok || !data.url) {
        setError(data.error ?? "圖片上傳失敗");
        setUploading(false);
        return;
      }
      if (mode === "cover") {
        updateDraft({ coverImage: data.url });
        showToast("已上傳封面圖片");
      } else {
        const alt = file.name.replace(/\.[^.]+$/, "");
        insertBlock(`![${alt}](${data.url})`);
        showToast("已上傳並插入圖片");
      }
    } catch {
      setError("網路異常，圖片上傳失敗");
    } finally {
      setUploading(false);
    }
  }

  async function savePost(publishState: boolean) {
    if (!draft.title.trim()) {
      setError("請先填寫文章標題");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const payload = {
        ...draft,
        slug: draft.slug.trim() ? normalizeSlug(draft.slug) : normalizeSlug(draft.title),
        isPublished: publishState,
      };
      const res = await fetch("/api/admin/blog", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { post?: BlogPost; error?: string };
      if (!res.ok || !data.post) {
        setError(data.error ?? "儲存失敗");
        setSaving(false);
        return;
      }
      const saved = data.post;
      try {
        window.localStorage.removeItem(backupKey);
      } catch {
        // 忽略
      }
      setDraft(draftFromPost(saved));
      setDirty(false);
      setAutoSavedAt("");
      showToast(publishState ? "文章已公開發布！" : "草稿已儲存");
      if (!draft.id && saved.id) {
        router.replace(`/rymin/blog/${saved.id}`);
      }
    } catch {
      setError("網路異常，儲存失敗");
    } finally {
      setSaving(false);
    }
  }

  // 快捷鍵：Cmd/Ctrl+S 儲存草稿、Cmd/Ctrl+B 粗體
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (!(event.metaKey || event.ctrlKey)) return;
      if (event.key.toLowerCase() === "s") {
        event.preventDefault();
        void savePost(draft.isPublished);
      } else if (event.key.toLowerCase() === "b" && document.activeElement === textareaRef.current) {
        event.preventDefault();
        insertAround("**", "**", "重點文字");
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  const charCount = draft.content.replace(/\s+/g, "").length;
  const readMins = estimateReadMinutes(draft.content);
  const resolvedSlug = draft.slug.trim() ? normalizeSlug(draft.slug) : normalizeSlug(draft.title || "your-post");
  const hasCta = Boolean(draft.ctaUrl && /^https?:\/\//i.test(draft.ctaUrl));

  return (
    <div className="flex min-h-screen flex-col bg-[#f7f8f7] text-[var(--ink)]">
      {/* 頂部固定作家工作列 */}
      <header className="sticky top-0 z-30 border-b border-[var(--line)] bg-white/95 px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <Link
              href="/rymin"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--line)] bg-white text-[var(--ink)] transition hover:border-[var(--accent)]"
              aria-label="返回後台"
            >
              <IconChevronLeft size={18} />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-black tracking-tight text-[var(--ink)]">寫作工作室</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                    draft.isPublished
                      ? "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                      : "bg-[var(--gold-soft)] text-[var(--accent-gold)]"
                  }`}
                >
                  {draft.isPublished ? "已公開發布" : "草稿"}
                </span>
              </div>
              <p className="tabular text-[11px] font-medium text-[var(--ink-muted)]">
                {charCount.toLocaleString()} 字 · 閱讀約 {readMins} 分鐘
                {autoSavedAt ? ` · 本機已暫存 ${autoSavedAt}` : dirty ? " · 有未儲存變更" : ""}
              </p>
            </div>
          </div>

          {/* 檢視模式切換 */}
          <div className="inline-flex rounded-full border border-[var(--line)] bg-[var(--paper)] p-0.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setViewMode("write")}
              className={`rounded-full px-3 py-1 transition ${
                viewMode === "write" ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)]"
              }`}
            >
              專注寫作
            </button>
            <button
              type="button"
              onClick={() => setViewMode("split")}
              className={`hidden rounded-full px-3 py-1 transition md:inline-block ${
                viewMode === "split" ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)]"
              }`}
            >
              雙欄預覽
            </button>
            <button
              type="button"
              onClick={() => setViewMode("preview")}
              className={`rounded-full px-3 py-1 transition ${
                viewMode === "preview" ? "bg-[var(--ink)] text-white" : "text-[var(--ink-soft)]"
              }`}
            >
              預覽成品
            </button>
          </div>

          {/* 右側動作列 */}
          <div className="flex items-center gap-1.5">
            {draft.isPublished && draft.slug ? (
              <button
                type="button"
                title="複製公開網址"
                onClick={async () => {
                  const url = `${window.location.origin}/blog/${draft.slug}`;
                  try {
                    await navigator.clipboard.writeText(url);
                    showToast(`已複製公開網址：${url}`);
                  } catch {
                    showToast(url);
                  }
                }}
                className="icon-btn !h-9 !w-9"
              >
                <IconCopy size={15} />
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="wire-btn !min-h-9 gap-1 !px-3 !text-xs"
            >
              <IconSettings size={14} />
              <span className="hidden sm:inline">文章設定與 SEO</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePost(false)}
              className="wire-btn !min-h-9 !px-3 !text-xs"
            >
              存草稿
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => void savePost(true)}
              className="wire-btn wire-btn-primary !min-h-9 gap-1 !px-4 !text-xs"
            >
              <IconCheck size={14} />
              <span>{saving ? "儲存中…" : draft.isPublished ? "更新發布" : "公開發布"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 未儲存草稿還原提示 & 錯誤訊息 */}
      {recoverableDraft ? (
        <div className="mx-auto mt-3 flex w-full max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6">
          <div className="flex w-full items-center justify-between gap-3 rounded-2xl border border-[#e6c98e] bg-[var(--gold-soft)] px-4 py-2.5 text-xs font-bold text-[var(--accent-gold)]">
            <span>偵測到上次尚未儲存的本機草稿，要還原繼續寫嗎？</span>
            <div className="flex shrink-0 gap-1.5">
              <button
                type="button"
                className="rounded-full bg-white px-3 py-1 font-extrabold text-[var(--ink-soft)]"
                onClick={() => {
                  setRecoverableDraft(null);
                  try {
                    window.localStorage.removeItem(backupKey);
                  } catch {
                    // 忽略
                  }
                }}
              >
                捨棄
              </button>
              <button
                type="button"
                className="rounded-full bg-[var(--accent-gold)] px-3 py-1 font-extrabold text-white"
                onClick={() => {
                  setDraft(recoverableDraft);
                  setDirty(true);
                  setRecoverableDraft(null);
                  showToast("已還原本機草稿");
                }}
              >
                還原草稿
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {error ? (
        <div className="mx-auto mt-3 w-full max-w-[1440px] px-4 sm:px-6">
          <div className="rounded-2xl border border-[var(--warn)]/40 bg-[var(--warn-soft)] px-4 py-2.5 text-xs font-bold text-[var(--warn)]">
            {error}
          </div>
        </div>
      ) : null}

      {/* 隱藏的圖片上傳 input */}
      <input
        ref={inlineImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void uploadImageFile(file, "inline");
        }}
      />
      <input
        ref={coverImageInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void uploadImageFile(file, "cover");
        }}
      />

      {/* 主工作區：左寫作稿紙 ＋ 右即時同步預覽 */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 gap-5 px-4 py-5 sm:px-6">
        {/* 左欄：作家寫作區 */}
        {viewMode !== "preview" ? (
          <section
            className={`flex flex-1 flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-white shadow-xs ${
              viewMode === "write" ? "mx-auto max-w-3xl" : ""
            }`}
          >
            {/* 作家專用格式工具列（免背 Markdown 語法） */}
            <div className="flex flex-wrap items-center gap-1 border-b border-[var(--line-soft)] bg-[var(--paper)]/80 px-3 py-2">
              <ToolBtn label="H2 大標" onClick={() => insertBlock("## 大標題")} />
              <ToolBtn label="H3 小標" onClick={() => insertBlock("### 小標題")} />
              <span className="mx-1 h-4 w-px bg-[var(--line)]" />
              <ToolBtn label="粗體" bold onClick={() => insertAround("**", "**", "重點文字")} />
              <ToolBtn label="斜體" italic onClick={() => insertAround("*", "*", "斜體文字")} />
              <ToolBtn label="螢光重點" onClick={() => insertAround("==", "==", "必看重點")} />
              <span className="mx-1 h-4 w-px bg-[var(--line)]" />
              <ToolBtn label="條列" onClick={() => insertBlock("- 項目一\n- 項目二")} />
              <ToolBtn label="編號" onClick={() => insertBlock("1. 第一步\n2. 第二步")} />
              <ToolBtn label="引言" onClick={() => insertBlock("> 在這裡寫下一段重點引言或旅行金句。")} />
              <ToolBtn label="分隔線" onClick={() => insertBlock("---")} />
              <span className="mx-1 h-4 w-px bg-[var(--line)]" />
              <ToolBtn
                label="小秘訣框"
                accent
                onClick={() => insertBlock(":::tip\n在這裡寫下實用的打包小秘訣或省錢技巧。\n:::")}
              />
              <ToolBtn
                label="避雷提醒"
                warn
                onClick={() => insertBlock(":::warn\n在這裡寫下容易踩雷的航空或入境紅線提醒。\n:::")}
              />
              <ToolBtn
                label="插入連結"
                onClick={() => {
                  setLinkDraft({ label: "", url: "https://" });
                  setLinkModalOpen(true);
                }}
              />
              <ToolBtn
                label={uploading ? "上傳中…" : "上傳圖片"}
                disabled={uploading}
                onClick={() => inlineImageInputRef.current?.click()}
              />
              <ToolBtn
                label="＋ 插入商品導購卡"
                accent
                onClick={() => {
                  setCardDraft({ title: "", desc: "", badge: "實測推薦", url: "https://" });
                  setCardModalOpen(true);
                }}
              />
            </div>

            {/* 稿紙本體 */}
            <div className="flex flex-1 flex-col gap-4 overflow-y-auto px-6 py-6 sm:px-9">
              {/* 封面圖快速區 */}
              {draft.coverImage ? (
                <div className="group relative overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={draft.coverImage}
                    alt="文章封面"
                    className="max-h-56 w-full object-cover"
                  />
                  <div className="absolute right-3 top-3 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => coverImageInputRef.current?.click()}
                      className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[var(--ink)] shadow-sm"
                    >
                      更換封面
                    </button>
                    <button
                      type="button"
                      onClick={() => updateDraft({ coverImage: "" })}
                      className="rounded-full bg-white/95 px-3 py-1 text-xs font-extrabold text-[var(--warn)] shadow-sm"
                    >
                      移除
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={uploading}
                    onClick={() => coverImageInputRef.current?.click()}
                    className="rounded-full border border-dashed border-[var(--line)] bg-[var(--paper)] px-3.5 py-1.5 text-xs font-bold text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:text-[var(--accent-strong)]"
                  >
                    ＋ 上傳封面圖片（選填）
                  </button>
                  <select
                    value={draft.category}
                    onChange={(event) => updateDraft({ category: event.target.value })}
                    className="rounded-full border border-[var(--line)] bg-white px-3 py-1.5 text-xs font-bold text-[var(--ink)]"
                    aria-label="文章分類"
                  >
                    {BLOG_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        分類：{cat}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 標題與導言（極簡大字距稿紙風格） */}
              <input
                value={draft.title}
                onChange={(event) => updateDraft({ title: event.target.value })}
                placeholder="輸入文章標題…"
                className="w-full border-none bg-transparent text-2xl font-black tracking-tight text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/60 sm:text-3xl"
              />
              <input
                value={draft.excerpt}
                onChange={(event) => updateDraft({ excerpt: event.target.value })}
                placeholder="寫一句吸引人的文章導言或 SEO 摘要（選填）…"
                className="w-full border-b border-[var(--line-soft)] bg-transparent pb-3 text-sm font-medium text-[var(--ink-soft)] outline-none placeholder:text-[var(--ink-muted)]/70"
              />

              {/* 長文編輯區 */}
              <textarea
                ref={textareaRef}
                value={draft.content}
                onChange={(event) => updateDraft({ content: event.target.value })}
                placeholder="在這裡開始你的創作… 點上方工具列可一鍵插入標題、重點框、圖片或文中商品導購卡（支援 Cmd/Ctrl + B 粗體、Cmd/Ctrl + S 存檔）。"
                className="min-h-[480px] w-full flex-1 resize-none border-none bg-transparent text-[15.5px] leading-[1.95] text-[var(--ink)] outline-none placeholder:text-[var(--ink-muted)]/65"
              />
            </div>
          </section>
        ) : null}

        {/* 右欄：1:1 前台文章即時預覽 */}
        {viewMode !== "write" ? (
          <section
            className={`flex flex-1 flex-col overflow-hidden rounded-3xl border border-[var(--line)] bg-white shadow-xs ${
              viewMode === "preview" ? "mx-auto max-w-3xl" : "hidden md:flex"
            }`}
          >
            <div className="flex items-center justify-between border-b border-[var(--line-soft)] bg-[var(--paper)]/80 px-5 py-2.5">
              <span className="text-xs font-extrabold text-[var(--ink-soft)]">前台成品即時預覽</span>
              <span className="font-mono text-[11px] text-[var(--ink-muted)]">/blog/{resolvedSlug}</span>
            </div>

            <article className="flex-1 overflow-y-auto px-6 py-7 sm:px-10">
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold">
                  <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[var(--accent-strong)]">
                    {draft.category}
                  </span>
                  <span className="tabular text-[var(--ink-muted)]">閱讀約 {readMins} 分鐘</span>
                </div>
                <h1 className="text-2xl font-black leading-snug tracking-tight text-[var(--ink)] sm:text-3xl">
                  {draft.title || "（尚未輸入文章標題）"}
                </h1>
                {draft.excerpt ? (
                  <p className="text-sm leading-6 text-[var(--ink-soft)]">{draft.excerpt}</p>
                ) : null}
              </div>

              {draft.coverImage ? (
                <div className="my-5 overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={draft.coverImage}
                    alt={draft.title || "文章封面"}
                    className="max-h-72 w-full object-cover"
                  />
                </div>
              ) : null}

              <div className="mt-5 border-t border-[var(--line-soft)] pt-4">
                {draft.content.trim() ? (
                  <BlogMarkdown content={draft.content} />
                ) : (
                  <p className="py-10 text-center text-sm text-[var(--ink-muted)]">
                    在左側開始寫作，這裡會即時呈現讀者在手機與電腦上看到的真實排版。
                  </p>
                )}
              </div>

              {hasCta ? (
                <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-[var(--accent)]/45 bg-[var(--accent-soft)]/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="text-[11px] font-extrabold text-[var(--accent-strong)]">EZPAKKU 精選推薦</p>
                    <p className="text-sm font-black text-[var(--ink)]">
                      {draft.ctaLabel || "查看本文推薦好物"}
                    </p>
                  </div>
                  <span className="wire-btn wire-btn-primary shrink-0 !min-h-9 !px-4 !text-xs">
                    前往查看 ↗
                  </span>
                </div>
              ) : null}
            </article>
          </section>
        ) : null}
      </main>

      {/* 文章設定 & Google SEO 預覽抽屜 */}
      <BottomSheet
        open={settingsOpen}
        title="文章設定與 SEO 預覽"
        onClose={() => setSettingsOpen(false)}
      >
        <div className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="wire-field">
              文章分類
              <select
                value={draft.category}
                onChange={(event) => updateDraft({ category: event.target.value })}
              >
                {BLOG_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </label>
            <label className="wire-field">
              自訂網址代碼（slug）
              <input
                value={draft.slug}
                onChange={(event) => updateDraft({ slug: event.target.value })}
                placeholder="例：japan-adapter-review"
              />
            </label>
          </div>

          <label className="wire-field">
            封面圖片網址（可直接貼網址或按左方上傳）
            <input
              type="url"
              value={draft.coverImage}
              onChange={(event) => updateDraft({ coverImage: event.target.value })}
              placeholder="https://..."
            />
          </label>

          {/* Google 搜尋結果外觀即時預覽 */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-3.5">
            <p className="mb-2 text-[11px] font-extrabold text-[var(--ink-muted)]">Google 搜尋結果預覽</p>
            <p className="truncate text-xs text-[#202124]">
              https://ezpakku.vercel.app/blog/{resolvedSlug}
            </p>
            <p className="mt-0.5 truncate text-base font-bold text-[#1a0dab]">
              {draft.title || "你的文章標題"} · EZpakku
            </p>
            <p className="mt-1 line-clamp-2 text-xs leading-5 text-[#4d5156]">
              {draft.excerpt || draft.content.replace(/[#>*`=-]/g, "").slice(0, 120) || "填寫文章摘要後，這裡會顯示在 Google 搜尋結果下方。"}
            </p>
          </div>

          <div className="rounded-2xl border border-[var(--line-soft)] bg-[var(--paper)] p-3.5">
            <p className="text-xs font-extrabold text-[var(--ink)]">文末精選導購卡片（選填）</p>
            <p className="mt-0.5 text-[11px] text-[var(--ink-soft)]">
              固定顯示在文章最底部的推薦按鈕（文中也可隨時點工具列「＋ 插入商品導購卡」）
            </p>
            <div className="mt-2.5 flex flex-col gap-2.5">
              <label className="wire-field">
                推薦標題／按鈕文字
                <input
                  value={draft.ctaLabel}
                  onChange={(event) => updateDraft({ ctaLabel: event.target.value })}
                  placeholder="例：點此查看同款萬國轉接頭（蝦皮官方旗艦）"
                />
              </label>
              <label className="wire-field">
                導購網址
                <input
                  type="url"
                  value={draft.ctaUrl}
                  onChange={(event) => updateDraft({ ctaUrl: event.target.value })}
                  placeholder="https://..."
                />
              </label>
            </div>
          </div>

          <button
            type="button"
            className="wire-btn wire-btn-primary w-full"
            onClick={() => setSettingsOpen(false)}
          >
            完成設定
          </button>
        </div>
      </BottomSheet>

      {/* 插入文中商品導購卡彈窗 */}
      <BottomSheet
        open={cardModalOpen}
        title="在文中插入商品導購卡片"
        onClose={() => setCardModalOpen(false)}
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!cardDraft.title.trim()) return;
            const line = `:::card ${cardDraft.title.trim()} | ${cardDraft.desc.trim()} | ${cardDraft.badge.trim()} | ${cardDraft.url.trim()}`;
            insertBlock(line);
            setCardModalOpen(false);
            showToast("已於游標處插入商品導購卡");
          }}
        >
          <label className="wire-field">
            商品名稱
            <input
              value={cardDraft.title}
              onChange={(event) => setCardDraft({ ...cardDraft, title: event.target.value })}
              placeholder="例：GaN 65W 萬國快充轉接頭"
              required
            />
          </label>
          <label className="wire-field">
            一句話推薦理由
            <input
              value={cardDraft.desc}
              onChange={(event) => setCardDraft({ ...cardDraft, desc: event.target.value })}
              placeholder="例：一次充手機＋筆電，實測去日本歐洲都超穩"
            />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="wire-field">
              小標籤／參考價
              <input
                value={cardDraft.badge}
                onChange={(event) => setCardDraft({ ...cardDraft, badge: event.target.value })}
                placeholder="例：蝦皮特惠 / NT$ 890"
              />
            </label>
            <label className="wire-field">
              導購網址
              <input
                type="url"
                value={cardDraft.url}
                onChange={(event) => setCardDraft({ ...cardDraft, url: event.target.value })}
                placeholder="https://..."
                required
              />
            </label>
          </div>
          <div className="flex gap-2 pt-1">
            <button type="button" className="wire-btn flex-1" onClick={() => setCardModalOpen(false)}>
              取消
            </button>
            <button type="submit" className="wire-btn wire-btn-primary flex-1">
              插入文章中
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* 插入超連結彈窗 */}
      <BottomSheet
        open={linkModalOpen}
        title="插入文字超連結"
        onClose={() => setLinkModalOpen(false)}
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!linkDraft.label.trim() || !linkDraft.url.trim()) return;
            insertAround(`[${linkDraft.label.trim()}](${linkDraft.url.trim()})`, "");
            setLinkModalOpen(false);
          }}
        >
          <label className="wire-field">
            顯示文字
            <input
              value={linkDraft.label}
              onChange={(event) => setLinkDraft({ ...linkDraft, label: event.target.value })}
              placeholder="例：Visit Japan Web 官方網站"
              required
            />
          </label>
          <label className="wire-field">
            目標網址
            <input
              type="url"
              value={linkDraft.url}
              onChange={(event) => setLinkDraft({ ...linkDraft, url: event.target.value })}
              placeholder="https://..."
              required
            />
          </label>
          <div className="flex gap-2 pt-1">
            <button type="button" className="wire-btn flex-1" onClick={() => setLinkModalOpen(false)}>
              取消
            </button>
            <button type="submit" className="wire-btn wire-btn-primary flex-1">
              插入連結
            </button>
          </div>
        </form>
      </BottomSheet>

      <ToastBar message={toast} />
    </div>
  );
}

function ToolBtn({
  label,
  onClick,
  bold,
  italic,
  accent,
  warn,
  disabled,
}: {
  label: string;
  onClick: () => void;
  bold?: boolean;
  italic?: boolean;
  accent?: boolean;
  warn?: boolean;
  disabled?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold transition disabled:opacity-45 ${
        bold ? "font-black" : ""
      } ${italic ? "italic" : ""} ${
        accent
          ? "bg-[var(--accent-soft)] text-[var(--accent-strong)] hover:bg-[#d2ebdf]"
          : warn
            ? "bg-[var(--warn-soft)] text-[var(--warn)] hover:brightness-95"
            : "text-[var(--ink-soft)] hover:bg-white hover:text-[var(--ink)]"
      }`}
    >
      {label}
    </button>
  );
}
