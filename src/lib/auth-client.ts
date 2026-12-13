"use client";

import { updateAppState } from "@/lib/browser-state";
import { OAUTH_FLAG } from "@/lib/constants";
import { isSupabaseConfigured } from "@/lib/supabase/env";

/** 啟動 Google OAuth 登入（走自有網域 /api/auth/google/login，一律顯示帳號選擇器）。 */
export async function startGoogleAuth(options?: { next?: string; switchAccount?: boolean }): Promise<string | null> {
  if (!isSupabaseConfigured()) return "目前尚未設定雲端登入環境。";
  const next = options?.next && options.next.startsWith("/") && !options.next.startsWith("//") ? options.next : "/";

  if (options?.switchAccount) {
    updateAppState((current) => ({ ...current, sessionUserId: null }));
    const { createClient } = await import("@/lib/supabase/client");
    await createClient().auth.signOut();
  }

  sessionStorage.setItem(OAUTH_FLAG, "1");
  const params = new URLSearchParams({ next });
  // OAuth 導向必須使用完整瀏覽器跳轉至伺服器端 Route Handler
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/api/auth/google/login?${params.toString()}`;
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
  // OAuth 導向必須使用完整瀏覽器跳轉至伺服器端 Route Handler
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.href = `/api/auth/line/login?${params.toString()}`;
}
