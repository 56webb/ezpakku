"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  APP_ICONS,
  getAppIcon,
  setStoredAppIconId,
} from "@/lib/app-icons";
import { useStore } from "@/lib/store";
import { IconCheck, IconChevronLeft } from "@/components/icons";
import { Phone } from "@/components/ui";

export function IconWardrobeScreen({ activeId }: { activeId: string }) {
  const router = useRouter();
  const store = useStore();
  const active = getAppIcon(activeId);
  const backHref = store.user ? "/" : "/site";
  const guideRef = useRef<HTMLElement | null>(null);
  const [highlightGuide, setHighlightGuide] = useState(false);

  // 若使用者是從手機桌面捷徑打開此安裝頁，直接無縫導回首頁。
  useEffect(() => {
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as { standalone?: boolean }).standalone === true;
    if (isStandalone) {
      router.replace("/");
      return;
    }
    setStoredAppIconId(active.id);
    // 確保 iOS Safari 與 Android Chrome 的主畫面連結皆指向目前選定的款式
    document.querySelectorAll<HTMLLinkElement>('link[rel="apple-touch-icon"]').forEach((el) => {
      el.href = active.icon180;
    });
    document.querySelectorAll<HTMLLinkElement>('link[rel="manifest"]').forEach((el) => {
      el.href = `/api/manifest?icon=${active.id}`;
    });
  }, [active.id, active.icon180, router]);

  return (
    <Phone
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2">
            <Link href={backHref} className="icon-btn !h-8 !w-8 !rounded-full" aria-label="返回">
              <IconChevronLeft size={18} />
            </Link>
            <div>
              <h1 className="text-[15px] font-black text-[var(--ink)]">主畫面圖示衣櫃</h1>
              <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                挑一件行李箱造型，加到手機桌面
              </p>
            </div>
          </div>
          <Link href={backHref} className="text-xs font-extrabold text-[var(--accent)] hover:underline">
            關閉
          </Link>
        </header>
      }
    >
      <main className="flex flex-col gap-4 p-4 pb-8">
        {/* 造型預覽卡（直接呈現去背行李箱，無外框） */}
        <section
          className="wire-card flex flex-col items-center gap-3 py-5 text-center"
          style={{ background: `linear-gradient(180deg, ${active.bg} 0%, #ffffff 100%)` }}
        >
          <div className="flex flex-col items-center gap-1.5">
            <div className="flex h-[96px] w-[96px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={active.cutout}
                alt={`EZpakku ${active.name} 圖示預覽`}
                width={96}
                height={96}
                className="h-full w-full object-contain drop-shadow-[0_4px_10px_rgba(22,43,61,0.14)]"
              />
            </div>
            <span className="text-xs font-bold text-[var(--ink)]">EZpakku</span>
          </div>
          <div>
            <p className="text-base font-black text-[var(--ink)]">{active.name}</p>
            <p className="mt-0.5 text-xs font-medium text-[var(--ink-soft)]">{active.tagline}</p>
          </div>
          <button
            type="button"
            data-testid="scroll-to-install-guide"
            onClick={() => {
              guideRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
              setHighlightGuide(true);
              window.setTimeout(() => setHighlightGuide(false), 1800);
            }}
            className="wire-btn wire-btn-primary !min-h-[38px] !px-4 !text-xs"
          >
            教我加到手機桌面
          </button>
        </section>

        {/* 3x3 九宮格衣櫃 */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-extrabold tracking-wide text-[var(--ink-soft)]">
              選擇造型（共 {APP_ICONS.length} 款）
            </h2>
            <span className="text-[11px] font-semibold text-[var(--accent)]">點選立即切換</span>
          </div>
          <div className="grid grid-cols-3 gap-2.5">
            {APP_ICONS.map((item) => {
              const selected = item.id === active.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`app-icon-${item.id}`}
                  aria-pressed={selected}
                  onClick={() => {
                    setStoredAppIconId(item.id);
                    if (item.id !== active.id) {
                      // 使用完整導頁讓 Safari 重新載入對應的 apple-touch-icon <head>
                      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
                      window.location.assign(`/icons/${item.id}`);
                    }
                  }}
                  className={`relative flex flex-col items-center gap-1.5 rounded-2xl border p-2.5 text-center transition ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent-soft)]/60 shadow-sm"
                      : "border-[var(--line)] bg-white hover:border-[#c2cdd3]"
                  }`}
                >
                  {selected ? (
                    <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[var(--accent)] text-white shadow-sm">
                      <IconCheck size={11} />
                    </span>
                  ) : null}
                  <div className="flex h-16 w-16 items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={item.cutout}
                      alt={item.name}
                      width={64}
                      height={64}
                      className="h-full w-full object-contain drop-shadow-[0_2px_4px_rgba(22,43,61,0.12)]"
                    />
                  </div>
                  <span className="text-xs font-extrabold text-[var(--ink)]">{item.name}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* 加入主畫面教學 */}
        <section
          ref={guideRef}
          className={`wire-card flex flex-col gap-2.5 bg-[var(--paper)] transition-all duration-300 ${
            highlightGuide ? "!border-[var(--accent)] ring-2 ring-[var(--accent)]/30" : ""
          }`}
        >
          <h2 className="text-xs font-extrabold tracking-wide text-[var(--ink)]">
            如何將「{active.name}」加到手機主畫面？
          </h2>
          <ol className="space-y-1.5 text-xs leading-5 text-[var(--ink-soft)]">
            <li>
              <strong className="text-[var(--ink)]">iPhone（Safari）</strong>：確認上方已選好喜歡的造型 →
              點瀏覽器底部「<strong>分享 ⍐</strong>」按鈕 → 選「<strong>加入主畫面</strong>」→ 點「新增」。
            </li>
            <li>
              <strong className="text-[var(--ink)]">Android（Chrome）</strong>：點右上角「<strong>⋮</strong>」選單 →
              選「<strong>加到主畫面</strong>」或「安裝應用程式」。
            </li>
          </ol>
          <p className="text-[11px] leading-4 text-[var(--ink-muted)]">
            提示：從桌面點開這個圖示後會自動回到「我的清單」首頁；之後想換別件衣服，再回到這裡挑選並重新加入主畫面即可。
          </p>
        </section>
      </main>
    </Phone>
  );
}
