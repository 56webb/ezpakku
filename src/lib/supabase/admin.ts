import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/supabase/env";

/** 取得伺服器端專用 Supabase Service Role Key（絕不可暴露給前端）。 */
export function supabaseServiceRoleKey(): string {
  return process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
}

export function isLineLoginConfigured(): boolean {
  return Boolean(
    process.env.LINE_CHANNEL_ID &&
      process.env.LINE_CHANNEL_SECRET &&
      supabaseUrl() &&
      supabaseServiceRoleKey(),
  );
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID &&
      process.env.GOOGLE_CLIENT_SECRET &&
      supabaseUrl() &&
      supabaseServiceRoleKey(),
  );
}

/** 僅供伺服器端 Route Handler 使用的 Admin Client。 */
export function createAdminClient() {
  const url = supabaseUrl();
  const key = supabaseServiceRoleKey();
  if (!url || !key) {
    throw new Error("缺少 SUPABASE_SERVICE_ROLE_KEY 或 NEXT_PUBLIC_SUPABASE_URL");
  }
  return createSupabaseClient(url, key, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
