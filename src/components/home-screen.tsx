"use client";

import Link from "next/link";
import { useState } from "react";
import { POINTS_PER_SLOT } from "@/lib/constants";
import { bagsFor, itemsFor, ownedJourneyCount } from "@/lib/domain";
import { formatRange, todayISO } from "@/lib/dates";
import { zhTW } from "@/i18n/zh-TW";
import { useStore } from "@/lib/store";
import { useSyncNotice } from "@/lib/sync/status";
import { BrandLockup } from "@/components/brand-logo";
import {
  IconCalendar,
  IconChevronRight,
  IconLock,
  IconPin,
  IconPlus,
  IconSignOut,
} from "@/components/icons";
import { BagGlyph, BottomNav, BottomSheet, ErrorText, Phone } from "@/components/ui";

function countdownBadge(startDate: string, endDate: string): { label: string; tone: "soon" | "active" | "past" } | null {
  const today = todayISO();
  if (!startDate) return null;
  if (today >= startDate && endDate && today <= endDate) {
    return { label: "旅途中", tone: "active" };
  }
  const diffMs = new Date(`${startDate}T00:00:00`).getTime() - new Date(`${today}T00:00:00`).getTime();
  const days = Math.round(diffMs / 86_400_000);
  if (days > 0 && days <= 90) {
    return { label: `倒數 ${days} 天`, tone: "soon" };
  }
  return null;
}

