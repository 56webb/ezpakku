"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

export type SpotlightStep = {
  id: string;
  title: string;
  description: string;
  target: React.RefObject<HTMLElement | null>;
};

type Rect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

/**
 * 聚光燈互動式分步教學（Spotlight Tour）：
 * 每次只打亮 1 個真實操作區塊，並在適當位置浮出氣泡提示卡。
 */
export function SpotlightTour({
  open,
  steps,
  stepIndex,
  dontShowAgain,
  onDontShowAgainChange,
  onStepChange,
  onSkip,
  onFinish,
}: {
  open: boolean;
  steps: SpotlightStep[];
  stepIndex: number;
  dontShowAgain: boolean;
  onDontShowAgainChange: (checked: boolean) => void;
  onStepChange: (nextIndex: number) => void;
  onSkip: () => void;
  onFinish: () => void;
}) {
  const [rect, setRect] = useState<Rect | null>(null);
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 390, h: 844 });
  const current = steps[stepIndex] ?? steps[0];

  useEffect(() => {
    if (!open || !current) return;
    const el = current.target.current;
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }

    const measure = () => {
      const targetEl = current.target.current;
      setViewport({ w: window.innerWidth, h: window.innerHeight });
      if (!targetEl) {
        setRect(null);
        return;
      }
      const box = targetEl.getBoundingClientRect();
      const pad = 6;
      setRect({
        top: Math.max(8, box.top - pad),
        left: Math.max(8, box.left - pad),
        width: Math.min(window.innerWidth - 16, box.width + pad * 2),
        height: box.height + pad * 2,
      });
    };

    const timer1 = window.setTimeout(measure, 60);
    const timer2 = window.setTimeout(measure, 320);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onSkip();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, stepIndex, current, onSkip]);

  if (!open || !current || typeof document === "undefined") return null;

  const isFirst = stepIndex <= 0;
  const isLast = stepIndex >= steps.length - 1;

  // 依目標位置自動決定氣泡卡放下方或上方，避免溢出手機螢幕
  const spaceBelow = rect ? viewport.h - (rect.top + rect.height) : 0;
  const placeBelow = !rect || spaceBelow >= 210 || rect.top < 200;
  const tooltipTop = rect
    ? placeBelow
      ? Math.min(viewport.h - 210, rect.top + rect.height + 14)
      : Math.max(16, rect.top - 196)
    : Math.max(24, viewport.h / 2 - 100);

  return createPortal(
    <div
      className="fixed inset-0 z-50"
      role="dialog"
      aria-modal="true"
      aria-label="操作互動教學"
      data-testid="spotlight-tour"
    >
      {/* 半透明聚光燈遮罩（有目標時以超高 box-shadow 鏤空打亮該區塊） */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-[18px] ring-2 ring-white/95 transition-all duration-300"
          style={{
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
            boxShadow: "0 0 0 9999px rgba(15, 29, 25, 0.58)",
          }}
        />
      ) : (
        <div
          aria-hidden="true"
          className="fixed inset-0 bg-[#0f1d19]/60"
        />
      )}

      {/* 互動引導氣泡卡 */}
      <div
        className="fixed left-1/2 z-10 w-[min(358px,calc(100vw-24px))] -translate-x-1/2 rounded-2xl border border-[#cfe3d9] bg-white p-4 shadow-2xl transition-all duration-300"
        style={{ top: tooltipTop }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <span
                key={s.id}
                className={`h-1.5 rounded-full transition-all ${
                  idx === stepIndex ? "w-5 bg-[var(--accent)]" : "w-1.5 bg-[var(--line)]"
                }`}
              />
            ))}
            <span className="tabular ml-1 text-[11px] font-extrabold text-[var(--accent-strong)]">
              {stepIndex + 1} / {steps.length}
            </span>
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="rounded-lg px-2 py-1 text-xs font-bold text-[var(--ink-muted)] hover:bg-[var(--paper-subtle)] hover:text-[var(--ink)]"
          >
            略過
          </button>
        </div>

        <h3 className="mt-2 text-sm font-black text-[var(--ink)]">{current.title}</h3>
        <p className="mt-1 text-xs leading-5 text-[var(--ink-soft)]">{current.description}</p>

        {isLast ? (
          <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-[var(--line-soft)] pt-2.5 text-xs font-bold text-[var(--ink-soft)]">
            <input
              type="checkbox"
              data-testid="guide-dont-show-again"
              checked={dontShowAgain}
              onChange={(event) => onDontShowAgainChange(event.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            <span>我了解了，之後不再顯示</span>
          </label>
        ) : null}

        <div className="mt-3 flex items-center justify-end gap-2">
          {!isFirst ? (
            <button
              type="button"
              onClick={() => onStepChange(stepIndex - 1)}
              className="wire-btn !min-h-[36px] !px-3.5 !text-xs"
            >
              上一步
            </button>
          ) : null}
          {!isLast ? (
            <button
              type="button"
              onClick={() => onStepChange(stepIndex + 1)}
              className="wire-btn wire-btn-primary !min-h-[36px] !px-4 !text-xs"
            >
              下一步
            </button>
          ) : (
            <button
              type="button"
              data-testid="guide-dismiss-btn"
              onClick={onFinish}
              className="wire-btn wire-btn-primary !min-h-[36px] !px-4 !text-xs"
            >
              開始裝箱
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
