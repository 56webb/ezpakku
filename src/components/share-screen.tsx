"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PublicSharePayload } from "@/app/api/share/[token]/route";
import { useCatalog } from "@/hooks/use-catalog";
import { isIsoDate, todayISO } from "@/lib/dates";
import { bagsFor, itemsFor, journeyItemName, ownedJourneyCount, quoteCreate } from "@/lib/domain";
import { resolveCountryLinkForItem } from "@/lib/item-country-links";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";
import { systemCategories } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { trackGuideClick } from "@/lib/track-click";
import { BrandLockup } from "@/components/brand-logo";
import { HomeDepartureCard } from "@/components/home-departure-card";
import { IconChevronLeft, IconCopy } from "@/components/icons";
import { BagGlyph, BottomSheet, ErrorText, Phone } from "@/components/ui";

export function ShareScreen({ token }: { token: string }) {
  const store = useStore();
  const liveCatalog = useCatalog();
  const router = useRouter();
  const [copyError, setCopyError] = useState("");
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDate, setCopyDate] = useState(todayISO());
  const [remote, setRemote] = useState<PublicSharePayload | null>(null);
  const [remoteError, setRemoteError] = useState("");
  const [remoteSettled, setRemoteSettled] = useState(false);

  const localShare = store.state.shares.find((entry) => entry.token === token);
  const localJourney = localShare
    ? store.state.journeys.find((entry) => entry.id === localShare.journeyId)
    : undefined;
  const joined = Boolean(
    localShare &&
      store.user &&
      (localShare.createdBy === store.user.id ||
        store.state.shareMembers.some(
          (member) => member.shareId === localShare.id && member.userId === store.user?.id,
        )),
  );

  // 已登入且是可編輯分享（本機或雲端遠端）：自動加入共編並導向清單頁
  useEffect(() => {
    if (!store.user) return;
    if (localShare?.permission === "editable") {
      if (!joined) {
        void store.acceptShareCloud(token);
        return;
      }
      router.replace(`/journey/${localShare.journeyId}`);
      return;
    }
    if (remote?.permission === "editable") {
      let cancelled = false;
      void store.acceptShareCloud(token).then((res) => {
        if (cancelled) return;
        if (res.ok) {
          router.replace(`/journey/${res.journeyId}`);
        } else {
          setRemoteError(res.reason || "無法加入這份共用清單。");
        }
      });
      return () => {
        cancelled = true;
      };
    }
  }, [joined, localShare, remote?.permission, router, store, token]);

  // 若本地 store 尚未有此分享（例如未登入訪客、或尚未同步的公開連結），向唯讀公開 API 載入
  useEffect(() => {
    if (localShare && localJourney) return;
    let cancelled = false;
    fetch(`/api/share/${encodeURIComponent(token)}`, { cache: "no-store" })
      .then(async (res) => {
        const json = (await res.json()) as PublicSharePayload | { ok: false; reason?: string };
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setRemote(null);
          setRemoteError(("reason" in json && json.reason) || "找不到這份分享，可能已被擁有者移除。");
        } else {
          setRemote(json);
          setRemoteError("");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setRemote(null);
          setRemoteError("暫時無法讀取這份分享，請稍後再試。");
        }
      })
      .finally(() => {
        if (!cancelled) setRemoteSettled(true);
      });
    return () => {
      cancelled = true;
    };
  }, [localJourney, localShare, token]);

  const localAffMap = useMemo(() => {
    const byId = new Map<string, { url: string; buttonText: string }>();
    const byName = new Map<string, { url: string; buttonText: string }>();
    const guideById = new Map<string, string>();
    const guideByName = new Map<string, string>();
    const affiliatesById = new Map(
      (liveCatalog?.affiliates ?? []).map((a) => [a.id, a]),
    );
    const catalogIdByName = new Map<string, string>();
    const isReal = (raw: string | null | undefined): raw is string => {
      const u = (raw ?? "").trim();
      return isSafeExternalUrl(u, false) && !/^https:\/\/([^/]*\.)?example\.com(\/|$)/i.test(u);
    };
    if (liveCatalog) {
      const affs = new Map(
        liveCatalog.affiliates
          .filter((a) => a.isActive && isReal(a.url))
          .map((a) => [a.id, { url: a.url.trim(), buttonText: (a.buttonText ?? "").trim() }]),
      );
      for (const item of liveCatalog.items) {
        if (!item.isActive) continue;
        catalogIdByName.set(item.name.trim(), item.id);
        const bound = item.affiliateId ? affs.get(item.affiliateId) : undefined;
        const url = bound?.url ?? item.affiliateUrl?.trim() ?? null;
        if (isReal(url)) {
          const info = { url: url.trim(), buttonText: bound?.buttonText ?? "" };
          byId.set(item.id, info);
          byName.set(item.name.trim(), info);
        }
        const safeGuide = toSafeHref(item.guideUrl, false);
        if (safeGuide) {
          guideById.set(item.id, safeGuide);
          guideByName.set(item.name.trim(), safeGuide);
        }
      }
    }
    return { byId, byName, guideById, guideByName, affiliatesById, catalogIdByName };
  }, [liveCatalog]);

  const loadingRemote = !(localShare && localJourney) && !remoteSettled;

  const backHref = store.user ? "/" : "/site";
  const loginHref = `/login?next=${encodeURIComponent(`/share/${token}`)}`;

  // 統一組裝唯讀展示資料（本地優先，其次公開 API）
  const readOnlyView =
    localShare?.permission === "read_only" && localJourney
      ? {
          journeyId: localJourney.id,
          name: localJourney.name,
          location: localJourney.location,
          days: localJourney.days,
          canDirectCopy: Boolean(store.user),
          checkedCount: itemsFor(store.state, localJourney.id).filter((item) => item.isChecked).length,
          totalCount: itemsFor(store.state, localJourney.id).length,
          bags: bagsFor(store.state, localJourney.id).map((bag) => ({
            id: bag.id,
            name: bag.name,
            type: bag.type,
            color: bag.color,
            items: itemsFor(store.state, localJourney.id)
              .filter((item) => item.bagId === bag.id)
              .map((item) => {
                const baseName = journeyItemName(store.state, item);
                const qty = item.quantity && item.quantity > 1 ? item.quantity : 1;
                const aff =
                  (item.itemId ? localAffMap.byId.get(item.itemId) : undefined) ??
                  localAffMap.byName.get(baseName);
                const defaultGuideUrl =
                  (item.itemId ? localAffMap.guideById.get(item.itemId) : undefined) ??
                  localAffMap.guideByName.get(baseName) ??
                  null;
                const resolved = resolveCountryLinkForItem({
                  itemId: item.itemId ?? localAffMap.catalogIdByName.get(baseName) ?? null,
                  itemName: baseName,
                  location: localJourney.location,
                  countryLinks: liveCatalog?.countryLinks ?? [],
                  affiliatesById: localAffMap.affiliatesById,
                  defaultAffiliateUrl: aff?.url ?? null,
                  defaultButtonText: aff?.buttonText || "推薦",
                  defaultGuideUrl,
                });
                return {
                  id: item.id,
                  name: qty > 1 ? `${baseName} ×${qty}` : baseName,
                  affiliateUrl: resolved.affiliateUrl,
                  affiliateButtonText: resolved.buttonText,
                  guideUrl: resolved.guideUrl,
                };
              }),
          })),
        }
      : remote?.permission === "read_only"
        ? {
            journeyId: remote.journey.id,
            name: remote.journey.name,
            location: remote.journey.location,
            days: remote.journey.days,
            canDirectCopy: Boolean(store.user),
            checkedCount: remote.progress?.checkedCount ?? 0,
            totalCount:
              remote.progress?.totalCount ??
              remote.bags.reduce((sum, bag) => sum + bag.items.length, 0),
            bags: remote.bags,
          }
        : null;

  const isEditableShare = localShare?.permission === "editable" || remote?.permission === "editable";
  const headerTitle =
    readOnlyView?.name ??
    localJourney?.name ??
    (remote?.permission === "editable" ? remote.journeyName : undefined) ??
    "分享清單";

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href={backHref} className="icon-btn" aria-label="返回">
              <IconChevronLeft size={19} />
            </Link>
            <BrandLockup size={30} subtitle="分享打包清單" />
          </div>
          {!store.user ? (
            <Link href={loginHref} className="text-xs font-extrabold text-[var(--accent)] hover:underline">
              登入
            </Link>
          ) : null}
        </header>
      }
    >
      <main className="mx-auto flex max-w-[780px] flex-col gap-3 p-4 pb-10">
        <div className="wire-card flex min-w-0 flex-col gap-1.5 overflow-hidden">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <h1 className="min-w-0 break-words text-lg font-black text-[var(--ink)]">{headerTitle}</h1>
            {readOnlyView ? (
              <span className="rounded-full bg-[var(--paper-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]">
                唯讀檢視
              </span>
            ) : null}
          </div>
          {readOnlyView ? (
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--ink-soft)]">
              <span>
                {readOnlyView.location ? `${readOnlyView.location} · ` : ""}
                {readOnlyView.days} 天 · 複製一份即可變成你的專屬清單並自由調整。
              </span>
              <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                分享者已準備 {readOnlyView.checkedCount}/{readOnlyView.totalCount} 項
              </span>
            </div>
          ) : null}
        </div>

        {loadingRemote && !readOnlyView && !isEditableShare ? (
          <p className="wire-card text-center text-sm font-semibold text-[var(--ink-soft)]">
            正在載入分享清單…
          </p>
        ) : null}

        {!loadingRemote && !readOnlyView && !isEditableShare ? (
          <ErrorText>{remoteError || "找不到這份分享，可能已被擁有者移除。"}</ErrorText>
        ) : null}

        <ErrorText>{copyError}</ErrorText>

        {readOnlyView ? (
          <>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {readOnlyView.bags.map((bag) => (
                <section key={bag.id} className="wire-card flex flex-col gap-2">
                  <h2 className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
                    <BagGlyph type={bag.type} color={bag.color} size={26} />
                    <span>{bag.name}</span>
                    <span className="tabular ml-auto text-xs font-bold text-[var(--ink-muted)]">
                      {bag.items.length} 項
                    </span>
                  </h2>
                  <ul className="divide-y divide-[var(--line-soft)] text-sm">
                    {bag.items.map((item) => {
                      const safeAffHref = toSafeHref(item.affiliateUrl, false);
                      const safeGuideHref = toSafeHref(item.guideUrl, false);
                      return (
                        <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 font-medium text-[var(--ink)]">
                          <span className="min-w-0 break-words">{item.name}</span>
                          {safeAffHref || safeGuideHref ? (
                            <span className="flex shrink-0 flex-wrap items-center gap-1.5">
                              {safeAffHref ? (
                                <a
                                  href={safeAffHref}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() =>
                                    trackGuideClick({
                                      slot: "area_a",
                                      label: `${item.name}｜${item.affiliateButtonText || "推薦"}`,
                                      targetUrl: safeAffHref,
                                      country: readOnlyView.location,
                                      topic: "share_item_affiliate",
                                    })
                                  }
                                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#cfe3d9] bg-[var(--accent-soft)]/70 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft)]"
                                >
                                  <span>{item.affiliateButtonText || "推薦"} ↗</span>
                                </a>
                              ) : null}
                              {safeGuideHref ? (
                                <a
                                  href={safeGuideHref}
                                  target="_blank"
                                  rel="noreferrer"
                                  onClick={() =>
                                    trackGuideClick({
                                      slot: "area_a",
                                      label: `${item.name}｜看介紹`,
                                      targetUrl: safeGuideHref,
                                      country: readOnlyView.location,
                                      topic: "share_item_guide",
                                    })
                                  }
                                  className="inline-flex shrink-0 items-center gap-0.5 rounded-full border border-[#cfe0ee] bg-[#f3f8fc] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1B5E99] transition hover:bg-[#e5f0fa]"
                                >
                                  <span>看介紹 ↗</span>
                                </a>
                              ) : null}
                            </span>
                          ) : null}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
            </div>

            <HomeDepartureCard journeyId={`share:${token}`} />

            {readOnlyView.canDirectCopy ? (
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
            ) : (
              <Link href={loginHref} data-testid="login-to-copy" className="wire-btn wire-btn-primary w-full">
                <IconCopy size={16} />
                <span>登入並複製成我的清單</span>
              </Link>
            )}
          </>
        ) : null}

        {isEditableShare ? (
          store.user ? (
            <p className="wire-card text-center text-sm font-semibold text-[var(--ink-soft)]">
              正在進入可編輯共用清單…
            </p>
          ) : (
            <div className="wire-card flex flex-col items-center gap-3 py-6 text-center">
              <p className="text-sm font-extrabold text-[var(--ink)]">
                旅伴邀請你共同編輯這份打包清單
              </p>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                使用 Google 或 LINE 登入後，即可即時一起勾選與整理行李（不佔用你的旅程欄位）。
              </p>
              <Link href={loginHref} className="wire-btn wire-btn-primary w-full max-w-xs">
                登入加入共編
              </Link>
            </div>
          )
        ) : null}
      </main>

      <BottomSheet open={copyOpen} title="複製這份分享清單" onClose={() => setCopyOpen(false)}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isIsoDate(copyDate)) {
              setCopyError("請選出發日");
              return;
            }
            if (localJourney) {
              const result = store.copy(localJourney.id, copyDate, token);
              if (!result.ok) {
                setCopyError(result.reason);
                return;
              }
              setCopyOpen(false);
              router.push(`/journey/${result.id}`);
              return;
            }
            if (remote?.permission === "read_only") {
              const bagIndexById = new Map<string, number>();
              remote.bags.forEach((bag, idx) => bagIndexById.set(bag.id, idx));
              const baseCategories = store.state.categories.length
                ? store.state.categories
                : systemCategories;
              const fallbackCategoryId =
                baseCategories[0]?.id ?? "10000000-0000-4000-8000-000000000006";

              const result = store.commit({
                name: remote.journey.name,
                location: remote.journey.location || "旅行",
                days: Math.max(1, remote.journey.days || 1),
                purpose: remote.journey.purpose || "",
                startDate: copyDate,
                mode: "detail",
                bags: remote.bags.map((bag) => ({
                  name: bag.name,
                  type: bag.type,
                  color: bag.color,
                  parentBagIndex: bag.parentBagId ? (bagIndexById.get(bag.parentBagId) ?? null) : null,
                })),
                categories: baseCategories.map((cat, idx) => ({
                  id: cat.id,
                  name: cat.name,
                  isSystem: cat.isSystem,
                  sortOrder: idx,
                  collapseChecked: false,
                })),
                items: remote.bags.flatMap((bag, bagIndex) =>
                  bag.items.map((item) => ({
                    itemId: item.itemId,
                    customName: item.itemId
                      ? item.customName
                      : item.customName || item.name.replace(/\s*×\d+$/, ""),
                    categoryId: item.categoryId || fallbackCategoryId,
                    bagIndex,
                    note: item.note || "",
                    tags: item.tags ?? [],
                    quantity: item.quantity > 1 ? item.quantity : undefined,
                  })),
                ),
              });
              if (!result.ok) {
                setCopyError(result.reason);
                return;
              }
              setCopyOpen(false);
              router.push(`/journey/${result.id}`);
            }
          }}
        >
          <p className="text-xs leading-5 text-[var(--ink-soft)]">
            會使用 1 個旅程空位，收拾勾選會重新開始；出發日將設為今天（可自行修改）。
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
            複製成我的清單
          </button>
        </form>
      </BottomSheet>
    </Phone>
  );
}
