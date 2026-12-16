import { NextResponse } from "next/server";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const MAX_BYTES = 5 * 1024 * 1024; // 5MB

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

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "請選擇一張圖片檔案" }, { status: 400 });
    }
    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json({ error: "僅支援 JPG、PNG、WebP 或 GIF 圖片" }, { status: 400 });
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: "圖片檔案不能超過 5 MB" }, { status: 400 });
    }

    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
          ? "webp"
          : file.type === "image/gif"
            ? "gif"
            : "jpg";
    const stamp = new Date().toISOString().slice(0, 10).replace(/-/g, "");
    const objectPath = `${stamp}/${crypto.randomUUID()}.${ext}`;
    const bytes = new Uint8Array(await file.arrayBuffer());

    const admin = createAdminClient();
    const { error } = await admin.storage.from("blog-images").upload(objectPath, bytes, {
      contentType: file.type,
      cacheControl: "31536000",
      upsert: false,
    });
    if (error) {
      return NextResponse.json({ error: `圖片上傳失敗：${error.message}` }, { status: 500 });
    }

    const { data: publicUrlData } = admin.storage.from("blog-images").getPublicUrl(objectPath);
    return NextResponse.json({ url: publicUrlData.publicUrl });
  } catch {
    return NextResponse.json({ error: "圖片上傳過程發生異常" }, { status: 500 });
  }
}
