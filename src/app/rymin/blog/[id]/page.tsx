import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BlogStudio } from "@/components/admin/blog-studio";
import { mapDbBlogPost, type BlogPost } from "@/lib/blog";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export const instant = false;

export const metadata: Metadata = {
  title: "寫作工作室 · RYMIN",
  robots: { index: false, follow: false },
};

export default function AdminBlogEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#f7f8f7] text-sm font-bold text-[var(--ink-soft)]">
          載入寫作工作室…
        </div>
      }
    >
      <AdminBlogEditorGate params={params} />
    </Suspense>
  );
}

async function AdminBlogEditorGate({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data: claimsData } = await supabase.auth.getClaims();
      const sub = claimsData?.claims?.sub;
      if (typeof sub !== "string" || !sub) notFound();
      const { data: profile } = await supabase
        .from("users")
        .select("is_admin")
        .eq("id", sub)
        .maybeSingle();
      if (!profile?.is_admin) notFound();
    } catch {
      notFound();
    }
  } else if (process.env.NODE_ENV !== "development") {
    notFound();
  }

  let initialPost: BlogPost | null = null;
  if (id !== "new" && isSupabaseConfigured() && supabaseServiceRoleKey()) {
    const admin = createAdminClient();
    const { data } = await admin
      .from("blog_posts")
      .select(
        "id, slug, title, excerpt, category, cover_image, content, cta_label, cta_url, is_published, published_at, created_at, updated_at",
      )
      .eq("id", id)
      .maybeSingle();
    if (!data) notFound();
    initialPost = mapDbBlogPost(data);
  }

  return <BlogStudio initialPost={initialPost} />;
}
