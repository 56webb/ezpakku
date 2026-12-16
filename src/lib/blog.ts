import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabaseKey, supabaseUrl } from "@/lib/supabase/env";

export type BlogPost = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  category: string;
  coverImage: string;
  content: string;
  ctaLabel: string;
  ctaUrl: string;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export const BLOG_CATEGORIES = ["裝備評測", "入境攻略", "打包技巧", "航空規定"] as const;

type DbBlogRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string | null;
  category: string | null;
  cover_image: string | null;
  content: string | null;
  cta_label: string | null;
  cta_url: string | null;
  is_published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at: string;
};

export function mapDbBlogPost(row: DbBlogRow): BlogPost {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    excerpt: row.excerpt ?? "",
    category: row.category || "裝備評測",
    coverImage: row.cover_image ?? "",
    content: row.content ?? "",
    ctaLabel: row.cta_label ?? "",
    ctaUrl: row.cta_url ?? "",
    isPublished: Boolean(row.is_published),
    publishedAt: row.published_at ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/** 將網址代碼標準化為 URL 安全的英數與連字號格式。 */
export function normalizeSlug(raw: string): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return cleaned || `post-${Date.now().toString(36).slice(-6)}`;
}

/** 估算繁體中文文章閱讀時間（分鐘）。 */
export function estimateReadMinutes(content: string): number {
  const chars = content.replace(/\s+/g, "").length;
  return Math.max(1, Math.round(chars / 350));
}

function createPublicAnonClient() {
  const url = supabaseUrl();
  const key = supabaseKey();
  if (!url || !key) return null;
  return createSupabaseClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** 公開讀取所有已發布文章（供 /blog 與 sitemap.xml 使用）。 */
export async function fetchPublishedPosts(): Promise<BlogPost[]> {
  if (!isSupabaseConfigured()) return [];
  const client = createPublicAnonClient();
  if (!client) return [];
  try {
    const { data, error } = await client
      .from("blog_posts")
      .select(
        "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
      )
      .eq("is_published", true)
      .order("published_at", { ascending: false, nullsFirst: false })
      .order("created_at", { ascending: false })
      .limit(100);
    if (error || !data) return [];
    return (data as DbBlogRow[]).map(mapDbBlogPost);
  } catch {
    return [];
  }
}

/** 公開讀取單篇已發布文章（供 /blog/[slug] 使用）。 */
export async function fetchPublishedPostBySlug(slug: string): Promise<BlogPost | null> {
  if (!isSupabaseConfigured()) return null;
  const client = createPublicAnonClient();
  if (!client) return null;
  try {
    const { data, error } = await client
      .from("blog_posts")
      .select(
        "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
      )
      .eq("slug", slug)
      .eq("is_published", true)
      .maybeSingle();
    if (error || !data) return null;
    return mapDbBlogPost(data as DbBlogRow);
  } catch {
    return null;
  }
}
