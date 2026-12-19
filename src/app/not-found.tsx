import Link from "next/link";
import { BrandLockup } from "@/components/brand-logo";
import { Phone } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <Phone
      header={
        <header className="pack-header">
          <BrandLockup size={30} subtitle="旅行打包清單" />
        </header>
      }
    >
      <main className="p-6">
        <div className="wire-card flex flex-col items-center gap-3 py-8 text-center">
          <span className="rounded-full bg-[var(--paper-subtle)] px-3 py-1 text-xs font-extrabold text-[var(--ink-soft)]">
            404 · 找不到頁面
          </span>
          <h1 className="text-lg font-black text-[var(--ink)]">這個頁面不存在或已經移動</h1>
          <p className="max-w-xs text-xs leading-5 text-[var(--ink-soft)]">
            可能網址輸入錯誤，或該份旅程與分享連結已被建立者移除。
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-2">
            <Link href="/" className="wire-btn wire-btn-primary !px-5 !text-xs">
              回到我的清單
            </Link>
            <Link href="/site" className="wire-btn !px-4 !text-xs">
              認識 EZpakku
            </Link>
          </div>
        </div>
      </main>
    </Phone>
  );
}
