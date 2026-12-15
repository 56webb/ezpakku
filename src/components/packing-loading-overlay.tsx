"use client";

type Props = {
  open: boolean;
  title?: string;
  subtitle?: string;
};

/**
 * 全螢幕毛玻璃讀取遮罩：
 * 按下「完成並開始打包」時立刻浮現並模糊背景，
 * 以客製行李箱收納小物微動畫與光澤進度條掩蓋跳轉瞬間的卡頓感。
 */
export function PackingLoadingOverlay({
  open,
  title = "正在整理你的打包清單",
  subtitle = "把包包與物品排整齊，馬上就好…",
}: Props) {
  if (!open) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-testid="packing-loading-overlay"
      className="pack-loading-backdrop fixed inset-0 z-[100] flex items-center justify-center px-6"
    >
      <div className="pack-loading-card relative flex w-full max-w-[300px] flex-col items-center overflow-hidden rounded-[28px] border border-white/80 bg-white/88 px-6 pb-6 pt-7 text-center shadow-[0_24px_64px_rgba(22,43,61,0.18)]">
        {/* 柔和頂部高光 */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-[var(--accent-soft)]/55 to-transparent"
        />

        {/* 精緻行李箱收納小物動畫舞台 */}
        <div className="relative mb-4 flex h-24 w-24 items-center justify-center" aria-hidden="true">
          {/* 旋轉柔和光環 */}
          <div className="pack-loading-ring absolute inset-0 rounded-full" />
          {/* 中心底圓 */}
          <div className="relative flex h-[78px] w-[78px] items-center justify-center rounded-full bg-white shadow-[0_6px_20px_rgba(28,107,78,0.12)]">
            {/* 三顆依序飛入行李箱的小物圓點 */}
            <span className="pack-drop-item pack-drop-1" />
            <span className="pack-drop-item pack-drop-2" />
            <span className="pack-drop-item pack-drop-3" />

            {/* 客製品牌綠行李箱 SVG（帶微彈跳接住節奏） */}
            <svg
              viewBox="0 0 64 64"
              className="pack-suitcase-svg relative z-10 h-12 w-12"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* 拉桿 */}
              <path
                d="M24 20V14C24 11.7909 25.7909 10 28 10H36C38.2091 10 40 11.7909 40 14V20"
                stroke="#1c6b4e"
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              {/* 提把橫桿 */}
              <path d="M27 10H37" stroke="#14523b" strokeWidth="3.2" strokeLinecap="round" />
              {/* 箱體主體 */}
              <rect x="14" y="20" width="36" height="32" rx="8" fill="#1c6b4e" />
              {/* 箱體微光漸層高光 */}
              <rect x="16.5" y="22.5" width="31" height="27" rx="6" fill="url(#ezSuitcaseGrad)" />
              {/* 三道立體直紋 */}
              <path d="M24 26V46" stroke="rgba(255,255,255,0.45)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M32 25V47" stroke="rgba(255,255,255,0.55)" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M40 26V46" stroke="rgba(255,255,255,0.45)" strokeWidth="2.4" strokeLinecap="round" />
              {/* 輪子 */}
              <rect x="20" y="51.5" width="5" height="4" rx="2" fill="#162621" />
              <rect x="39" y="51.5" width="5" height="4" rx="2" fill="#162621" />
              <defs>
                <linearGradient id="ezSuitcaseGrad" x1="16" y1="22" x2="48" y2="50" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#268763" />
                  <stop offset="1" stopColor="#165a41" />
                </linearGradient>
              </defs>
            </svg>

            {/* 右下角打勾小徽章 */}
            <span className="pack-check-badge absolute bottom-1 right-1 z-20 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-[#1c6b4e] text-white shadow-sm">
              <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none">
                <path
                  d="M3.5 8.2L6.6 11.2L12.5 5"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </div>
        </div>

        <p className="relative text-[16px] font-black tracking-tight text-[var(--ink)]">{title}</p>
        <p className="relative mt-1 text-xs font-semibold text-[var(--ink-soft)]">{subtitle}</p>

        {/* 光澤流光進度條 */}
        <div
          aria-hidden="true"
          className="relative mt-5 h-1.5 w-full overflow-hidden rounded-full bg-[var(--accent-soft)]"
        >
          <div className="pack-shimmer-bar h-full w-1/2 rounded-full bg-gradient-to-r from-[#2b936d] via-[#1c6b4e] to-[#42b489]" />
        </div>
      </div>
    </div>
  );
}
