"use client";

import Link from "next/link";
import { BrandLogo } from "@/components/brand-logo";
import { Phone } from "@/components/ui";

/** 全域友善錯誤頁：避免意外例外導致白屏，提醒使用者雲端資料安全無虞並可一鍵重試。 */
export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <Phone>
      <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 p-6 text-center">
        <BrandLogo size={54} />
        <div className="space-y-1.5">
          <h1 className="text-lg font-black text-[var(--ink)]">畫面暫時出了點狀況</h1>
          <p className="max-w-xs text-xs leading-6 text-[var(--ink-soft)]">
            別擔心，你的打包清單安全保存在雲端不會遺失。點下方按鈕重新整理就能繼續使用。
          </p>
        </div>
        <div className="flex w-full max-w-xs flex-col gap-2 pt-1">
          <button type="button" onClick={() => reset()} className="wire-btn wire-btn-primary w-full">
            重新整理頁面
          </button>
          <Link href="/" className="wire-btn w-full">
            回到我的清單
          </Link>
        </div>
      </main>
    </Phone>
  );
}