export function HomeScreen() {
  const store = useStore();
  const user = store.user;
  const sync = useSyncNotice();
  const [error, setError] = useState("");
  const [buying, setBuying] = useState(false);
  if (!user || !store.quote) return null;

  const owned = ownedJourneyCount(store.state, user.id);
  const emptySlots = Math.max(0, user.slotCapacity - owned);
  const slotsFull = owned >= user.slotCapacity;
  const canGrantDemoPoints = !user.demoPointsClaimed;

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <BrandLockup size={34} subtitle="我的打包清單" />
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs">
              <span data-testid="account-name" className="max-w-[96px] truncate font-extrabold text-[var(--ink)]">
                {user.name}
              </span>
              <span className="h-3 w-px bg-[var(--line)]" aria-hidden="true" />
              <span data-testid="points-balance" className="tabular font-extrabold text-[var(--accent)]">
                {user.points} {zhTW.points}
              </span>
            </div>
            <button
              type="button"
              data-testid="sign-out"
              className="icon-btn"
              title={zhTW.signOut}
              aria-label={zhTW.signOut}
              onClick={store.signOut}
            >
              <IconSignOut size={16} />
            </button>
          </div>
        </header>
      }
      footer={<BottomNav />}
    >
      <main className="workspace-grid">
        {/* 左側總覽欄（手機在上，桌機固定左側） */}
        <aside className="workspace-aside flex flex-col gap-3">
          <section className="wire-card flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="brand-mark">OVERVIEW</p>
                <h1 className="mt-0.5 text-xl font-black tracking-tight text-[var(--ink)]">{zhTW.myLists}</h1>
              </div>
              {sync.kind !== "idle" && sync.message ? (
                <span
                  role="status"
                  className="rounded-full bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent-strong)]"
                >
                  {sync.message}
                </span>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--ink-soft)]">旅程欄位</p>
                <p className="tabular mt-0.5 text-lg font-black text-[var(--ink)]">
                  {owned} <span className="text-xs font-bold text-[var(--ink-muted)]">/ {user.slotCapacity}</span>
                </p>
              </div>
              <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2.5">
                <p className="text-[11px] font-semibold text-[var(--ink-soft)]">累計旅行</p>
                <p data-testid="travel-days" className="tabular mt-0.5 text-lg font-black text-[var(--accent)]">
                  {store.travelDayCount} <span className="text-xs font-bold text-[var(--ink-soft)]">天</span>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-1">
              {!slotsFull ? (
                <Link href="/new" className="wire-btn wire-btn-primary w-full">
                  <IconPlus size={17} />
                  <span>建立新旅程清單</span>
                </Link>
              ) : (
                <button
                  type="button"
                  data-testid="slot-plus"
                  className="wire-btn wire-btn-primary w-full"
                  onClick={() => {
                    if (user.points < POINTS_PER_SLOT) {
                      setError(`點數不足。${POINTS_PER_SLOT} 點可永久增加一個旅程欄位。`);
                      return;
                    }
                    setError("");
                    setBuying(true);
                  }}
                >
                  <IconLock size={16} />
                  <span>用 {POINTS_PER_SLOT} 點永久加一格</span>
                </button>
              )}

              {canGrantDemoPoints ? (
                <button
                  type="button"
                  data-testid="grant-points"
                  className="wire-btn wire-btn-soft !min-h-[38px] !text-xs"
                  onClick={store.grantDemoPoints}
                >
                  領取體驗點數 +{POINTS_PER_SLOT} {zhTW.points}（限一次）
                </button>
              ) : null}
            </div>
          </section>

          <ErrorText>{error}</ErrorText>
        </aside>

        {/* 右側旅程卡片列表 */}
        <section className="flex flex-col gap-3" aria-label="旅程清單列表">
          {store.journeys.map(({ journey, shared }) => {
            const bags = bagsFor(store.state, journey.id);
            const rows = itemsFor(store.state, journey.id);
            const done = rows.filter((row) => row.isChecked).length;
            const pct = rows.length === 0 ? 0 : Math.round((done / rows.length) * 100);
            const badge = countdownBadge(journey.startDate, journey.endDate);

            return (
              <Link
                key={journey.id}
                href={`/journey/${journey.id}`}
                data-testid="journey-card"
                className="wire-card group block transition hover:border-[#bdd0c7] hover:shadow-md"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-base font-black text-[var(--ink)]">{journey.name}</span>
                      {shared ? (
                        <span className="shrink-0 rounded-full bg-[#eef4fa] px-2 py-0.5 text-[10.5px] font-bold text-[#234b6e]">
                          共用
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold text-[var(--ink-soft)]">
                      <span className="inline-flex items-center gap-1">
                        <IconPin size={13} />
                        {journey.location || "未設定地點"}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular">
                        <IconCalendar size={13} />
                        {formatRange(journey.startDate, journey.endDate)} · {journey.days} 天
                      </span>
                    </div>
                  </div>

                  {badge ? (
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        badge.tone === "active"
                          ? "bg-[var(--accent)] text-white"
                          : "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                      }`}
                    >
                      {badge.label}
                    </span>
                  ) : null}
                </div>

                {/* 現代幾何包包預覽列 */}
                {bags.length > 0 ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {bags.map((bag) => (
                      <span
                        key={bag.id}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-2.5 py-1 text-xs font-bold text-[var(--ink)]"
                      >
                        <BagGlyph type={bag.type} color={bag.color} size={20} />
                        <span className="max-w-[96px] truncate">{bag.name}</span>
                      </span>
                    ))}
                  </div>
                ) : null}

                {/* 打包進度條 */}
                <div className="mt-3.5 border-t border-[var(--line-soft)] pt-3">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[var(--ink-soft)]">打包進度</span>
                    <span className="tabular text-[var(--accent-strong)]">
                      {pct}% · {done}/{rows.length} 件
                    </span>
                  </div>
                  <div className="progress-track mt-1.5" aria-hidden="true">
                    <div className="progress-fill" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              </Link>
            );
          })}

          {/* 空欄位卡片 */}
          {Array.from({ length: emptySlots }, (_, index) => (
            <Link
              key={`free-${index}`}
              href="/new"
              data-testid="slot-free"
              className="flex flex-col items-center justify-center gap-2 rounded-[20px] border border-dashed border-[#c4d2cb] bg-white/75 px-4 py-6 text-center transition hover:border-[var(--accent)] hover:bg-white"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
                <IconPlus size={20} />
              </span>
              <div>
                <p className="text-sm font-extrabold text-[var(--ink)]">
                  建立第 {owned + index + 1} 趟旅程
                </p>
                <p className="mt-0.5 text-xs font-medium text-[var(--ink-soft)]">
                  尚有 {emptySlots} 個免費旅程欄位
                </p>
              </div>
            </Link>
          ))}

          {/* 有空位時低調呈現擴充說明條（不再像陷阱按鈕） */}
          {!slotsFull ? (
            <button
              type="button"
              data-testid="slot-plus"
              className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--line)] bg-[var(--paper-subtle)] px-4 py-3 text-left text-xs font-bold text-[var(--ink-soft)] transition hover:border-[#c8d3d8] hover:text-[var(--ink)]"
              onClick={() => {
                setError("目前還有空旅程欄位可直接使用；欄位用完時可隨時用 100 點永久加開一格。");
              }}
            >
              <span className="inline-flex items-center gap-2">
                <IconLock size={15} />
                <span>{POINTS_PER_SLOT} 點永久增加一個旅程欄位（欄位滿時啟用）</span>
              </span>
              <IconChevronRight size={15} />
            </button>
          ) : null}
        </section>
      </main>

      <BottomSheet open={buying} title="永久增加旅程欄位" onClose={() => setBuying(false)}>
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          使用 <strong className="text-[var(--ink)]">{POINTS_PER_SLOT} 點</strong> 永久增加 1 個旅程欄位？
          之後即使刪除清單，這個欄位也會永久保留不會收回。
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="wire-btn flex-1" onClick={() => setBuying(false)}>
            取消
          </button>
          <button
            type="button"
            data-testid="confirm-buy-slot"
            className="wire-btn wire-btn-primary flex-1"
            onClick={() => {
              const result = store.buySlot();
              setBuying(false);
              setError(result.ok ? "" : result.reason);
            }}
          >
            確定加一格
          </button>
        </div>
      </BottomSheet>
    </Phone>
  );
}
