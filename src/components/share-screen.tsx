"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { PublicSharePayload } from "@/app/api/share/[token]/route";
import { useCatalog } from "@/hooks/use-catalog";
import { isIsoDate, todayISO } from "@/lib/dates";
import { bagsFor, itemsFor, journeyItemName, ownedJourneyCount, quoteCreate } from "@/lib/domain";
import {
  createEmptyGuestPack,
  diffGuestTemplate,
  loadGuestPack,
  saveGuestPack,
  syncGuestTemplate,
  type GuestPackState,
} from "@/lib/guest-pack";
import { resolveCountryLinkForItem } from "@/lib/item-country-links";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";
import { systemCategories } from "@/lib/seed";
import { useStore } from "@/lib/store";
import { trackGuideClick } from "@/lib/track-click";
import type { BagType, JourneyItinerary } from "@/lib/types";
import { BrandLockup } from "@/components/brand-logo";
import { HomeDepartureCard } from "@/components/home-departure-card";
import { ItinerarySummaryCard } from "@/components/itinerary-summary-card";
import { IconCheck, IconChevronLeft, IconCopy, IconPlus, IconTrash } from "@/components/icons";
import { BagGlyph, BottomSheet, ErrorText, Phone } from "@/components/ui";

type ShareDisplayItem = {
  id: string;
  baseName: string;
  itemId: string | null;
  customName: string | null;
  categoryId: string | null;
  note: string;
  tags: string[];
  quantity: number;
  affiliateUrl: string | null;
  affiliateButtonText: string;
  guideUrl: string | null;
};

