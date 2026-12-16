import { NextResponse } from "next/server";
import { mapDbBlogPost, normalizeSlug } from "@/lib/blog";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured() || !supabaseServiceRoleKey()) return false;
  try {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (typeof sub !== "string" || !sub) return false;
    const { data: profile } = await supabase
      .from("users")
      .select("is_admin")
      .eq("id", sub)
      .maybeSingle();
    return Boolean(profile?.is_admin);
  } catch {
    return false;
  }
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("blog_posts")
      .select(
        "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
      )
      .order("updated_at", { ascending: false })
      .limit(200);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      { posts: (data ?? []).map(mapDbBlogPost) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "讀取文章清單失敗" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const body = (await request.json()) as {
      id?: string;
      slug?: string;
      title?: string;
      excerpt?: string;
      category?: string;
      coverImage?: string;
      content?: string;
      ctaLabel?: string;
      ctaUrl?: string;
      isPublished?: boolean;
    };

    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json({ error: "文章標題不能空白" }, { status: 400 });
    }
    const slug = normalizeSlug(body.slug?.trim() || title);
    const isPublished = Boolean(body.isPublished);
    const nowIso = new Date().toISOString();

    const admin = createAdminClient();

    if (body.id) {
      const { data: existing } = await admin
        .from("blog_posts")
        .select("published_at")
        .eq("id", body.id)
        .maybeSingle();

      const { data, error } = await admin
        .from("blog_posts")
        .update({
          slug,
          title,
          excerpt: String(body.excerpt ?? "").trim(),
          category: String(body.category ?? "裝備評測").trim() || "裝備評測",
          cover_image: String(body.coverImage ?? "").trim(),
          content: String(body.content ?? ""),
          cta_label: String(body.ctaLabel ?? "").trim(),
          cta_url: String(body.ctaUrl ?? "").trim(),
          is_published: isPublished,
          published_at: isPublished ? (existing?.published_at ?? nowIso) : existing?.published_at ?? null,
          updated_at: nowIso,
        })
        .eq("id", body.id)
        .select(
          "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
        )
        .single();

      if (error) {
        const msg = error.code === "23505" ? "這個網址代碼（slug）已經被其他文章使用了，請換一個。" : error.message;
        return NextResponse.json({ error: msg }, { status: 400 });
      }
      return NextResponse.json({ post: mapDbBlogPost(data) });
    }

    const { data, error } = await admin
      .from("blog_posts")
      .insert({
        slug,
        title,
        excerpt: String(body.excerpt ?? "").trim(),
        category: String(body.category ?? "裝備評測").trim() || "裝備評測",
        cover_image: String(body.coverImage ?? "").trim(),
        content: String(body.content ?? ""),
        cta_label: String(body.ctaLabel ?? "").trim(),
        cta_url: String(body.ctaUrl ?? "").trim(),
        is_published: isPublished,
        published_at: isPublished ? nowIso : null,
        updated_at: nowIso,
      })
      .select(
        "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
      )
      .single();

    if (error) {
      const msg = error.code === "23505" ? "這個網址代碼（slug）已經被其他文章使用了，請換一個。" : error.message;
      return NextResponse.json({ error: msg }, { status: 400 });
    }
    return NextResponse.json({ post: mapDbBlogPost(data) });
  } catch {
    return NextResponse.json({ error: "儲存文章失敗" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "缺少文章 ID" }, { status: 400 });
    }
    const admin = createAdminClient();
    const { error } = await admin.from("blog_posts").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "刪除文章失敗" }, { status: 500 });
  }
}
