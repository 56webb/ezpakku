import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BlogCtaLink } from "@/components/blog-cta-link";
import { BlogMarkdown } from "@/components/blog-markdown";
import { BrandLockup } from "@/components/brand-logo";
import { IconChevronLeft } from "@/components/icons";
import { Phone } from "@/components/ui";
import { estimateReadMinutes, fetchPublishedPostBySlug } from "@/lib/blog";

export const instant = false;

export const metadata: Metadata = {
  title: "旅行裝備與打包攻略",
  description: "EZpakku 精選旅行好物評測、各國入境規定與行李打包實用攻略。",
};

function formatDate(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("zh-TW", { year: "numeric", month: "long", day: "numeric" });
}

export default function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <Suspense
      fallback={
        <Phone wide>
          <main className="mx-auto max-w-2xl px-4 py-12 text-center text-sm text-[var(--ink-soft)]">
            載入文章中…
          </main>
        </Phone>
      }
    >
      <BlogPostContent params={params} />
    </Suspense>
  );
}

async function BlogPostContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  await connection();
  const { slug } = await params;
  const post = await fetchPublishedPostBySlug(slug);
  if (!post) notFound();

  const hasCta = Boolean(post.ctaUrl && /^https?:\/\//i.test(post.ctaUrl));
  const seoDesc = post.excerpt || post.content.slice(0, 140);

  return (
    <>
      <title>{`${post.title} · EZpakku`}</title>
      <meta name="description" content={seoDesc} />
      <meta property="og:title" content={post.title} />
      <meta property="og:description" content={seoDesc} />
      {post.coverImage ? <meta property="og:image" content={post.coverImage} /> : null}
      <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href="/blog" className="icon-btn shrink-0" aria-label="返回文章列表">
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
      <article className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 py-6 pb-16">
        <header className="space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <Link
              href={`/blog?category=${encodeURIComponent(post.category)}`}
              className="rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[var(--accent-strong)]"
            >
              {post.category}
            </Link>
            <span className="tabular text-[var(--ink-muted)]">
              {formatDate(post.publishedAt || post.createdAt)} · 閱讀約 {estimateReadMinutes(post.content)} 分鐘
            </span>
          </div>
          <h1 className="text-2xl font-black leading-snug tracking-tight text-[var(--ink)] sm:text-3xl">
            {post.title}
          </h1>
          {post.excerpt ? (
            <p className="text-sm leading-6 text-[var(--ink-soft)]">{post.excerpt}</p>
          ) : null}
        </header>

        {post.coverImage ? (
          <div className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper)]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.coverImage}
              alt={post.title}
              className="max-h-[420px] w-full object-cover"
            />
          </div>
        ) : null}

        {/* 正文（純 React 安全渲染，無 dangerouslySetInnerHTML） */}
        <section className="wire-card !p-5 sm:!p-7">
          <BlogMarkdown content={post.content} />
        </section>

        {/* 精選商品導購卡片 */}
        {hasCta ? (
          <section className="wire-card flex flex-col gap-3 !border-[var(--accent)]/45 !bg-[var(--accent-soft)]/50 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="text-[11px] font-extrabold tracking-wide text-[var(--accent-strong)]">
                EZPAKKU 精選推薦
              </p>
              <p className="text-sm font-black text-[var(--ink)]">
                {post.ctaLabel || "查看本文推薦好物"}
              </p>
            </div>
            <BlogCtaLink
              href={post.ctaUrl}
              label={post.ctaLabel || "查看本文推薦好物"}
              postTitle={post.title}
              category={post.category}
            />
          </section>
        ) : null}

        {/* 文末導流回打包工具 */}
        <section className="wire-card flex flex-col items-center gap-3 p-6 text-center">
          <p className="text-sm font-black text-[var(--ink)]">把這趟旅程的行李一次整理好</p>
          <p className="max-w-md text-xs leading-5 text-[var(--ink-soft)]">
            用 EZpakku 幫你自動帶入 30 國必帶簽證、電子檔專區、包中包防呆與當地即時天氣預報。
          </p>
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            <Link href="/new" className="wire-btn wire-btn-primary !px-5 !text-xs">
              免費建立我的打包清單
            </Link>
            <Link href="/blog" className="wire-btn !px-4 !text-xs">
              看更多攻略文章
            </Link>
          </div>
        </section>
      </article>
    </Phone>
    </>
  );
}
