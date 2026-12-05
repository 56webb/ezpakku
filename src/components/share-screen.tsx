"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isIsoDate, todayISO } from "@/lib/dates";
import { bagsFor, itemsFor, journeyItemName, ownedJourneyCount, quoteCreate } from "@/lib/domain";
import { useStore } from "@/lib/store";
import { BrandLockup } from "@/components/brand-logo";
import { IconChevronLeft, IconCopy } from "@/components/icons";
import { BagGlyph, BottomSheet, ErrorText, Phone } from "@/components/ui";

export function ShareScreen({ token }: { token: string }) {
  const store = useStore();
  const router = useRouter();
  const [copyError, setCopyError] = useState("");
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDate, setCopyDate] = useState(todayISO());
  const share = store.state.shares.find((entry) => entry.token === token);
  const journey = share
    ? store.state.journeys.find((entry) => entry.id === share.journeyId)
    : undefined;
  const joined = Boolean(
    share &&
      store.user &&
      (share.createdBy === store.user.id ||
        store.state.shareMembers.some(
          (member) => member.shareId === share.id && member.userId === store.user?.id,
        )),
  );

  useEffect(() => {
    if (!share || share.permission !== "editable") return;
    if (!joined) {
      store.acceptShare(token);
      return;
    }
    router.replace(`/journey/${share.journeyId}`);
  }, [joined, router, share, store, token]);

  if (!store.user) return null;

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href="/" className="icon-btn" aria-label="回主頁">
              <IconChevronLeft size={19} />
            </Link>
            <BrandLockup size={30} subtitle="分享打包清單" />
          </div>
        </header>
      }
    >
      <main className="mx-auto flex max-w-[780px] flex-col gap-3 p-4 pb-10">
        <div className="wire-card flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-lg font-black text-[var(--ink)]">{journey?.name ?? "分享清單"}</h1>
            {share?.permission === "read_only" ? (
              <span className="rounded-full bg-[var(--paper-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]">
                唯讀檢視
              </span>
            ) : null}
          </div>
          {journey ? (
            <p className="text-xs font-semibold text-[var(--ink-soft)]">
              {journey.location} · {journey.days} 天 · 複製一份即可變成你的專屬清單並自由調整。
            </p>
          ) : null}
        </div>

        {!share ? <ErrorText>找不到這份分享，可能已被擁有者移除。</ErrorText> : null}
        <ErrorText>{copyError}</ErrorText>

        {share?.permission === "read_only" && journey ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {bagsFor(store.state, journey.id).map((bag) => {
                const bagItems = itemsFor(store.state, journey.id).filter(
                  (item) => item.bagId === bag.id,
                );
                return (
                  <section key={bag.id} className="wire-card flex flex-col gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
                      <BagGlyph type={bag.type} color={bag.color} size={26} />
                      <span>{bag.name}</span>
                      <span className="tabular ml-auto text-xs font-bold text-[var(--ink-muted)]">
                        {bagItems.length} 件
                      </span>
                    </h2>
                    <ul className="divide-y divide-[var(--line-soft)] text-sm">
                      {bagItems.map((item) => (
                        <li key={item.id} className="py-1.5 font-medium text-[var(--ink)]">
                          {journeyItemName(store.state, item)}
                        </li>
                      ))}
                    </ul>
                  </section>
                );
              })}
            </div>

            <button
              type="button"
              data-testid="copy-shared"
              className="wire-btn wire-btn-primary w-full"
              onClick={() => {
                if (!store.user) return;
                const quote = quoteCreate(store.user, ownedJourneyCount(store.state, store.user.id));
                if (!quote.allowed) {
                  setCopyError(quote.reason ?? "沒有空的旅程欄位");
                  return;
                }
                setCopyOpen(true);
                setCopyError("");
              }}
            >
              <IconCopy size={16} />
              <span>複製成我的打包清單</span>
            </button>
          </>
        ) : null}

        {share?.permission === "editable" ? (
          <p className="wire-card text-center text-sm font-semibold text-[var(--ink-soft)]">
            正在進入可編輯共用清單…
          </p>
        ) : null}
      </main>

      <BottomSheet open={copyOpen} title="複製這份分享清單" onClose={() => setCopyOpen(false)}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!journey) return;
            if (!isIsoDate(copyDate)) {
              setCopyError("請選出發日");
              return;
            }
            const result = store.copy(journey.id, copyDate, token);
            if (!result.ok) {
              setCopyError(result.reason);
              return;
            }
            setCopyOpen(false);
            router.push(`/journey/${result.id}`);
          }}
        >
          <p className="text-xs leading-5 text-[var(--ink-soft)]">
            複製會佔用你自己的一個旅程欄位，收拾勾選會重新清空。
          </p>
          <label className="wire-field">
            你的出發日
            <input
              data-testid="copy-start"
              type="date"
              value={copyDate}
              onChange={(event) => setCopyDate(event.target.value)}
              required
            />
          </label>
          <button type="submit" className="wire-btn wire-btn-primary">
            佔用欄位並複製
          </button>
        </form>
      </BottomSheet>
    </Phone>
  );
}
