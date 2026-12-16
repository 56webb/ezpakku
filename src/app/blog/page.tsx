import type { Metadata } from "next";
import Link from "next/link";
import { BrandLockup } from "@/components/brand-logo";
import { IconChevronLeft, IconChevronRight } from "@/components/icons";
import { Phone } from "@/components/ui";
import { BLOG_CATEGORIES, estimateReadMinutes, fetchPublishedPosts } from "@/lib/blog";

export const instant = false;

export const metadata: Metadata = {
  title: "旅行裝備與打包攻略",
  description: "EZpakku 精選旅行好物評測、各國入境規定與行李打包實用攻略。",
};

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "2-digit", day: "2-digit" });
}

export default async function BlogIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category } = await searchParams;
  const activeCategory = category?.trim() || "all";
  const allPosts = await fetchPublishedPosts();
  const posts =
    activeCategory === "all"
      ? allPosts
      : allPosts.filter((post) => post.category === activeCategory);

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="icon-btn shrink-0" aria-label="回首頁">
              <IconChevronLeft size={19} />
            </Link>
            <BrandLockup size={30} subtitle="旅行裝備與攻略" />
          </div>
          <Link href="/new" className="wire-btn wire-btn-primary !min-h-9 !px-3.5 !text-xs">
            開始打包
          </Link>
        </header>
      }
    >
      <main className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 pb-16">
        <section className="space-y-2">
          <p className="text-xs font-extrabold tracking-wider text-[var(--accent)]">EZPAKKU JOURNAL</p>
          <h1 className="text-2xl font-black tracking-tight text-[var(--ink)]">
            旅行裝備評測與打包攻略
          </h1>
          <p className="text-sm leading-6 text-[var(--ink-soft)]">
            出發前必看的各國入境規定、航空安檢紅線，以及實測真正好用的旅行收納好物。
          </p>
        </section>

        {/* 分類篩選 */}
        <nav className="destination-picks" aria-label="文章分類">
          <Link
            href="/blog"
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-extrabold transition ${
              activeCategory === "all"
                ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
            }`}
          >
            全部文章（{allPosts.length}）
          </Link>
          {BLOG_CATEGORIES.map((cat) => {
            const count = allPosts.filter((p) => p.category === cat).length;
            const active = activeCategory === cat;
            return (
              <Link
                key={cat}
                href={`/blog?category=${encodeURIComponent(cat)}`}
                className={`shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold transition ${
                  active
                    ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)]"
                }`}
              >
                {cat}（{count}）
              </Link>
            );
          })}
        </nav>

        {/* 文章列表 */}
        {posts.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="wire-card group flex flex-col overflow-hidden !p-0 transition hover:border-[var(--accent)]"
              >
                {post.coverImage ? (
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[var(--paper)]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={post.coverImage}
                      alt={post.title}
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
                      loading="lazy"
                    />
                  </div>
                ) : null}
                <div className="flex flex-1 flex-col gap-2 p-4">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                    <span className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[var(--accent-strong)]">
                      {post.category}
                    </span>
                    <span className="tabular text-[var(--ink-muted)]">
                      {formatDate(post.publishedAt || post.createdAt)} · 約 {estimateReadMinutes(post.content)} 分鐘
                    </span>
                  </div>
                  <h2 className="text-base font-black leading-snug text-[var(--ink)] group-hover:text-[var(--accent-strong)]">
                    {post.title}
                  </h2>
                  {post.excerpt ? (
                    <p className="line-clamp-2 text-xs leading-5 text-[var(--ink-soft)]">{post.excerpt}</p>
                  ) : null}
                  <span className="mt-auto inline-flex items-center gap-0.5 pt-2 text-xs font-extrabold text-[var(--accent)]">
                    <span>閱讀全文</span>
                    <IconChevronRight size={14} />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="wire-card flex flex-col items-center gap-3 py-12 text-center">
            <p className="text-sm font-bold text-[var(--ink)]">這個分類目前還沒有已發布的文章</p>
            <p className="text-xs text-[var(--ink-soft)]">新文章正在整理中，先來建立你的下一趟旅行打包清單吧！</p>
            <Link href="/new" className="wire-btn wire-btn-primary mt-1 !text-xs">
              建立免費打包清單
            </Link>
          </div>
        )}

        {/* 底部導流卡 */}
        <section className="wire-card flex flex-col items-center gap-3 !border-[var(--accent)]/35 !bg-[var(--accent-soft)]/45 p-6 text-center">
          <h2 className="text-base font-black text-[var(--ink)]">出發前，把每件行李放進對的包包</h2>
          <p className="max-w-md text-xs leading-5 text-[var(--ink-soft)]">
            內建 30 國入境簽證把關、2026 民航局行動電源安檢提醒與即時天氣預報，免費建立你的打包清單。
          </p>
          <Link href="/new" className="wire-btn wire-btn-primary !px-6 !text-xs">
            立即免費建立清單
          </Link>
        </section>
      </main>
    </Phone>
  );
}
