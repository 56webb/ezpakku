"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { IconCheck, IconClose, IconPlus } from "@/components/icons";
import { BottomSheet } from "@/components/ui";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "ezpakku:a2hs-dismissed-v1";
const subscribeNoop = () => () => {};

function getIsStandalone(): boolean {
  if (typeof window === "undefined") return true;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia?.("(display-mode: standalone)").matches === true ||
    nav.standalone === true
  );
}

function getIsIOS(): boolean {
  if (typeof navigator === "undefined") return false;
  return /iPhone|iPad|iPod/i.test(navigator.userAgent);
}

function getIsInAppBrowser(): boolean {
  if (typeof navigator === "undefined") return false;
  return /Line\/|Instagram|Threads|FBAN|FBAV|FB_IAB|Twitter|MicroMessenger/i.test(navigator.userAgent);
}

function getDismissedInitial(): boolean {
  if (typeof window === "undefined") return false;
  return window.localStorage.getItem(DISMISS_KEY) === "1";
}

export function AddToHomeBanner({ dismissible = false }: { dismissible?: boolean }) {
  const isStandalone = useSyncExternalStore(subscribeNoop, getIsStandalone, () => true);
  const isIOS = useSyncExternalStore(subscribeNoop, getIsIOS, () => false);
  const isInApp = useSyncExternalStore(subscribeNoop, getIsInAppBrowser, () => false);
  const storedDismissed = useSyncExternalStore(subscribeNoop, getDismissedInitial, () => false);

  const [dismissedNow, setDismissedNow] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);

  useEffect(() => {
    function onBeforeInstall(event: Event) {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    }
    function onAppInstalled() {
      setInstalled(true);
      setDeferredPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  // 已從主畫面開啟、剛完成安裝、或使用者已關閉提示時不顯示
  if (isStandalone || installed) return null;
  if (dismissible && (storedDismissed || dismissedNow)) return null;

  async function handleAction() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstalled(true);
      }
      setDeferredPrompt(null);
      return;
    }
    setGuideOpen(true);
  }

  function handleDismiss() {
    setDismissedNow(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // 忽略無痕模式寫入限制
    }
  }

  return (
    <>
      <section
        aria-label="推薦加入手機主畫面"
        className="relative rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/45 p-4"
      >
        {dismissible ? (
          <button
            type="button"
            aria-label="先隱藏加入主畫面提示"
            onClick={handleDismiss}
            className="absolute right-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full text-[var(--ink-muted)] transition hover:bg-white/70 hover:text-[var(--ink)]"
          >
            <IconClose size={14} />
          </button>
        ) : null}

        <div className="flex flex-col gap-2.5 pr-6">
          <div className="space-y-1">
            <span className="inline-block rounded-full bg-[var(--accent)] px-2.5 py-0.5 text-[10.5px] font-extrabold tracking-wide text-white">
              強力推薦
            </span>
            <h2 className="text-sm font-black text-[var(--ink)]">
              把 EZpakku 加到手機主畫面
            </h2>
            <p className="text-xs leading-5 text-[var(--ink-soft)]">
              加到桌面可獲得<strong className="text-[var(--ink)]">最佳滿版操作比例</strong>（沒有瀏覽器上下網址列干擾），下次出國打包時在桌面一眼就能找得到！
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAction()}
              className="wire-btn wire-btn-primary !min-h-[40px] gap-1.5 !px-4 !text-xs"
            >
              <IconPlus size={14} />
              <span>{deferredPrompt ? "一鍵加入主畫面" : "加到手機主畫面"}</span>
            </button>
            <Link
              href="/icons"
              className="text-xs font-bold text-[var(--accent-strong)] hover:underline"
            >
              挑選桌面圖示 ›
            </Link>
          </div>
        </div>
      </section>

      <BottomSheet
        open={guideOpen}
        title="2 步驟把 EZpakku 加到主畫面"
        onClose={() => setGuideOpen(false)}
      >
        <div className="flex flex-col gap-3.5 text-sm leading-6 text-[var(--ink-soft)]">
          <p className="rounded-xl bg-[var(--accent-soft)]/50 px-3.5 py-2.5 text-xs font-semibold leading-5 text-[var(--accent-strong)]">
            加到主畫面後會以<strong>滿版 App 比例</strong>開啟，不只畫面最舒適好按，以後每次出國要收行李，在手機桌面一點就能馬上用，再也不用找網址！
          </p>

          {isInApp ? (
            <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3.5 py-2.5 text-xs leading-5 text-[#92400e]">
              <p className="font-extrabold">你目前在 App 內建瀏覽器中</p>
              <p className="mt-0.5">
                請先點右上角「<strong>⋯</strong>」選擇「<strong>以 Safari / Chrome 開啟</strong>」，再照下方步驟加入主畫面。
              </p>
            </div>
          ) : null}

          {isIOS ? (
            <ol className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-xs text-[var(--ink)]">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-black text-white">
                  1
                </span>
                <span>
                  點擊 Safari 畫面最下方的「<strong>分享 ⍐</strong>」按鈕（一個方框往上箭頭的圖示）。
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-black text-white">
                  2
                </span>
                <span>
                  往下滑點選「<strong>加入主畫面</strong>」，再按右上角「<strong>新增</strong>」就完成了！
                </span>
              </li>
            </ol>
          ) : (
            <ol className="space-y-2.5 rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-xs text-[var(--ink)]">
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-black text-white">
                  1
                </span>
                <span>
                  點擊瀏覽器右上角的「<strong>⋮</strong>」選單按鈕。
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[var(--accent)] text-[11px] font-black text-white">
                  2
                </span>
                <span>
                  點選「<strong>加到主畫面</strong>」或「<strong>安裝應用程式</strong>」即可一鍵放進桌面！
                </span>
              </li>
            </ol>
          )}

          <div className="flex items-center justify-between gap-2 pt-1">
            <Link
              href="/icons"
              onClick={() => setGuideOpen(false)}
              className="text-xs font-bold text-[var(--accent)] hover:underline"
            >
              想先換個桌面圖示款式？
            </Link>
            <button
              type="button"
              onClick={() => setGuideOpen(false)}
              className="wire-btn wire-btn-primary !min-h-[40px] gap-1 !px-5 !text-xs"
            >
              <IconCheck size={14} />
              <span>知道了</span>
            </button>
          </div>
        </div>
      </BottomSheet>
    </>
  );
}
