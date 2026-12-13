"use client";

import { updateAppState } from "@/lib/browser-state";
import { OAUTH_FLAG } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** 啟動 Google OAuth 登入；一律帶 prompt=select_account 方便切換帳號。 */
export async function startGoogleAuth(options?: { next?: string; switchAccount?: boolean }): Promise<string | null> {
  if (!isSupabaseConfigured()) return "目前尚未設定雲端登入環境。";
  const next = options?.next && options.next.startsWith("/") && !options.next.startsWith("//") ? options.next : "/";
  const { createClient } = await import("@/lib/supabase/client");
  const supabase = createClient();

  if (options?.switchAccount) {
    updateAppState((current) => ({ ...current, sessionUserId: null }));
    await supabase.auth.signOut();
  }

  sessionStorage.setItem(OAUTH_FLAG, "1");
  const { error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: {
        prompt: "select_account",
      },
    },
  });

  if (error) {
    sessionStorage.removeItem(OAUTH_FLAG);
    return "Google 登入無法啟動，請稍後再試。";
  }
  return null;
}

/** 啟動 LINE Login；切換帳號時先登出目前 session 並加上 switch=1。 */
export async function startLineAuth(options?: { next?: string; switchAccount?: boolean }): Promise<void> {
  const next = options?.next && options.next.startsWith("/") && !options.next.startsWith("//") ? options.next : "/";
  if (options?.switchAccount) {
    updateAppState((current) => ({ ...current, sessionUserId: null }));
    if (isSupabaseConfigured()) {
      const { createClient } = await import("@/lib/supabase/client");
      await createClient().auth.signOut();
    }
  }
  sessionStorage.setItem(OAUTH_FLAG, "1");
  const params = new URLSearchParams({ next });
  if (options?.switchAccount) params.set("switch", "1");
  window.location.href = `/api/auth/line/login?${params.toString()}`;
}
