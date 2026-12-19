"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { startGoogleAuth, startLineAuth } from "@/lib/auth-client";
import { LOGIN_DISCLAIMER } from "@/lib/constants";
import { DEMO_USERS } from "@/lib/domain";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { useStore } from "@/lib/store";
import { BrandLogo } from "@/components/brand-logo";
import { IconAlert, IconBolt, IconGoogle, IconLine, IconUsers } from "@/components/icons";
import { InteractiveDemo } from "@/components/interactive-demo";
import { BottomSheet, ErrorText, Phone } from "@/components/ui";

const subscribeNoop = () => () => {};
function detectInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Line\/|Instagram|Threads|FBAN|FBAV|FB_IAB|Twitter|MicroMessenger/i.test(navigator.userAgent);
}

function safeNext(value: string | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return "/";
  return value;
}

function mapAuthError(code: string | null): string {
  switch (code) {
    case "line_not_configured":
      return "LINE 登入尚未設定完成，請先在環境變數填入 LINE_CHANNEL_ID、LINE_CHANNEL_SECRET 與 SUPABASE_SERVICE_ROLE_KEY。";
    case "line_cancelled":
      return "已取消 LINE 登入。";
    case "line_state_mismatch":
      return "LINE 登入驗證已過期，請再試一次。";
    case "line_token_failed":
    case "line_profile_failed":
    case "line_account_failed":
    case "line_session_failed":
    case "line_auth_failed":
      return "LINE 登入失敗，請稍後再試。";
    case "google_not_configured":
      return "Google 登入尚未設定完成，請確認 GOOGLE_CLIENT_ID 與 GOOGLE_CLIENT_SECRET 環境變數。";
    case "google_cancelled":
      return "已取消 Google 登入。";
    case "google_state_mismatch":
      return "Google 登入驗證已過期，請再試一次。";
    case "google_token_failed":
    case "google_profile_failed":
    case "google_account_failed":
    case "google_session_failed":
    case "google_auth_failed":
      return "Google 登入失敗，請稍後再試。";
    default:
      return "";
  }
}

export function LoginScreen() {
  const store = useStore();
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const urlError = mapAuthError(params.get("error"));
  const [localError, setLocalError] = useState("");
  const [signingInProvider, setSigningInProvider] = useState<"google" | "line" | null>(null);
  const [demoOpen, setDemoOpen] = useState(false);
  const inAppBrowser = useSyncExternalStore(subscribeNoop, detectInAppBrowser, () => false);
  const cloudReady = isSupabaseConfigured();
  /** 正式站且 Supabase 就緒時隱藏示範帳；本機開發或尚未接雲端時保留測試帳 */
  const showDemoLogin = !cloudReady || process.env.NODE_ENV !== "production";
  const error = localError || urlError;

  useEffect(() => {
    if (store.user) router.replace(next);
  }, [store.user, next, router]);

  // 從 OAuth 供應商頁按瀏覽器返回鍵回來（BFCache 還原）時，重置「前往驗證中…」鎖定狀態
  useEffect(() => {
    const handlePageShow = () => {
      setSigningInProvider(null);
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  // 已登入時不先閃現完整登入表單，直接顯示導向中畫面
  if (!store.ready || store.user) {
    return (
      <Phone>
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="text-sm font-semibold text-[var(--ink-soft)]">正在載入打包清單…</p>
        </div>
      </Phone>
    );
  }

  async function signInWithGoogle() {
    setLocalError("");
    setSigningInProvider("google");
    const authError = await startGoogleAuth({ next });
    if (authError) {
      setSigningInProvider(null);
      setLocalError(authError);
    }
  }

  async function signInWithLine() {
    setLocalError("");
    setSigningInProvider("line");
    await startLineAuth({ next });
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
              使用 Google 或 LINE 帳號登入，清單將自動同步到雲端，跨手機與電腦隨時接著打包。
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 rounded-2xl border border-[var(--line)] bg-white p-3.5 text-xs">
            <div className="flex items-center gap-2.5 text-[var(--ink)]">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <IconBolt size={15} />
              </span>
              <span className="font-semibold">託運與隨身智慧分流，自動帶入當地天氣與插頭</span>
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

          <button
            type="button"
            onClick={() => setDemoOpen(true)}
            className="flex items-center justify-between gap-2 rounded-2xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 px-4 py-3 text-left transition hover:bg-[var(--accent-soft)]"
          >
            <div>
              <p className="text-xs font-black text-[var(--accent-strong)]">還沒用過？先花 30 秒看看怎麼用</p>
              <p className="mt-0.5 text-[11px] font-semibold text-[var(--ink-soft)]">
                看看插座提醒與小包分類，怎麼讓打包變輕鬆
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--accent)] px-2.5 py-1 text-[11px] font-extrabold text-white">
              看看 →
            </span>
          </button>

          {inAppBrowser ? (
            <div className="rounded-2xl border border-[#f5c2c7] bg-[#fff5f5] px-3.5 py-2.5 text-xs leading-5 text-[#9f1239]">
              <p className="font-extrabold">偵測到您正在 App 內建瀏覽器中開啟</p>
              <p className="mt-0.5">
                若要使用 <strong>Google 登入</strong>，請先點右上角「⋯」改用 Safari 或 Chrome 開啟（Google 安全政策會阻擋內建瀏覽器）；或直接使用下方 <strong>LINE 登入</strong>。
              </p>
            </div>
          ) : null}

          {cloudReady ? (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                disabled={signingInProvider !== null}
                className="wire-btn wire-btn-primary !min-h-[50px] !text-[15px]"
                onClick={() => void signInWithGoogle()}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white">
                  <IconGoogle size={15} />
                </span>
                <span>{signingInProvider === "google" ? "前往 Google 驗證…" : "使用 Google 帳號登入"}</span>
              </button>
              <button
                type="button"
                data-testid="login-line"
                disabled={signingInProvider !== null}
                className="wire-btn !min-h-[50px] !border-[#06C755] !bg-[#06C755] !text-[15px] !text-white hover:!bg-[#05b34c]"
                onClick={() => void signInWithLine()}
              >
                <IconLine size={19} />
                <span>{signingInProvider === "line" ? "前往 LINE 驗證…" : "使用 LINE 帳號登入"}</span>
              </button>
            </div>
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

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--line-soft)] pt-3 text-xs text-[var(--ink-muted)]">
          <div className="flex items-center gap-2.5">
            <Link href="/privacy" className="hover:text-[var(--ink)] hover:underline">
              隱私權政策
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/terms" className="hover:text-[var(--ink)] hover:underline">
              服務條款
            </Link>
          </div>
          <Link href="/site" className="font-semibold text-[var(--accent)] hover:underline">
            認識 EZpakku 特色 ›
          </Link>
        </footer>
      </main>

      <BottomSheet
        open={demoOpen}
        title="30 秒認識 EZpakku"
        onClose={() => setDemoOpen(false)}
      >
        <InteractiveDemo compact onFinish={() => setDemoOpen(false)} />
      </BottomSheet>
    </Phone>
  );
}