type ShareDisplayBag = {
  id: string;
  name: string;
  type: BagType;
  color: string;
  parentBagId: string | null;
  items: ShareDisplayItem[];
};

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
  const [guestPack, setGuestPack] = useState<GuestPackState | null>(null);
  const [customDraftByBag, setCustomDraftByBag] = useState<Record<string, string>>({});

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
    const affiliatesById = new Map((liveCatalog?.affiliates ?? []).map((a) => [a.id, a]));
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
  const readOnlyView: {
    journeyId: string;
    name: string;
    location: string;
    purpose: string;
    days: number;
    startDate: string;
    itinerary?: JourneyItinerary | null;
    canDirectCopy: boolean;
    checkedCount: number;
    totalCount: number;
    bags: ShareDisplayBag[];
  } | null = useMemo(() => {
    if (localShare?.permission === "read_only" && localJourney) {
      const allItems = itemsFor(store.state, localJourney.id);
      return {
        journeyId: localJourney.id,
        name: localJourney.name,
        location: localJourney.location,
        purpose: localJourney.purpose,
        days: localJourney.days,
        startDate: localJourney.startDate,
        itinerary: localJourney.itinerary ?? null,
        canDirectCopy: Boolean(store.user),
        checkedCount: allItems.filter((item) => item.isChecked).length,
        totalCount: allItems.length,
        bags: bagsFor(store.state, localJourney.id).map((bag) => ({
          id: bag.id,
          name: bag.name,
          type: bag.type,
          color: bag.color,
          parentBagId: bag.parentBagId ?? null,
          items: allItems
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
                baseName,
                itemId: item.itemId,
                customName: item.customName,
                categoryId: item.categoryId,
                note: item.note || "",
                tags: item.tags ?? [],
                quantity: qty,
                affiliateUrl: resolved.affiliateUrl,
                affiliateButtonText: resolved.buttonText,
                guideUrl: resolved.guideUrl,
              };
            }),
        })),
      };
    }
    if (remote?.permission === "read_only") {
      return {
        journeyId: remote.journey.id,
        name: remote.journey.name,
        location: remote.journey.location,
        purpose: remote.journey.purpose,
        days: remote.journey.days,
        startDate: remote.journey.startDate,
        itinerary: remote.journey.itinerary ?? null,
        canDirectCopy: Boolean(store.user),
        checkedCount: remote.progress?.checkedCount ?? 0,
        totalCount:
          remote.progress?.totalCount ??
          remote.bags.reduce((sum, bag) => sum + bag.items.length, 0),
        bags: remote.bags.map((bag) => ({
          id: bag.id,
          name: bag.name,
          type: bag.type,
          color: bag.color,
          parentBagId: bag.parentBagId ?? null,
          items: bag.items.map((item) => ({
            id: item.id,
            baseName: item.name.replace(/\s*×\d+$/, ""),
            itemId: item.itemId,
            customName: item.customName,
            categoryId: item.categoryId,
            note: item.note || "",
            tags: item.tags ?? [],
            quantity: item.quantity > 1 ? item.quantity : 1,
            affiliateUrl: item.affiliateUrl ?? null,
            affiliateButtonText: item.affiliateButtonText ?? "推薦",
            guideUrl: item.guideUrl ?? null,
          })),
        })),
      };
    }
    return null;
  }, [
    liveCatalog?.countryLinks,
    localAffMap,
    localJourney,
    localShare?.permission,
    remote,
    store.state,
    store.user,
  ]);

  // 讀取本機免登入打包狀態
  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) {
        setGuestPack(loadGuestPack(token) ?? createEmptyGuestPack());
      }
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const currentTemplateIds = useMemo(
    () => (readOnlyView ? readOnlyView.bags.flatMap((bag) => bag.items.map((item) => item.id)) : []),
    [readOnlyView],
  );

  const templateDiff = useMemo(() => {
    if (!guestPack?.started) return { addedCount: 0, removedCount: 0, hasChanges: false };
    return diffGuestTemplate(guestPack.knownTemplateIds, currentTemplateIds);
  }, [currentTemplateIds, guestPack]);

  function updateGuestPack(recipe: (current: GuestPackState) => GuestPackState) {
    setGuestPack((prev) => {
      const base = prev ?? createEmptyGuestPack(currentTemplateIds);
      const next = recipe(base);
      saveGuestPack(token, next);
      return next;
    });
  }

  function startGuestPacking() {
    updateGuestPack((prev) => ({
      ...prev,
      started: true,
      knownTemplateIds:
        prev.knownTemplateIds.length > 0 ? prev.knownTemplateIds : currentTemplateIds,
      snapshotBags:
        prev.snapshotBags && prev.snapshotBags.length > 0
          ? prev.snapshotBags
          : (readOnlyView?.bags ?? []),
    }));
  }

  function toggleGuestItem(itemId: string) {
    updateGuestPack((prev) => {
      const checked = prev.checkedIds.includes(itemId);
      return {
        ...prev,
        started: true,
        checkedIds: checked
          ? prev.checkedIds.filter((id) => id !== itemId)
          : [...prev.checkedIds, itemId],
      };
    });
  }

  function stepGuestQuantity(itemId: string, baseQty: number, delta: number) {
    updateGuestPack((prev) => {
      const currentQty = prev.qtyOverrides[itemId] ?? baseQty;
      const nextQty = Math.max(1, Math.min(99, currentQty + delta));
      return {
        ...prev,
        qtyOverrides: { ...prev.qtyOverrides, [itemId]: nextQty },
      };
    });
  }

  function addGuestCustomItem(bagId: string) {
    const trimmed = (customDraftByBag[bagId] ?? "").trim();
    if (!trimmed) return;
    updateGuestPack((prev) => ({
      ...prev,
      started: true,
      customItems: [
        ...prev.customItems,
        {
          id: `custom:${crypto.randomUUID()}`,
          bagId,
          name: trimmed.slice(0, 80),
          quantity: 1,
          checked: false,
        },
      ],
    }));
    setCustomDraftByBag((prev) => ({ ...prev, [bagId]: "" }));
  }

  function toggleGuestCustomItem(customId: string) {
    updateGuestPack((prev) => ({
      ...prev,
      customItems: prev.customItems.map((entry) =>
        entry.id === customId ? { ...entry, checked: !entry.checked } : entry,
      ),
    }));
  }

  function stepGuestCustomQuantity(customId: string, delta: number) {
    updateGuestPack((prev) => ({
      ...prev,
      customItems: prev.customItems.map((entry) =>
        entry.id === customId
          ? { ...entry, quantity: Math.max(1, Math.min(99, entry.quantity + delta)) }
          : entry,
      ),
    }));
  }

  function removeGuestCustomItem(customId: string) {
    updateGuestPack((prev) => ({
      ...prev,
      customItems: prev.customItems.filter((entry) => entry.id !== customId),
    }));
  }

  const isGuestPacking = Boolean(guestPack?.started);

  // 導遊更新範本後、團員尚未點擊「同步更新」前，維持舊版清單快照避免畫面突變造成困惑
  const displayedBags: ShareDisplayBag[] = useMemo(() => {
    if (!readOnlyView) return [];
    if (isGuestPacking && templateDiff.hasChanges && guestPack?.snapshotBags?.length) {
      return guestPack.snapshotBags as ShareDisplayBag[];
    }
    return readOnlyView.bags;
  }, [guestPack?.snapshotBags, isGuestPacking, readOnlyView, templateDiff.hasChanges]);

  const guestProgress = useMemo(() => {
    if (!readOnlyView || !guestPack) return { checked: 0, total: 0 };
    const checkedSet = new Set(guestPack.checkedIds);
    const displayedIds = displayedBags.flatMap((bag) => bag.items.map((item) => item.id));
    const tplTotal = displayedIds.length;
    const tplChecked = displayedIds.filter((id) => checkedSet.has(id)).length;
    const customTotal = guestPack.customItems.length;
    const customChecked = guestPack.customItems.filter((item) => item.checked).length;
    return {
      checked: tplChecked + customChecked,
      total: tplTotal + customTotal,
    };
  }, [displayedBags, guestPack, readOnlyView]);

  const isEditableShare = localShare?.permission === "editable" || remote?.permission === "editable";
  const headerTitle =
    readOnlyView?.name ??
    localJourney?.name ??
    (remote?.permission === "editable" ? remote.journeyName : undefined) ??
    "分享清單";

  function openSaveToAccount() {
    if (!readOnlyView) return;
    if (!store.user) {
      router.push(loginHref);
      return;
    }
    const quote = quoteCreate(store.user, ownedJourneyCount(store.state, store.user.id));
    if (!quote.allowed) {
      setCopyError(quote.reason ?? "沒有空的旅程欄位");
      return;
    }
    if (readOnlyView.startDate && isIsoDate(readOnlyView.startDate)) {
      setCopyDate(readOnlyView.startDate);
    }
    setCopyOpen(true);
    setCopyError("");
  }

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href={backHref} className="icon-btn" aria-label="返回">
              <IconChevronLeft size={19} />
            </Link>
            <BrandLockup size={30} subtitle={isGuestPacking ? "個人打包模式" : "分享打包清單"} />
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
        <div className="wire-card flex min-w-0 flex-col gap-2.5 overflow-hidden">
          <div className="flex min-w-0 items-center justify-between gap-2">
            <h1 className="min-w-0 break-words text-lg font-black text-[var(--ink)]">{headerTitle}</h1>
            {readOnlyView ? (
              <span className="shrink-0 rounded-full bg-[var(--paper-subtle)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]">
                {isGuestPacking ? "免登入打包中" : "團員預覽"}
              </span>
            ) : null}
          </div>

          {readOnlyView ? (
            <>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[var(--ink-soft)]">
                <span>
                  {readOnlyView.location ? `${readOnlyView.location} · ` : ""}
                  {readOnlyView.startDate ? `${readOnlyView.startDate} 出發 · ` : ""}
                  {readOnlyView.days} 天
                </span>
                {isGuestPacking ? (
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                    我的進度 {guestProgress.checked}/{guestProgress.total} 項
                  </span>
                ) : (
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent)]">
                    分享者已準備 {readOnlyView.checkedCount}/{readOnlyView.totalCount} 項
                  </span>
                )}
              </div>

              {/* 第一屏主要操作按鈕：免登入開始打包 ＋ 儲存到我的帳號 */}
              <div className="flex flex-col gap-2 sm:flex-row">
                {!isGuestPacking ? (
                  <button
                    type="button"
                    data-testid="start-guest-pack"
                    onClick={startGuestPacking}
                    className="wire-btn wire-btn-primary flex-1"
                  >
                    <IconCheck size={16} />
                    <span>開始打包（免登入）</span>
                  </button>
                ) : null}
                {readOnlyView.canDirectCopy ? (
                  <button
                    type="button"
                    data-testid="copy-shared"
                    className={`wire-btn flex-1 ${isGuestPacking ? "wire-btn-primary" : ""}`}
                    onClick={openSaveToAccount}
                  >
                    <IconCopy size={16} />
                    <span>儲存到我的帳號</span>
                  </button>
                ) : (
                  <Link
                    href={loginHref}
                    data-testid="login-to-copy"
                    className={`wire-btn flex-1 ${isGuestPacking ? "" : "wire-btn-soft"}`}
                  >
                    <IconCopy size={16} />
                    <span>登入並儲存到我的帳號</span>
                  </Link>
                )}
              </div>

              {isGuestPacking ? (
                <p className="text-[11px] leading-4 text-[var(--ink-muted)]">
                  你的勾選、數量與自訂物品目前暫存於此裝置；不儲存到帳號的話，換裝置或清除瀏覽資料後進度不會保留。
                </p>
              ) : null}
            </>
          ) : null}
        </div>

        {/* 導遊更新範本提示條（G-04） */}
        {readOnlyView && isGuestPacking && templateDiff.hasChanges ? (
          <div
            data-testid="template-update-banner"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e6c98e] bg-[var(--gold-soft)]/80 px-3.5 py-2.5 text-xs font-bold text-[#7c5310]"
          >
            <span>
              清單有更新（
              {templateDiff.addedCount > 0 ? `新增 ${templateDiff.addedCount} 項` : ""}
              {templateDiff.addedCount > 0 && templateDiff.removedCount > 0 ? "、" : ""}
              {templateDiff.removedCount > 0 ? `移除 ${templateDiff.removedCount} 項` : ""}
              ），同步後會保留你的已勾狀態、數量與個人物品。
            </span>
            <button
              type="button"
              data-testid="sync-guest-template"
              onClick={() =>
                updateGuestPack((prev) =>
                  syncGuestTemplate(prev, currentTemplateIds, readOnlyView.bags),
                )
              }
              className="wire-btn !min-h-[34px] !px-3 !py-1 !text-xs"
            >
              同步更新
            </button>
          </div>
        ) : null}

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
            {/* 每日行程重點（預設收合，團員免登入可展開對照） */}
            <ItinerarySummaryCard itinerary={readOnlyView.itinerary} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {displayedBags.map((bag) => {
                const bagCustomItems = isGuestPacking
                  ? (guestPack?.customItems ?? []).filter((entry) => entry.bagId === bag.id)
                  : [];
                const totalBagItems = bag.items.length + bagCustomItems.length;
                return (
                  <section key={bag.id} className="wire-card flex min-w-0 flex-col gap-2">
                    <h2 className="flex items-center gap-2 text-sm font-black text-[var(--ink)]">
                      <BagGlyph type={bag.type} color={bag.color} size={26} />
                      <span className="min-w-0 truncate">{bag.name}</span>
                      <span className="tabular ml-auto shrink-0 text-xs font-bold text-[var(--ink-muted)]">
                        {totalBagItems} 項
                      </span>
                    </h2>
                    <ul className="divide-y divide-[var(--line-soft)] text-sm">
                      {bag.items.map((item) => {
                        const safeAffHref = toSafeHref(item.affiliateUrl, false);
                        const safeGuideHref = toSafeHref(item.guideUrl, false);
                        const qty = isGuestPacking
                          ? (guestPack?.qtyOverrides[item.id] ?? item.quantity)
                          : item.quantity;
                        const checked = isGuestPacking
                          ? Boolean(guestPack?.checkedIds.includes(item.id))
                          : false;
                        return (
                          <li key={item.id} className="flex min-w-0 flex-col gap-1 py-1.5">
                            <div className="flex min-w-0 items-center justify-between gap-2">
                              <div className="flex min-w-0 flex-1 items-center gap-1.5">
                                {isGuestPacking ? (
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={checked}
                                    aria-label={`勾選 ${item.baseName}`}
                                    onClick={() => toggleGuestItem(item.id)}
                                    className="-ml-2 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--paper)]"
                                  >
                                    <span
                                      className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                                        checked
                                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                          : "border-[#9fb0b8] bg-white"
                                      }`}
                                    >
                                      {checked ? <IconCheck size={13} /> : null}
                                    </span>
                                  </button>
                                ) : null}
                                <span
                                  className={`min-w-0 break-words font-medium ${
                                    checked
                                      ? "text-[var(--ink-muted)] line-through"
                                      : "text-[var(--ink)]"
                                  }`}
                                >
                                  {item.baseName}
                                  {qty > 1 ? (
                                    <span className="ml-1 inline-block rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)]">
                                      ×{qty}
                                    </span>
                                  ) : null}
                                </span>
                              </div>

                              <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                                {safeAffHref ? (
                                  <a
                                    href={safeAffHref}
                                    target="_blank"
                                    rel="noreferrer"
                                    onClick={() =>
                                      trackGuideClick({
                                        slot: "area_a",
                                        label: `${item.baseName}｜${item.affiliateButtonText || "推薦"}`,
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
                                        label: `${item.baseName}｜看介紹`,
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
                                {isGuestPacking ? (
                                  <div className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--paper)]">
                                    <button
                                      type="button"
                                      aria-label={`減少 ${item.baseName} 數量`}
                                      onClick={() => stepGuestQuantity(item.id, item.quantity, -1)}
                                      className="flex h-8 w-8 items-center justify-center text-xs font-black text-[var(--ink-soft)] hover:text-[var(--ink)]"
                                    >
                                      −
                                    </button>
                                    <span className="tabular min-w-[20px] text-center text-xs font-bold text-[var(--ink)]">
                                      {qty}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`增加 ${item.baseName} 數量`}
                                      onClick={() => stepGuestQuantity(item.id, item.quantity, 1)}
                                      className="flex h-8 w-8 items-center justify-center text-xs font-black text-[var(--ink-soft)] hover:text-[var(--ink)]"
                                    >
                                      ＋
                                    </button>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                            {item.note ? (
                              <p
                                className={`text-xs leading-4 text-[var(--ink-muted)] ${
                                  isGuestPacking ? "pl-9" : ""
                                }`}
                              >
                                {item.note}
                              </p>
                            ) : null}
                          </li>
                        );
                      })}

                      {bagCustomItems.map((custom) => (
                        <li key={custom.id} className="flex min-w-0 items-center justify-between gap-2 py-1.5">
                          <div className="flex min-w-0 flex-1 items-center gap-1.5">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={custom.checked}
                              aria-label={`勾選 ${custom.name}`}
                              onClick={() => toggleGuestCustomItem(custom.id)}
                              className="-ml-2 flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl transition hover:bg-[var(--paper)]"
                            >
                              <span
                                className={`flex h-5 w-5 items-center justify-center rounded-md border transition ${
                                  custom.checked
                                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                                    : "border-[#9fb0b8] bg-white"
                                }`}
                              >
                                {custom.checked ? <IconCheck size={13} /> : null}
                              </span>
                            </button>
                            <span
                              className={`min-w-0 break-words font-medium ${
                                custom.checked
                                  ? "text-[var(--ink-muted)] line-through"
                                  : "text-[var(--ink)]"
                              }`}
                            >
                              {custom.name}
                              {custom.quantity > 1 ? (
                                <span className="ml-1 inline-block rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)]">
                                  ×{custom.quantity}
                                </span>
                              ) : null}
                              <span className="ml-1.5 rounded-full bg-[var(--paper-subtle)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-muted)]">
                                個人
                              </span>
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <div className="inline-flex items-center rounded-full border border-[var(--line)] bg-[var(--paper)]">
                              <button
                                type="button"
                                aria-label={`減少 ${custom.name} 數量`}
                                onClick={() => stepGuestCustomQuantity(custom.id, -1)}
                                className="flex h-8 w-8 items-center justify-center text-xs font-black text-[var(--ink-soft)]"
                              >
                                −
                              </button>
                              <span className="tabular min-w-[20px] text-center text-xs font-bold">
                                {custom.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label={`增加 ${custom.name} 數量`}
                                onClick={() => stepGuestCustomQuantity(custom.id, 1)}
                                className="flex h-8 w-8 items-center justify-center text-xs font-black text-[var(--ink-soft)]"
                              >
                                ＋
                              </button>
                            </div>
                            <button
                              type="button"
                              aria-label={`刪除 ${custom.name}`}
                              onClick={() => removeGuestCustomItem(custom.id)}
                              className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--ink-muted)] hover:text-[#9b2c2c]"
                            >
                              <IconTrash size={14} />
                            </button>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {isGuestPacking ? (
                      <form
                        className="mt-1 flex gap-1.5 border-t border-[var(--line-soft)] pt-2"
                        onSubmit={(event) => {
                          event.preventDefault();
                          addGuestCustomItem(bag.id);
                        }}
                      >
                        <input
                          value={customDraftByBag[bag.id] ?? ""}
                          onChange={(event) =>
                            setCustomDraftByBag((prev) => ({
                              ...prev,
                              [bag.id]: event.target.value,
                            }))
                          }
                          placeholder="新增個人物品到此包…"
                          maxLength={80}
                          className="min-h-[38px] min-w-0 flex-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-2.5 text-sm outline-none focus:border-[var(--accent)] focus:bg-white"
                        />
                        <button
                          type="submit"
                          aria-label={`加入個人物品到 ${bag.name}`}
                          className="wire-btn shrink-0 !min-h-[38px] !px-2.5 !text-xs"
                        >
                          <IconPlus size={14} />
                          <span>加入</span>
                        </button>
                      </form>
                    ) : null}
                  </section>
                );
              })}
            </div>

            <HomeDepartureCard journeyId={`share:${token}`} />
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

      <BottomSheet open={copyOpen} title="儲存到我的帳號" onClose={() => setCopyOpen(false)}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isIsoDate(copyDate)) {
              setCopyError("請選出發日");
              return;
            }
            if (!readOnlyView) return;

            const bagIndexById = new Map<string, number>();
            displayedBags.forEach((bag, idx) => bagIndexById.set(bag.id, idx));
            const baseCategories = store.state.categories.length
              ? store.state.categories
              : systemCategories;
            const fallbackCategoryId =
              baseCategories[0]?.id ?? "10000000-0000-4000-8000-000000000006";

            const checkedSet = new Set(guestPack?.checkedIds ?? []);
            const templateItems = displayedBags.flatMap((bag, bagIndex) =>
              bag.items.map((item) => {
                const finalQty = isGuestPacking
                  ? (guestPack?.qtyOverrides[item.id] ?? item.quantity)
                  : item.quantity;
                return {
                  itemId: item.itemId,
                  customName: item.itemId ? item.customName : item.customName || item.baseName,
                  categoryId: item.categoryId || fallbackCategoryId,
                  bagIndex,
                  note: item.note || "",
                  tags: item.tags ?? [],
                  quantity: finalQty > 1 ? finalQty : undefined,
                  isChecked: isGuestPacking ? checkedSet.has(item.id) : false,
                };
              }),
            );
            const customItemsPayload = isGuestPacking
              ? (guestPack?.customItems ?? [])
                  .filter((custom) => bagIndexById.has(custom.bagId))
                  .map((custom) => ({
                    itemId: null,
                    customName: custom.name,
                    categoryId: fallbackCategoryId,
                    bagIndex: bagIndexById.get(custom.bagId) ?? 0,
                    note: "",
                    tags: [],
                    quantity: custom.quantity > 1 ? custom.quantity : undefined,
                    isChecked: custom.checked,
                  }))
              : [];

            const result = store.commit({
              name: readOnlyView.name,
              location: readOnlyView.location || "旅行",
              days: Math.max(1, readOnlyView.days || 1),
              purpose: readOnlyView.purpose || "",
              startDate: copyDate,
              mode: "detail",
              bags: displayedBags.map((bag) => ({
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
              items: [...templateItems, ...customItemsPayload],
              itinerary: readOnlyView.itinerary ?? null,
            });
            if (!result.ok) {
              setCopyError(result.reason);
              return;
            }
            setCopyOpen(false);
            router.push(`/journey/${result.id}`);
          }}
        >
          <p className="text-xs leading-5 text-[var(--ink-soft)]">
            會使用 1 個旅程空位，並保留原出發日
            {isGuestPacking ? "與你目前的打包勾選、數量及個人物品" : ""}。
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
            儲存成我的清單
          </button>
        </form>
      </BottomSheet>
    </Phone>
  );
}
