"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import {
  getAppIcon,
  getServerAppIconId,
  getStoredAppIconId,
  subscribeAppIcon,
} from "@/lib/app-icons";
import { startGoogleAuth, startLineAuth } from "@/lib/auth-client";
import { POINTS_PER_SLOT } from "@/lib/constants";
import { bagsFor, DEMO_USERS, itemsFor, ownedJourneyCount } from "@/lib/domain";
import { formatRange, todayISO } from "@/lib/dates";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { zhTW } from "@/i18n/zh-TW";
import { useStore } from "@/lib/store";
import { useSyncNotice } from "@/lib/sync/status";
import { AddToHomeBanner } from "@/components/add-to-home-banner";
import { BrandLockup } from "@/components/brand-logo";
import {
  IconCalendar,
  IconChevronDown,
  IconChevronRight,
  IconGoogle,
  IconLine,
  IconLock,
  IconPin,
  IconPlus,
  IconSettings,
  IconSignOut,
  IconSwitchUser,
  IconTrash,
} from "@/components/icons";
import { SoundSettingCard } from "@/components/sound-setting-card";
import type { Journey } from "@/lib/types";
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
  const [accountOpen, setAccountOpen] = useState(false);
  const [switchingProvider, setSwitchingProvider] = useState<"google" | "line" | null>(null);
  const [switchError, setSwitchError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const [pendingSignOutCount, setPendingSignOutCount] = useState<number | null>(null);
  const [editingJourney, setEditingJourney] = useState<Journey | null>(null);
  const [metaDraft, setMetaDraft] = useState({
    name: "",
    location: "",
    startDate: "",
    days: "3",
    purpose: "",
  });
  const [metaError, setMetaError] = useState("");
  const [deletingJourney, setDeletingJourney] = useState<Journey | null>(null);
  const currentIconId = useSyncExternalStore(subscribeAppIcon, getStoredAppIconId, getServerAppIconId);
  const currentIcon = getAppIcon(currentIconId);
  if (!user || !store.quote) return null;

  const cloudReady = isSupabaseConfigured();
  const isLineUser = user.email.endsWith("@line.ezpakku.local");
  const isDemoUser = user.id.startsWith("demo-");
  const accountBadge = isDemoUser ? "本機示範" : isLineUser ? "LINE 帳號" : "Google 帳號";
  const owned = ownedJourneyCount(store.state, user.id);
  const emptySlots = Math.max(0, user.slotCapacity - owned);
  const slotsFull = owned >= user.slotCapacity;

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <BrandLockup size={34} subtitle="我的打包清單" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-testid="account-menu-trigger"
              onClick={() => {
                setSwitchError("");
                setAccountOpen(true);
              }}
              className="flex items-center gap-2 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-xs transition hover:border-[var(--accent)] hover:bg-white"
              title="切換使用者或登出"
            >
              <span data-testid="account-name" className="max-w-[96px] truncate font-extrabold text-[var(--ink)]">
                {user.name}
              </span>
              <span className="h-3 w-px bg-[var(--line)]" aria-hidden="true" />
              <span data-testid="points-balance" className="tabular font-extrabold text-[var(--accent)]">
                {user.points} {zhTW.points}
              </span>
              <IconChevronDown size={13} className="text-[var(--ink-muted)]" />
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
            <div className="flex flex-col gap-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="shrink-0">
                  <p className="brand-mark">OVERVIEW</p>
                  <h1 className="mt-0.5 whitespace-nowrap text-xl font-black tracking-tight text-[var(--ink)]">
                    {zhTW.myLists}
                  </h1>
                </div>
              </div>
              {sync.kind !== "idle" && sync.message ? (
                <p
                  role="status"
                  className={`self-start rounded-full px-2.5 py-1 text-[11px] font-bold leading-snug ${
                    sync.kind === "error" || sync.kind === "pending"
                      ? "bg-[var(--gold-soft)] text-[var(--accent-gold)]"
                      : "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                  }`}
                >
                  {sync.message}
                </p>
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

            {slotsFull ? (
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  data-testid="slot-plus"
                  className="wire-btn wire-btn-primary w-full whitespace-normal !text-white"
                  onClick={() => {
                    if (user.points < POINTS_PER_SLOT) {
                      setError(`點數不足。${POINTS_PER_SLOT} 點可永久增加一個旅程欄位。`);
                      return;
                    }
                    setError("");
                    setBuying(true);
                  }}
                >
                  <IconLock size={16} className="shrink-0" />
                  <span className="text-white">用 {POINTS_PER_SLOT} 點永久加一格</span>
                </button>
              </div>
            ) : null}
          </section>

          <ErrorText>{error}</ErrorText>

          <AddToHomeBanner dismissible />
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
              <article
                key={journey.id}
                className="wire-card group min-w-0 overflow-hidden transition hover:border-[#bdd0c7] hover:shadow-md"
              >
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <Link
                    href={`/journey/${journey.id}`}
                    data-testid="journey-card"
                    className="min-w-0 flex-1 overflow-hidden"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 truncate text-base font-black text-[var(--ink)]">
                        {journey.name}
                      </span>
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
                  </Link>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {badge ? (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                          badge.tone === "active"
                            ? "bg-[var(--accent)] text-white"
                            : "bg-[var(--accent-soft)] text-[var(--accent-strong)]"
                        }`}
                      >
                        {badge.label}
                      </span>
                    ) : null}
                    <button
                      type="button"
                      data-testid={`journey-settings-${journey.id}`}
                      aria-label={`設定或刪除「${journey.name}」`}
                      title="旅程設定與刪除"
                      onClick={() => {
                        setMetaError("");
                        setEditingJourney(journey);
                        setMetaDraft({
                          name: journey.name,
                          location: journey.location,
                          startDate: journey.startDate,
                          days: String(journey.days),
                          purpose: journey.purpose,
                        });
                      }}
                      className="flex h-8 w-8 items-center justify-center rounded-full border border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:bg-white hover:text-[var(--ink)]"
                    >
                      <IconSettings size={15} />
                    </button>
                  </div>
                </div>

                <Link href={`/journey/${journey.id}`} className="block">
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
              </article>
            );
          })}

          {/* 貼旅行團行程一鍵產清單入口 */}
          <Link
            href="/import"
            data-testid="home-import-itinerary"
            className="flex items-center justify-between gap-3 rounded-[20px] border border-[#cfe3d9] bg-[var(--accent-soft)]/55 px-4 py-3.5 transition hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/80"
          >
            <div className="min-w-0">
              <p className="text-sm font-black text-[var(--accent-strong)]">
                貼上旅行社網址或行程文字，自動產出行程與打包清單
              </p>
              <p className="mt-0.5 text-xs font-medium text-[var(--ink-soft)]">
                支援台灣常見旅行社官網網址或任何行程文字，自動整理每日行程重點與打包清單（導遊可接著發團員連結）
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-[var(--accent)] px-3 py-1.5 text-xs font-extrabold text-white">
              貼行程
            </span>
          </Link>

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
        </section>
      </main>

      <BottomSheet
        open={accountOpen}
        title="帳號與切換使用者"
        onClose={() => {
          if (switchingProvider) return;
          setAccountOpen(false);
        }}
      >
        <div className="flex flex-col gap-3">
          <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3.5 py-3">
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-black text-[var(--ink)]">{user.name}</p>
              <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10.5px] font-extrabold text-[var(--accent-strong)]">
                {accountBadge}
              </span>
            </div>
            {!isLineUser && user.email ? (
              <p className="mt-0.5 truncate text-xs text-[var(--ink-soft)]">{user.email}</p>
            ) : null}
          </div>

          <Link
            href={`/icons/${currentIcon.id}`}
            data-testid="open-icon-wardrobe"
            onClick={() => setAccountOpen(false)}
            className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] bg-white px-3.5 py-2.5 text-left transition hover:border-[var(--accent)]"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={currentIcon.cutout}
                  alt={currentIcon.name}
                  width={40}
                  height={40}
                  className="h-full w-full object-contain drop-shadow-[0_1px_2px_rgba(22,43,61,0.14)]"
                />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black text-[var(--ink)]">更換主畫面圖示</p>
                <p className="truncate text-[11px] font-medium text-[var(--ink-soft)]">
                  目前：{currentIcon.name} · 共 9 款造型
                </p>
              </div>
            </div>
            <IconChevronRight size={16} className="shrink-0 text-[var(--ink-muted)]" />
          </Link>

          <SoundSettingCard />

          {cloudReady ? (
            <div className="flex flex-col gap-2">
              <p className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ink-soft)]">
                <IconSwitchUser size={14} />
                <span>切換其他帳號登入</span>
              </p>
              <button
                type="button"
                data-testid="switch-google"
                disabled={switchingProvider !== null}
                className="wire-btn wire-btn-primary w-full"
                onClick={async () => {
                  setSwitchError("");
                  setSwitchingProvider("google");
                  const err = await startGoogleAuth({ next: "/", switchAccount: true });
                  if (err) {
                    setSwitchingProvider(null);
                    setSwitchError(err);
                  }
                }}
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white">
                  <IconGoogle size={13} />
                </span>
                <span>{switchingProvider === "google" ? "前往 Google 選擇帳號…" : "切換 Google 帳號"}</span>
              </button>
              <button
                type="button"
                data-testid="switch-line"
                disabled={switchingProvider !== null}
                className="wire-btn w-full !border-[#06C755] !bg-[#06C755] !text-white hover:!bg-[#05b34c]"
                onClick={async () => {
                  setSwitchError("");
                  setSwitchingProvider("line");
                  await startLineAuth({ next: "/", switchAccount: true });
                }}
              >
                <IconLine size={17} />
                <span>{switchingProvider === "line" ? "前往 LINE 驗證…" : "切換 LINE 帳號"}</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <p className="text-xs font-extrabold text-[var(--ink-soft)]">切換本機測試身份</p>
              <div className="grid grid-cols-2 gap-2">
                {DEMO_USERS.map((demo) => (
                  <button
                    key={demo.id}
                    type="button"
                    disabled={demo.id === user.id}
                    className="wire-btn !min-h-[40px] !text-xs"
                    onClick={() => {
                      store.signInDemo(demo.id);
                      setAccountOpen(false);
                    }}
                  >
                    {demo.id === user.id ? `${demo.name}（目前）` : `切換至${demo.name}`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <ErrorText>{switchError}</ErrorText>

          {pendingSignOutCount !== null ? (
            <div className="rounded-xl border border-[#f5c2b8] bg-[#fff5f2] p-3 text-xs">
              <p className="font-bold text-[#a63420]">
                目前還有 {pendingSignOutCount} 筆變更尚未同步到雲端（可能處於離線狀態）。
              </p>
              <p className="mt-1 text-[11px] text-[var(--ink-soft)]">
                建議連上網路後再登出，避免遺失這台裝置上尚未上傳的異動。
              </p>
              <div className="mt-2.5 flex gap-2">
                <button
                  type="button"
                  className="wire-btn flex-1 !min-h-[36px] !text-xs"
                  onClick={() => setPendingSignOutCount(null)}
                >
                  稍後再登出
                </button>
                <button
                  type="button"
                  className="wire-btn wire-btn-danger flex-1 !min-h-[36px] !text-xs"
                  disabled={signingOut}
                  onClick={async () => {
                    setSigningOut(true);
                    setPendingSignOutCount(null);
                    setAccountOpen(false);
                    try {
                      await store.signOut({ force: true });
                    } finally {
                      setSigningOut(false);
                    }
                  }}
                >
                  仍要登出
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              data-testid="sign-out"
              disabled={switchingProvider !== null || signingOut}
              className="wire-btn w-full text-[var(--ink-soft)]"
              onClick={async () => {
                setSigningOut(true);
                try {
                  const res = await store.signOut();
                  if (!res.ok) {
                    setPendingSignOutCount(res.pendingCount);
                    return;
                  }
                  setAccountOpen(false);
                } finally {
                  setSigningOut(false);
                }
              }}
            >
              <IconSignOut size={15} />
              <span>{signingOut ? "正在同步並登出…" : zhTW.signOut}</span>
            </button>
          )}
        </div>
      </BottomSheet>

      <BottomSheet
        open={editingJourney !== null}
        title="旅程設定與管理"
        onClose={() => {
          setEditingJourney(null);
          setMetaError("");
        }}
      >
        {editingJourney ? (
          <div className="flex flex-col gap-3">
            <form
              className="flex flex-col gap-2.5"
              onSubmit={(event) => {
                event.preventDefault();
                const result = store.updateMeta(editingJourney.id, {
                  name: metaDraft.name,
                  location: metaDraft.location,
                  startDate: metaDraft.startDate,
                  days: Number(metaDraft.days),
                  purpose: metaDraft.purpose,
                });
                if (!result.ok) {
                  setMetaError(result.reason);
                  return;
                }
                setMetaError("");
                setEditingJourney(null);
              }}
            >
              <label className="wire-field">
                清單名稱
                <input
                  value={metaDraft.name}
                  onChange={(event) => setMetaDraft({ ...metaDraft, name: event.target.value })}
                />
              </label>
              <label className="wire-field">
                目的地
                <input
                  value={metaDraft.location}
                  onChange={(event) => setMetaDraft({ ...metaDraft, location: event.target.value })}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="wire-field">
                  出發日
                  <input
                    type="date"
                    value={metaDraft.startDate}
                    onChange={(event) => setMetaDraft({ ...metaDraft, startDate: event.target.value })}
                  />
                </label>
                <label className="wire-field">
                  天數
                  <input
                    inputMode="numeric"
                    value={metaDraft.days}
                    onChange={(event) => setMetaDraft({ ...metaDraft, days: event.target.value })}
                  />
                </label>
              </div>
              <label className="wire-field">
                目的
                <input
                  value={metaDraft.purpose}
                  onChange={(event) => setMetaDraft({ ...metaDraft, purpose: event.target.value })}
                />
              </label>
              <ErrorText>{metaError}</ErrorText>
              <button type="submit" className="wire-btn wire-btn-primary mt-1">
                儲存旅程資料
              </button>
            </form>

            {editingJourney.ownerId === user.id ? (
              <div className="border-t border-[var(--line-soft)] pt-3">
                <button
                  type="button"
                  data-testid="home-delete-journey"
                  className="wire-btn wire-btn-danger w-full"
                  onClick={() => {
                    const target = editingJourney;
                    setEditingJourney(null);
                    setDeletingJourney(target);
                  }}
                >
                  <IconTrash size={15} />
                  <span>刪除這份清單</span>
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>

      <BottomSheet
        open={deletingJourney !== null}
        title="確定刪除這份清單？"
        onClose={() => setDeletingJourney(null)}
      >
        {deletingJourney ? (
          <>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              即將刪除「<strong className="text-[var(--ink)]">{deletingJourney.name}</strong>」。刪除後會釋出這個旅程欄位（用點數加的欄位不會消失，累計天數也不再計入這份）。
            </p>
            <div className="mt-4 flex gap-2">
              <button type="button" className="wire-btn flex-1" onClick={() => setDeletingJourney(null)}>
                取消
              </button>
              <button
                type="button"
                data-testid="confirm-home-delete-journey"
                className="wire-btn wire-btn-danger flex-1"
                onClick={() => {
                  const result = store.remove(deletingJourney.id);
                  setDeletingJourney(null);
                  setError(result.ok ? "" : result.reason);
                }}
              >
                確定刪除
              </button>
            </div>
          </>
        ) : null}
      </BottomSheet>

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
