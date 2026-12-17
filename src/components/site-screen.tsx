import Link from "next/link";
import { AddToHomeBanner } from "@/components/add-to-home-banner";
import { BrandLockup, BrandLogo } from "@/components/brand-logo";
import { InteractiveDemo } from "@/components/interactive-demo";
import {
  IconAlert,
  IconBolt,
  IconCheck,
  IconSliders,
  IconUsers,
  WeatherIcon,
} from "@/components/icons";
import { BottomNav, Phone } from "@/components/ui";

/** 真正免登入 SSR 品牌官網頁（取代原空白佔位頁） */
export function SiteScreen() {
  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <BrandLockup size={32} subtitle="TRAVEL PACKING SYSTEM" />
          <Link href="/new" className="wire-btn wire-btn-primary !min-h-[36px] !px-3.5 !text-xs">
            開始打包
          </Link>
        </header>
      }
      footer={<BottomNav />}
    >
      <main className="mx-auto flex max-w-[820px] flex-col gap-5 p-5 pb-10">
        {/* Hero */}
        <section className="wire-card blueprint-grid flex flex-col items-start gap-4 p-6 md:flex-row md:items-center md:justify-between">
          <div className="max-w-[480px] space-y-2.5">
            <p className="brand-mark">EZPAKKU · EZ PACK, EZ GO</p>
            <h1 className="text-2xl font-black leading-[1.2] tracking-tight text-[var(--ink)] md:text-3xl">
              出發前，把每件行李
              <br />
              放進對的包包
            </h1>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              依目的地氣溫、天數與 2026 交通部民航局最新安檢規定，智慧分流託運與隨身行李，告別臨行前翻箱倒櫃的焦慮。
            </p>
            <div className="flex flex-wrap gap-2 pt-2">
              <Link href="/new" className="wire-btn wire-btn-primary">
                開始整理我的行李
              </Link>
              <Link href="/" className="wire-btn">
                前往我的清單
              </Link>
            </div>
          </div>
          <div className="hidden h-36 w-36 shrink-0 items-center justify-center rounded-[32px] border border-[var(--line)] bg-white shadow-sm md:flex">
            <BrandLogo size={96} />
          </div>
        </section>

        {/* 免登入 30 秒互動式試玩解說 */}
        <InteractiveDemo />

        {/* 強力推薦加入手機主畫面 */}
        <AddToHomeBanner />

        {/* 核心特色 */}
        <section className="space-y-2.5">
          <p className="brand-mark">WHY EZPAKKU</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <article className="wire-card flex flex-col gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
                <IconBolt size={18} />
              </span>
              <h2 className="text-base font-black text-[var(--ink)]">30 國入境與自駕把關</h2>
              <p className="text-xs leading-6 text-[var(--ink-soft)]">
                選好國家、天數與自駕需求，系統自動帶出當地簽證、Visit Japan Web、日文譯本或國際駕照等關鍵必帶文件。
              </p>
            </article>
            <article className="wire-card flex flex-col gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--gold-soft)] text-[var(--accent-gold)]">
                <IconSliders size={18} />
              </span>
              <h2 className="text-base font-black text-[var(--ink)]">小包分類・輕鬆打包</h2>
              <p className="text-xs leading-6 text-[var(--ink-soft)]">
                告別落落長的清單壓力！從 16 款旅行包款自由配置大箱與隨身小包，一次只收眼前這一袋，出國再內建專屬「電子檔」包。
              </p>
            </article>
          </div>
        </section>

        {/* 核心能力 */}
        <section className="wire-card space-y-4">
          <p className="brand-mark">BUILT FOR REAL TRIPS</p>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--warn-soft)] text-[var(--warn)]">
                <IconAlert size={16} />
              </span>
              <h3 className="text-sm font-black text-[var(--ink)]">2026 民航安檢防呆</h3>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                行動電源（限 2 顆）、備用鋰電池與打火機若誤放託運箱，即時亮起警示並附交通部民航局官方依據。
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--paper-subtle)]">
                <WeatherIcon kind="partly-cloudy" size={18} />
              </span>
              <h3 className="text-sm font-black text-[var(--ink)]">16 天前自動換真實預報</h3>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                遠期規劃參考去年同期氣候，出發前約 16 天自動切換 Open-Meteo 當地逐日天氣預報與降雨提醒。
              </p>
            </div>
            <div className="space-y-1.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#eef4fa] text-[#234b6e]">
                <IconUsers size={16} />
              </span>
              <h3 className="text-sm font-black text-[var(--ink)]">雲端即時共編與編輯鎖</h3>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                單一分享連結隨時切換唯讀或共編，搭配 Realtime 獨佔編輯鎖機制，與旅伴一起整理不怕互相蓋檔。
              </p>
            </div>
          </div>
        </section>

        {/* 簡單規則說明 */}
        <section className="wire-card flex flex-col gap-2 text-xs leading-6 text-[var(--ink-soft)]">
          <p className="text-sm font-black text-[var(--ink)]">透明簡單的旅程欄位規則</p>
          <p className="flex items-center gap-2">
            <IconCheck size={14} className="shrink-0 text-[var(--accent)]" />
            <span>每位旅人擁有 5 個旅程欄位，刪除舊行程即釋出空間重複使用。</span>
          </p>
          <p className="flex items-center gap-2">
            <IconCheck size={14} className="shrink-0 text-[var(--accent)]" />
            <span>旅伴分享給你的可編輯清單不佔用自己的欄位，隨時一起打包。</span>
          </p>
        </section>

        <footer className="flex items-center justify-center gap-3 pt-1 text-xs text-[var(--ink-muted)]">
          <Link href="/privacy" className="hover:text-[var(--ink)] hover:underline">
            隱私權政策
          </Link>
          <span aria-hidden="true">·</span>
          <Link href="/terms" className="hover:text-[var(--ink)] hover:underline">
            服務條款
          </Link>
        </footer>
      </main>
    </Phone>
  );
}
