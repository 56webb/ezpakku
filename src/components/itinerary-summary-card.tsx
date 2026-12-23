"use client";

import { useState } from "react";
import { toSafeHref } from "@/lib/safe-url";
import type { JourneyItinerary } from "@/lib/types";
import { IconCalendar, IconChevronDown } from "@/components/icons";

/** 預設收合的「每日行程重點」卡片（用於旅程頁與團員分享頁，僅顯示結構化行前摘要）。 */
export function ItinerarySummaryCard({
  itinerary,
  defaultOpen = false,
}: {
  itinerary: JourneyItinerary | null | undefined;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);

  if (!itinerary || !Array.isArray(itinerary.days) || itinerary.days.length === 0) {
    return null;
  }

  const safeSourceUrl = toSafeHref(itinerary.sourceUrl, false);

  return (
    <section className="wire-card overflow-hidden p-0">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-[var(--paper)]/70"
      >
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)]">
            <IconCalendar size={15} />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-black text-[var(--ink)]">
              每日行程重點（共 {itinerary.days.length} 天）
            </p>
            <p className="truncate text-[11px] font-medium text-[var(--ink-muted)]">
              {itinerary.sourceAgency ? `來源：${itinerary.sourceAgency} · ` : ""}
              點此{open ? "收合" : "展開"}查看每日路線與打包關聯
            </p>
          </div>
        </div>
        <span
          className={`shrink-0 text-[var(--ink-soft)] transition-transform ${
            open ? "rotate-180" : ""
          }`}
        >
          <IconChevronDown size={16} />
        </span>
      </button>

      {open ? (
        <div className="border-t border-[var(--line-soft)] px-4 py-3">
          <ol className="flex flex-col gap-2.5">
            {itinerary.days.map((day) => (
              <li
                key={day.dayNo}
                className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]/60 p-3"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-full bg-[var(--accent)] px-2 py-0.5 text-[11px] font-extrabold text-white">
                    DAY {day.dayNo}
                  </span>
                  <span className="min-w-0 break-words text-xs font-extrabold text-[var(--ink)]">
                    {day.route || `第 ${day.dayNo} 天行程`}
                  </span>
                </div>
                {day.signals && day.signals.length > 0 ? (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {day.signals.map((sigLabel, idx) => (
                      <span
                        key={`${day.dayNo}-${sigLabel}-${idx}`}
                        className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-bold text-[var(--accent-strong)]"
                      >
                        {sigLabel}
                      </span>
                    ))}
                  </div>
                ) : null}
                {day.meals ? (
                  <p className="mt-1.5 text-[11.5px] leading-4 text-[var(--ink-soft)]">
                    餐食：{day.meals}
                  </p>
                ) : null}
                {day.hotel ? (
                  <p className="mt-0.5 text-[11.5px] leading-4 text-[var(--ink-soft)]">
                    住宿：{day.hotel}
                  </p>
                ) : null}
              </li>
            ))}
          </ol>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--ink-muted)]">
            <span>依行前資料整理，出發前請以旅行社最終說明會版本為準。</span>
            {safeSourceUrl ? (
              <a
                href={safeSourceUrl}
                target="_blank"
                rel="noreferrer"
                className="font-extrabold text-[var(--accent-strong)] underline underline-offset-2"
              >
                查看原行程網頁 ↗
              </a>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
