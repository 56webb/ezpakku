"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { LOGIN_DISCLAIMER, OAUTH_FLAG } from "@/lib/constants";
import { DEMO_USERS } from "@/lib/domain";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useStore } from "@/lib/store";
import { BrandLogo } from "@/components/brand-logo";
import { IconAlert, IconBolt, IconGoogle, IconUsers } from "@/components/icons";
import { ErrorText, Phone } from "@/components/ui";

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export function LoginScreen() {
  const store = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [error, setError] = useState("");
  const [signingIn, setSigningIn] = useState(false);
  const googleReady = isSupabaseConfigured();
  /** 正式站且 Supabase 就緒時隱藏示範帳；本機開發或尚未接雲端時保留測試帳 */
  const showDemoLogin = !googleReady || process.env.NODE_ENV !== "production";

  useEffect(() => {
    if (store.user) router.replace(next);
  }, [store.user, next, router]);

  async function signInWithGoogle() {
    setError("");
    setSigningIn(true);
    sessionStorage.setItem(OAUTH_FLAG, "1");
    const { createClient } = await import("@/lib/supabase/client");
    const supabase = createClient();
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
    if (authError) {
      sessionStorage.removeItem(OAUTH_FLAG);
      setSigningIn(false);
      setError("Google 登入無法啟動，請稍後再試。");
    }
  }

  return (
    <Phone>
      <main className="flex min-h-full flex-col justify-between gap-6 p-6">
        <div className="flex flex-col gap-5 pt-4">
          <div className="flex items-center gap-3">
            <BrandLogo size={52} />
            <div>
              <p className="brand-mark">EZPAKKU</p>
              <p className="text-xs font-semibold text-[var(--ink-soft)]">TRAVEL PACKING SYSTEM</p>
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-[1.85rem] font-black leading-[1.18] tracking-tight text-[var(--ink)]">
              出發前，把每件行李
              <br />
              放進對的包包
            </h1>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              使用 Google 帳號登入，清單將自動同步到雲端，跨手機與電腦隨時接著打包。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--line)] bg-white p-3.5 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <IconBolt size={15} />
              </span>
              <span className="font-semibold">托運與隨身智慧分流，自動帶入當地天氣與插頭</span>
            </div>
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--warn-soft)] text-[var(--warn)]">
                <IconAlert size={15} />
              </span>
              <span className="font-semibold">內建 2026 民航局行動電源與液體安檢防呆</span>
            </div>
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#eef4fa] text-[#234b6e]">
                <IconUsers size={15} />
              </span>
              <span className="font-semibold">一鍵產生分享連結，與旅伴即時同步打包進度</span>
            </div>
          </div>

          {googleReady ? (
            <button
              type="button"
              disabled={signingIn}
              className="wire-btn wire-btn-primary !min-h-[50px] !text-[15px]"
              onClick={() => void signInWithGoogle()}
            >
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                <IconGoogle size={15} />
              </span>
              <span>{signingIn ? "前往 Google 驗證…" : "使用 Google 帳號登入"}</span>
            </button>
          ) : (
            <p className="rounded-xl border border-[var(--line)] bg-white px-3.5 py-2.5 text-xs leading-5 text-[var(--ink-soft)]">
              目前為離線／開發模式，可使用下方本機示範身份體驗完整流程。
            </p>
          )}

          <p className="text-xs leading-5 text-[var(--ink-muted)]">{LOGIN_DISCLAIMER}</p>

          <ErrorText>{error}</ErrorText>

          {showDemoLogin ? (
            <div className="mt-1 flex flex-col gap-2 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--paper-subtle)] p-3.5">
              <p className="text-[11px] font-bold tracking-wide text-[var(--ink-soft)]">開發測試身份</p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_USERS.map((user) => (
                  <button
                    key={user.id}
                    type="button"
                    data-testid={`login-${user.id}`}
                    className="wire-btn !min-h-[40px] !text-xs"
                    onClick={() => {
                      store.signInDemo(user.id);
                      router.replace(next);
                    }}
                  >
                    以{user.name}繼續
                  </button>
                ))}
              </div>
              <button
                type="button"
                className="mt-1 text-left text-xs font-semibold text-[var(--ink-muted)] hover:text-[var(--ink)]"
                onClick={store.resetDemo}
              >
                清除這台裝置的測試資料
              </button>
            </div>
          ) : null}
        </div>

        <footer className="flex items-center justify-between border-t border-[var(--line-soft)] pt-3 text-xs text-[var(--ink-muted)]">
          <span>EZpakku</span>
          <Link href="/site" className="font-semibold text-[var(--accent)] hover:underline">
            認識 EZpakku 特色 ›
          </Link>
        </footer>
      </main>
    </Phone>
  );
}
