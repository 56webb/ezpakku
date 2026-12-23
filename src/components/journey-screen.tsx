"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBagTypeCatalog } from "@/hooks/use-bag-type-catalog";
import { useCatalog } from "@/hooks/use-catalog";
import { useEditLock } from "@/hooks/use-edit-lock";
import { BAG_COLORS } from "@/lib/constants";
import { ESSENTIAL_LOCK_TAG } from "@/lib/country-requirements";
import { matchGuideForItem, normalizeEsimUrl, resolveEsimCountry } from "@/lib/esim-recommendations";
import { trackGuideClick } from "@/lib/track-click";
import { isIsoDate, todayISO, validateTravelDate } from "@/lib/dates";
import { useSyncNotice } from "@/lib/sync/status";
import {
  buildPackingText,
  downloadDepartureCalendarIcs,
  downloadPackingTextFile,
  openPrintablePackingList,
  shiftIsoDate,
} from "@/lib/export-list";
import {
  bagsFor,
  canEditJourney,
  itemsFor,
  journeyItemName,
  ownedJourneyCount,
  quoteCreate,
} from "@/lib/domain";
import { isBagAllowedForPrefs, type BagPref } from "@/lib/bag-prefs";
import { resolveItemBagPrefs } from "@/components/wizard/item-actions";
import { resolveCountryLinkForItem } from "@/lib/item-country-links";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";
import { groupBySubgroup } from "@/lib/item-subgroups";
import { computeBagSafetyHints } from "@/lib/safety-hints";
import { matchesItemQuery } from "@/lib/search-synonyms";
import { packingWarnings, SAFETY_TAGS, type SafetyTag } from "@/lib/rules/generator";
import { categoryIds, itemIds, systemCategories, systemItems } from "@/lib/seed";
import { playCheckSound } from "@/lib/sound";
import { useStore } from "@/lib/store";
import type { Bag, BagType, JourneyItem } from "@/lib/types";
import { zoneOfBagType } from "@/components/bag-studio";
import {
  IconAlert,
  IconCheck,
  IconChevronDown,
  IconChevronLeft,
  IconCopy,
  IconEdit,
  IconLock,
  IconMore,
  IconPlus,
  IconSearch,
  IconSettings,
  IconShare,
  IconSwap,
  IconTrash,
  IconUnlock,
  IllustrationPackedDone,
} from "@/components/icons";
import { EsimSlimCard, useTravelGuides } from "@/components/esim-recommend-cards";
import { HomeDepartureCard } from "@/components/home-departure-card";
import { ItinerarySummaryCard } from "@/components/itinerary-summary-card";
import {
  BagColorPicker,
  BagGlyph,
  BagPicker,
  BottomSheet,
  ErrorText,
  Phone,
  ToastBar,
  bagLabel,
} from "@/components/ui";
import { SoundSettingCard } from "@/components/sound-setting-card";
import { SpotlightTour, type SpotlightStep } from "@/components/spotlight-tour";
import { WeatherHint } from "@/components/weather-hint";

const JOURNEY_TOUR_STORAGE_KEY = "ezpakku_journey_tour_dismissed_v1";

type ViewMode = "bags" | "all";

export function JourneyScreen({ journeyId: rawJourneyId }: { journeyId: string }) {
  const store = useStore();
  const syncNotice = useSyncNotice();
  const liveCatalog = useCatalog();
  const router = useRouter();
  const journeyId = store.resolveJourneyId(rawJourneyId);
  const journey = store.state.journeys.find((entry) => entry.id === journeyId);
  const user = store.user;
  const mayEdit = Boolean(user && journey && canEditJourney(store.state, user.id, journey.id));
  const share = journey ? store.state.shares.find((entry) => entry.journeyId === journey.id) : undefined;
  const isCollaborative = Boolean(
    share?.permission === "editable" || (journey && user && journey.ownerId !== user.id),
  );
  // 僅多人共編清單開啟 Realtime 編輯鎖與心跳，私人清單免鎖直寫大幅節省連線數
  const editLock = useEditLock(journeyId, user?.id ?? null, mayEdit && isCollaborative);
  const writeBlocked = isCollaborative && (editLock.status === "blocked" || editLock.status === "acquiring");

  useEffect(() => {
    if (journeyId !== rawJourneyId) {
      router.replace(`/journey/${journeyId}`);
    }
  }, [journeyId, rawJourneyId, router]);

  useEffect(() => {
    if (
      store.ready &&
      !store.cloudBootstrapping &&
      !journey &&
      syncNotice.message === "這份清單已在其他分頁刪除"
    ) {
      router.replace("/");
    }
  }, [journey, router, store.cloudBootstrapping, store.ready, syncNotice.message]);

  const [error, setError] = useState("");
  const [viewMode, setViewMode] = useState<ViewMode>("bags");
  const [onlyUnchecked, setOnlyUnchecked] = useState(false);
  const [expandedBagIds, setExpandedBagIds] = useState<Record<string, boolean>>({});
  const [query, setQuery] = useState("");
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [movingId, setMovingId] = useState<string | null>(null);
  const [noteEditingId, setNoteEditingId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");
  const [qtyEditingId, setQtyEditingId] = useState<string | null>(null);

  // 各種優雅 Bottom Sheet 狀態
  const [addingBagId, setAddingBagId] = useState<string | null>(null);
  const [addSearch, setAddSearch] = useState("");
  const [addCategoryFilter, setAddCategoryFilter] = useState<string>("all");
  const [customCategoryId, setCustomCategoryId] = useState(systemCategories[0].id);

  const [shareOpen, setShareOpen] = useState(false);
  const [shareUrl, setShareUrl] = useState("");
  const [shareBusy, setShareBusy] = useState<"read_only" | "editable" | "rotate" | "disable" | null>(
    null,
  );
  const [shareError, setShareError] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyDate, setCopyDate] = useState(todayISO());
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBagConfirm, setDeleteBagConfirm] = useState<Bag | null>(null);
  const [sealConfirm, setSealConfirm] = useState<{ bag: Bag; openCount: number } | null>(null);
  const [removingEssentialItem, setRemovingEssentialItem] = useState<JourneyItem | null>(null);
  const [safetyModalTag, setSafetyModalTag] = useState<SafetyTag | null>(null);
  const [expandedSealedBagIds, setExpandedSealedBagIds] = useState<Set<string>>(() => new Set());

  // 互動式說明（Spotlight Tour）
  const [tourOpen, setTourOpen] = useState(false);
  const [tourStepIndex, setTourStepIndex] = useState(0);
  const [tourDontShowAgain, setTourDontShowAgain] = useState(true);
  const tourAutoOpenedRef = useRef(false);
  const progressCardRef = useRef<HTMLElement | null>(null);
  const addBagBtnRef = useRef<HTMLButtonElement | null>(null);
  const firstBagCardRef = useRef<HTMLElement | null>(null);
  const headerActionsRef = useRef<HTMLDivElement | null>(null);

  // 出發前行事曆提醒（由離家檢查卡片開啟）& 全部封箱匯出抽屜
  const [reminderOpen, setReminderOpen] = useState(false);
  const [reminderDate, setReminderDate] = useState(() => journey?.startDate || todayISO());
  const [reminderTime, setReminderTime] = useState("07:00");
  const [allSealedOpen, setAllSealedOpen] = useState(false);
  const prevAllSealedRef = useRef<boolean | null>(null);

  // 新增／編輯包包抽屜
  const [bagSheetMode, setBagSheetMode] = useState<"create" | "edit" | null>(null);
  const [editingBagId, setEditingBagId] = useState<string | null>(null);
  const [bagName, setBagName] = useState("託運行李箱");
  const [bagType, setBagType] = useState<BagType>("suitcase");
  const [bagColor, setBagColor] = useState<string>(BAG_COLORS[0]);
  const [bagIncludeAirtag, setBagIncludeAirtag] = useState(false);

  // Toast 與 5 秒刪除 Undo
  const [toast, setToast] = useState<{ message: string; undoItem?: JourneyItem } | null>(null);
  const toastTimer = useRef<number | null>(null);

  const [metaDraft, setMetaDraft] = useState(() =>
    journey
      ? {
          name: journey.name,
          location: journey.location,
          days: String(journey.days),
          purpose: journey.purpose,
          startDate: journey.startDate,
        }
      : {
          name: "",
          location: "",
          days: "1",
          purpose: "",
          startDate: todayISO(),
        },
  );
  const meta = useMemo(
    () =>
      journey
        ? metaDraft.name || metaDraft.location
          ? metaDraft
          : {
              name: journey.name,
              location: journey.location,
              days: String(journey.days),
              purpose: journey.purpose,
              startDate: journey.startDate,
            }
        : metaDraft,
    [journey, metaDraft],
  );
  const setMeta = setMetaDraft;

  useEffect(() => {
    return () => {
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  function showToast(message: string, undoItem?: JourneyItem) {
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    setToast({ message, undoItem });
    toastTimer.current = window.setTimeout(() => setToast(null), undoItem ? 5000 : 2600);
  }

  const bags = useMemo(() => {
    if (!journey) return [];
    const raw = bagsFor(store.state, journey.id);
    // 實體包包排前面、「電子檔」固定排最後面
    return [
      ...raw.filter((b) => b.type !== "digital_docs"),
      ...raw.filter((b) => b.type === "digital_docs"),
    ];
  }, [journey, store.state]);
  const rows = useMemo(() => (journey ? itemsFor(store.state, journey.id) : []), [journey, store.state]);
  const catalogCategories = store.state.categories.length ? store.state.categories : systemCategories;
  const catalogItems = useMemo(() => {
    if (liveCatalog && liveCatalog.items.length > 0) {
      return liveCatalog.items
        .filter((item) => item.isActive)
        .map((item) => ({
          id: item.id,
          categoryId: item.categoryId,
          name: item.name,
          description: item.description,
          affiliateUrl: item.affiliateUrl,
          isActive: item.isActive,
        }));
    }
    return store.state.items.length ? store.state.items : systemItems;
  }, [liveCatalog, store.state.items]);

  const { all: bagTypeCatalog } = useBagTypeCatalog();
  const { guides: contextualGuides, digitalGuide } = useTravelGuides({
    location: journey?.location ?? "",
    purpose: journey?.purpose ?? "",
  });
  const journeyCountryLabel = useMemo(
    () => resolveEsimCountry(journey?.location ?? "").country ?? journey?.location ?? "",
    [journey?.location],
  );

  // 依 /rymin 發布的最新導購、介紹文章與國家對照建立快速查詢表
  const affiliateUrlMap = useMemo(() => {
    const byId = new Map<string, { url: string; buttonText: string }>();
    const byName = new Map<string, { url: string; buttonText: string }>();
    const guideById = new Map<string, string>();
    const guideByName = new Map<string, string>();
    const affiliatesById = new Map(
      (liveCatalog?.affiliates ?? []).map((entry) => [entry.id, entry]),
    );
    const catalogIdByName = new Map<string, string>();
    const isRealAffiliateUrl = (raw: string | null | undefined): raw is string => {
      const u = (raw ?? "").trim();
      return isSafeExternalUrl(u, false) && !/^https:\/\/([^/]*\.)?example\.com(\/|$)/i.test(u);
    };
    if (liveCatalog) {
      const activeAff = new Map(
        liveCatalog.affiliates
          .filter((entry) => entry.isActive && isRealAffiliateUrl(entry.url))
          .map((entry) => [
            entry.id,
            { url: entry.url.trim(), buttonText: (entry.buttonText ?? "").trim() },
          ]),
      );
      for (const item of liveCatalog.items) {
        if (!item.isActive) continue;
        catalogIdByName.set(item.name.trim(), item.id);
        const bound = item.affiliateId ? activeAff.get(item.affiliateId) : undefined;
        const url = bound?.url ?? item.affiliateUrl?.trim() ?? null;
        if (isRealAffiliateUrl(url)) {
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
    for (const item of store.state.items) {
      if (isRealAffiliateUrl(item.affiliateUrl)) {
        const info = { url: item.affiliateUrl.trim(), buttonText: "" };
        if (!byId.has(item.id)) byId.set(item.id, info);
        if (!byName.has(item.name.trim())) byName.set(item.name.trim(), info);
      }
      const safeGuide = toSafeHref(item.guideUrl, false);
      if (safeGuide) {
        if (!guideById.has(item.id)) guideById.set(item.id, safeGuide);
        if (!guideByName.has(item.name.trim())) guideByName.set(item.name.trim(), safeGuide);
      }
    }
    return { byId, byName, guideById, guideByName, affiliatesById, catalogIdByName };
  }, [liveCatalog, store.state.items]);

  const checkedCount = rows.filter((row) => row.isChecked).length;
  const remainingCount = rows.length - checkedCount;
  const remainingItems = useMemo(() => rows.filter((row) => !row.isChecked), [rows]);
  const totalProgress = rows.length === 0 ? 0 : Math.round((checkedCount / rows.length) * 100);
  const allDone = rows.length > 0 && remainingCount === 0;
  const sealedCount = bags.filter((bag) => bag.sealed).length;
  const allSealed = bags.length > 0 && sealedCount === bags.length;
  const warnings = useMemo(() => packingWarnings(bags, rows), [bags, rows]);

  const tourSteps = useMemo<SpotlightStep[]>(
    () => [
      {
        id: "progress",
        title: "掌握進度與出發天氣",
        description: "這裡會顯示已收項數與已封箱包數，下方也會自動抓目的地的即時預報或去年同期參考。",
        target: progressCardRef,
      },
      {
        id: "bags",
        title: "逐項打勾，收完一鍵封箱",
        description: "把物品收進對應包包就打勾（支援打勾音效）；整包收完按「一鍵封箱」，封箱後也能隨時展開檢視內容。",
        target: firstBagCardRef,
      },
      {
        id: "add-bag",
        title: "臨時多帶一袋？隨時加包",
        description: "出門前如果決定多帶手提袋或戰利品折疊袋，點這裡就能立刻新增包包並分配物品。",
        target: addBagBtnRef,
      },
      {
        id: "actions",
        title: "分享匯出與音效設定",
        description: "右上角可匯出純文字／PDF、建立出發前行事曆提醒或產生共編連結；點齒輪可開關或切換打勾音效。",
        target: headerActionsRef,
      },
    ],
    [],
  );

  // 第一次進入清單頁自動展開聚光燈互動教學（同頁最多自動展開一次，避免操作中途重複跳出）
  const activeJourneyId = journey?.id ?? null;
  useEffect(() => {
    if (!activeJourneyId || tourAutoOpenedRef.current || typeof window === "undefined") return;
    try {
      if (window.localStorage.getItem(JOURNEY_TOUR_STORAGE_KEY) === "1") {
        tourAutoOpenedRef.current = true;
        return;
      }
    } catch {
      return;
    }
    tourAutoOpenedRef.current = true;
    const timer = window.setTimeout(() => {
      setTourStepIndex(0);
      setTourOpen(true);
    }, 450);
    return () => window.clearTimeout(timer);
  }, [activeJourneyId]);

  // 全部包包封箱完成瞬間，彈出完成與匯出清單抽屜
  useEffect(() => {
    if (!journey) return;
    const prev = prevAllSealedRef.current;
    prevAllSealedRef.current = allSealed;
    if (prev === false && allSealed) {
      const timer = window.setTimeout(() => {
        setAllSealedOpen(true);
      }, 220);
      return () => window.clearTimeout(timer);
    }
  }, [allSealed, journey]);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (onlyUnchecked && row.isChecked) return false;
      if (!q) return true;
      const name = journeyItemName(store.state, row);
      const bagNameValue = bags.find((bag) => bag.id === row.bagId)?.name ?? "";
      return matchesItemQuery(q, name, `${bagNameValue} ${row.note}`);
    });
  }, [bags, onlyUnchecked, query, rows, store.state]);

  if (!user) return null;
  const currentUser = user;
  if (!journey) {
    const waitingCloud = store.cloudBootstrapping || store.isJourneyUploading(rawJourneyId) || store.isJourneyUploading(journeyId);
    if (waitingCloud) {
      return (
        <Phone>
          <main className="p-6">
            <div className="wire-card text-center">
              <p className="text-sm font-bold text-[var(--ink-soft)]">正在同步打包清單…</p>
            </div>
          </main>
        </Phone>
      );
    }
    return (
      <Phone>
        <main className="p-6">
          <div className="wire-card text-center">
            <p className="text-sm font-bold text-[var(--ink)]">找不到這份清單。</p>
            <Link href="/" className="wire-btn wire-btn-primary mt-4">
              回主頁
            </Link>
          </div>
        </main>
      </Phone>
    );
  }
  if (!canEditJourney(store.state, user.id, journey.id)) {
    return (
      <Phone>
        <main className="p-6">
          <div className="wire-card flex flex-col gap-3 text-center">
            <p className="text-sm font-bold text-[var(--ink)]">
              這份清單沒有開放給你編輯。若你有分享連結，請從連結進入。
            </p>
            <Link href="/" className="wire-btn wire-btn-primary">
              回主頁
            </Link>
          </div>
        </main>
      </Phone>
    );
  }

  const owner = journey.ownerId === user.id;
  const activeShareLink = shareUrl || (share ? `${typeof window !== "undefined" ? window.location.origin : ""}/share/${share.token}` : "");

  function saveMeta() {
    if (writeBlocked) {
      setSettingsError(editLock.reason ?? "其他人正在編輯這份清單");
      return;
    }
    const result = store.updateMeta(journeyId, {
      name: meta?.name,
      location: meta?.location,
      purpose: meta?.purpose,
      days: Number(meta?.days),
      startDate: meta?.startDate,
    });
    setSettingsError(result.ok ? "" : result.reason);
    if (result.ok) {
      setSettingsOpen(false);
      showToast("已更新旅程資料");
    }
  }

  function openCopySheet() {
    const quote = quoteCreate(currentUser, ownedJourneyCount(store.state, currentUser.id));
    if (!quote.allowed) {
      setError(quote.reason ?? "沒有空的旅程欄位");
      return;
    }
    setSettingsOpen(false);
    setCopyOpen(true);
    setError("");
  }

  function confirmCopy() {
    const dateCheck = validateTravelDate(copyDate);
    if (!dateCheck.ok) {
      setError(dateCheck.reason);
      return;
    }
    const result = store.copy(journeyId, copyDate);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setCopyOpen(false);
    router.push(`/journey/${result.id}`);
  }

  async function publish(permission: "read_only" | "editable") {
    setShareBusy(permission);
    setShareError("");
    try {
      const result = await store.shareCloud(journeyId, permission);
      if (!result.ok) {
        setShareError(result.reason);
        return;
      }
      const url = `${window.location.origin}/share/${result.token}`;
      setShareUrl(url);
      setError("");
      void copyToClipboard(url, "已更新分享權限並複製連結");
    } catch {
      setShareError("暫時無法產生分享連結，請確認網路連線後再試");
    } finally {
      setShareBusy(null);
    }
  }

  async function rotateShareLink() {
    setShareBusy("rotate");
    setShareError("");
    try {
      const result = await store.rotateShareCloud(journeyId);
      if (!result.ok) {
        setShareError(result.reason);
        return;
      }
      const url = `${window.location.origin}/share/${result.token}`;
      setShareUrl(url);
      void copyToClipboard(url, "已重設連結並複製新網址（舊連結已失效）");
    } catch {
      setShareError("暫時無法重設分享連結，請確認網路連線後再試");
    } finally {
      setShareBusy(null);
    }
  }

  async function disableShareLink() {
    setShareBusy("disable");
    setShareError("");
    try {
      const result = await store.disableShareCloud(journeyId);
      if (!result.ok) {
        setShareError(result.reason);
        return;
      }
      setShareUrl("");
      showToast("已停用分享連結（團員已儲存的副本不受影響）");
    } catch {
      setShareError("暫時無法停用分享連結，請確認網路連線後再試");
    } finally {
      setShareBusy(null);
    }
  }

  async function copyToClipboard(text: string, okMsg: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
    } catch {
      showToast("請長按選取文字手動複製");
    }
  }

  function copyLineSummary() {
    if (!journey) return;
    const text = buildPackingText(journey, bags, rows, (item) => journeyItemName(store.state, item));
    void copyToClipboard(text, "已複製文字清單，可直接貼進 LINE");
  }

  function handleDownloadTxt() {
    if (!journey) return;
    downloadPackingTextFile(journey, bags, rows, (item) => journeyItemName(store.state, item));
    showToast("已下載文字清單（.txt）");
  }

  function handlePrintPdf() {
    if (!journey) return;
    const ok = openPrintablePackingList(journey, bags, rows, (item) => journeyItemName(store.state, item));
    if (!ok) {
      showToast("請允許彈出視窗以開啟列印／存成 PDF 預覽");
    }
  }

  function handleDownloadCalendar() {
    if (!journey) return;
    const dateVal = isIsoDate(reminderDate) ? reminderDate : journey.startDate || todayISO();
    downloadDepartureCalendarIcs({
      journey,
      bags,
      remainingItems,
      resolveName: (item) => journeyItemName(store.state, item),
      reminderDate: dateVal,
      reminderTime: reminderTime || "07:00",
    });
    setReminderOpen(false);
    showToast("已建立出發前行事曆提醒（.ics）");
  }

  function closeTour(persistDismiss: boolean) {
    setTourOpen(false);
    if (persistDismiss && typeof window !== "undefined") {
      try {
        window.localStorage.setItem(JOURNEY_TOUR_STORAGE_KEY, "1");
      } catch {
        // 忽略無痕模式儲存限制
      }
    }
  }

  function toggleSealedPreview(bagId: string) {
    setExpandedSealedBagIds((prev) => {
      const next = new Set(prev);
      if (next.has(bagId)) next.delete(bagId);
      else next.add(bagId);
      return next;
    });
  }

  function handleSealClick(bag: Bag, bagRows: JourneyItem[]) {
    if (!bag.sealed) {
      const openItemCount = bagRows.filter((row) => !row.isChecked).length;
      const openChildBagCount = bags.filter(
        (child) => child.parentBagId === bag.id && !child.packedIntoParent,
      ).length;
      const openCount = openItemCount + openChildBagCount;
      if (openCount > 0) {
        setSealConfirm({ bag, openCount });
        return;
      }
    }
    const result = store.sealBag(bag.id, !bag.sealed);
    setError(result.ok ? "" : result.reason);
    if (result.ok) {
      if (bag.type === "digital_docs") {
        showToast(bag.sealed ? `已重新開啟編輯「${bag.name}」` : `已確認「${bag.name}」全數存妥`);
      } else {
        showToast(bag.sealed ? `已開箱「${bag.name}」` : `已封箱「${bag.name}」`);
      }
    }
  }

  function openCreateBagSheet(defaultType: BagType = "suitcase") {
    setBagSheetMode("create");
    setEditingBagId(null);
    setBagType(defaultType);
    setBagName(bagLabel(defaultType));
    setBagColor(BAG_COLORS[0]);
  }

  function openEditBagSheet(bag: Bag) {
    setBagSheetMode("edit");
    setEditingBagId(bag.id);
    setBagType(bag.type);
    setBagName(bag.name);
    setBagColor(bag.color || BAG_COLORS[0]);
  }

  function executeRemoveItem(row: JourneyItem) {
    const label = journeyItemName(store.state, row);
    const result = store.removeItem(row.id);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    setOpenMenuId(null);
    showToast(`已移出「${label}」`, row);
  }

  function handleRemoveItem(row: JourneyItem) {
    if (row.tags?.includes(ESSENTIAL_LOCK_TAG)) {
      setOpenMenuId(null);
      setRemovingEssentialItem(row);
      return;
    }
    executeRemoveItem(row);
  }

  function renderItemRow(row: JourneyItem, bag: Bag | undefined) {
    const sealed = Boolean(bag?.sealed);
    const menuOpen = openMenuId === row.id;
    const qty = row.quantity && row.quantity > 1 ? row.quantity : 1;
    const qtyOpen = qtyEditingId === row.id;
    const itemName = journeyItemName(store.state, row);
    const matchedGuide = !row.isChecked ? matchGuideForItem(itemName, contextualGuides) : null;
    const guideBlogUrl = matchedGuide ? normalizeEsimUrl(matchedGuide.blogUrl) : null;
    const defaultAffInfo = !row.isChecked
      ? (row.itemId ? affiliateUrlMap.byId.get(row.itemId) : undefined) ??
        affiliateUrlMap.byName.get(itemName.trim()) ??
        null
      : null;
    const defaultGuide = !row.isChecked
      ? (row.itemId ? affiliateUrlMap.guideById.get(row.itemId) : undefined) ??
        affiliateUrlMap.guideByName.get(itemName.trim()) ??
        null
      : null;
    const resolvedCatalogItemId =
      row.itemId ?? affiliateUrlMap.catalogIdByName.get(itemName.trim()) ?? null;
    const resolvedCountry = !row.isChecked
      ? resolveCountryLinkForItem({
          itemId: resolvedCatalogItemId,
          itemName,
          location: journey?.location ?? "",
          countryLinks: liveCatalog?.countryLinks ?? [],
          affiliatesById: affiliateUrlMap.affiliatesById,
          defaultAffiliateUrl: defaultAffInfo?.url ?? null,
          defaultButtonText: defaultAffInfo?.buttonText || "推薦",
          defaultGuideUrl: defaultGuide,
        })
      : null;
    const affiliateUrl = resolvedCountry?.affiliateUrl ?? null;
    const affiliateBadgeText = resolvedCountry?.buttonText || "推薦";
    const itemGuideUrl =
      resolvedCountry && resolvedCountry.matchedScope !== "default" && resolvedCountry.guideUrl
        ? resolvedCountry.guideUrl
        : resolvedCountry?.guideUrl ?? guideBlogUrl ?? null;
    const guideBadgeText =
      resolvedCountry && resolvedCountry.matchedScope !== "default" && resolvedCountry.guideUrl
        ? "看介紹"
        : guideBlogUrl && !resolvedCountry?.guideUrl
          ? matchedGuide?.ctaLabel || "看實測攻略"
          : "看介紹";
    const clickCountryTag = resolvedCountry?.countryCode || journeyCountryLabel;
    return (
      <li key={row.id} className={`pack-item ${row.isChecked ? "is-checked" : ""}`}>
        <div className="flex items-start justify-between gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
            <input
              type="checkbox"
              data-testid="packed-toggle"
              className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded accent-[var(--accent)]"
              checked={row.isChecked}
              disabled={sealed || writeBlocked}
              onChange={() => {
                const willCheck = !row.isChecked;
                const result = store.toggleItem(row.id);
                if (!result.ok) {
                  setError(result.reason);
                  return;
                }
                if (willCheck) playCheckSound();
              }}
            />
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="pack-item-name text-sm font-bold text-[var(--ink)]">
                  {itemName}
                </span>
                {qty > 1 ? (
                  <button
                    type="button"
                    disabled={sealed || writeBlocked}
                    aria-label="調整數量"
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setQtyEditingId(qtyOpen ? null : row.id);
                      setOpenMenuId(null);
                    }}
                    className="tabular rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[#cde8dc] disabled:opacity-60"
                  >
                    ×{qty}
                  </button>
                ) : null}
                {(row.tags ?? []).map((tagId) => {
                  if (tagId === ESSENTIAL_LOCK_TAG) {
                    return (
                      <button
                        key={tagId}
                        type="button"
                        onClick={(event) => {
                          event.preventDefault();
                          event.stopPropagation();
                          showToast("當地買不到的必帶證件或入境憑證，移出前會二次確認防誤刪");
                        }}
                        className="inline-flex shrink-0 items-center gap-0.5 rounded-full bg-[var(--gold-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-gold)]"
                      >
                        <IconLock size={9} />
                        <span>必帶</span>
                      </button>
                    );
                  }
                  const tag = SAFETY_TAGS[tagId];
                  return (
                    <button
                      key={tagId}
                      type="button"
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (tag) setSafetyModalTag(tag);
                      }}
                      className={`tag-chip ${tag?.forbidChecked ? "is-danger" : ""}`}
                    >
                      {tag?.label ?? tagId}
                    </button>
                  );
                })}
              </span>
              {row.note ? (
                <span className="mt-0.5 block text-xs font-medium text-[var(--ink-soft)]">{row.note}</span>
              ) : null}
              {viewMode === "all" && bag ? (
                <span className="mt-1 inline-flex items-center gap-1 rounded-md bg-[var(--paper-subtle)] px-1.5 py-0.5 text-[10.5px] font-bold text-[var(--ink-soft)]">
                  {bag.name}
                </span>
              ) : null}
            </span>
          </label>

          <div className="flex shrink-0 items-center gap-1.5">
            {affiliateUrl ? (
              <a
                href={affiliateUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-testid="item-affiliate-link"
                onClick={(event) => {
                  event.stopPropagation();
                  trackGuideClick({
                    slot: "area_a",
                    targetUrl: affiliateUrl,
                    label: `${itemName}｜${affiliateBadgeText}`,
                    country: clickCountryTag,
                    topic: "item_affiliate",
                  });
                }}
                className="inline-flex shrink-0 items-center rounded-full border border-[#cfe3d9] bg-[var(--accent-soft)]/70 px-2.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft)]"
              >
                {affiliateBadgeText} ↗
              </a>
            ) : null}
            {itemGuideUrl ? (
              itemGuideUrl.startsWith("/") ? (
                <Link
                  href={itemGuideUrl}
                  data-testid="item-guide-link"
                  onClick={(event) => {
                    event.stopPropagation();
                    trackGuideClick({
                      slot: "area_a",
                      targetUrl: itemGuideUrl,
                      label: matchedGuide?.title || `${itemName}｜${guideBadgeText}`,
                      country: clickCountryTag,
                      topic: matchedGuide?.topic || "item_guide",
                    });
                  }}
                  className="inline-flex shrink-0 items-center rounded-full border border-[#cfe0ee] bg-[#f3f8fc] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1B5E99] transition hover:bg-[#e5f0fa]"
                >
                  {guideBadgeText} →
                </Link>
              ) : (
                <a
                  href={itemGuideUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="item-guide-link"
                  onClick={(event) => {
                    event.stopPropagation();
                    trackGuideClick({
                      slot: "area_a",
                      targetUrl: itemGuideUrl,
                      label: matchedGuide?.title || `${itemName}｜${guideBadgeText}`,
                      country: clickCountryTag,
                      topic: matchedGuide?.topic || "item_guide",
                    });
                  }}
                  className="inline-flex shrink-0 items-center rounded-full border border-[#cfe0ee] bg-[#f3f8fc] px-2.5 py-0.5 text-[11px] font-extrabold text-[#1B5E99] transition hover:bg-[#e5f0fa]"
                >
                  {guideBadgeText} ↗
                </a>
              )
            ) : null}
            {!sealed && !writeBlocked ? (
              <button
                type="button"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--ink-muted)] transition hover:bg-[var(--paper-subtle)] hover:text-[var(--ink)]"
                aria-label="更多操作"
                aria-expanded={menuOpen}
                onClick={() => {
                  setOpenMenuId(menuOpen ? null : row.id);
                  setMovingId(null);
                }}
              >
                <IconMore size={16} />
              </button>
            ) : null}
          </div>
        </div>

        {/* 點擊 ⋯ 才展開乾淨操作列，不再每列佔空間 */}
        {menuOpen && !sealed ? (
          <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-7">
            <button
              type="button"
              className="pack-icon-btn"
              onClick={() => {
                setQtyEditingId(qtyOpen ? null : row.id);
                setOpenMenuId(null);
              }}
            >
              <span className="tabular font-extrabold">×{qty}</span>
              <span>數量</span>
            </button>
            <button
              type="button"
              className="pack-icon-btn"
              onClick={() => {
                setNoteEditingId(row.id);
                setNoteDraft(row.note);
                setOpenMenuId(null);
              }}
            >
              <IconEdit size={13} />
              <span>備註</span>
            </button>
            <button
              type="button"
              className="pack-icon-btn"
              onClick={() => {
                setMovingId(movingId === row.id ? null : row.id);
                setOpenMenuId(null);
              }}
            >
              <IconSwap size={13} />
              <span>換包</span>
            </button>
            <button
              type="button"
              className="pack-icon-btn danger"
              onClick={() => handleRemoveItem(row)}
            >
              <IconTrash size={13} />
              <span>移出</span>
            </button>
          </div>
        ) : null}

        {qtyOpen && !sealed && !writeBlocked ? (
          <div className="mt-2 flex items-center justify-between rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2 pl-7">
            <span className="text-xs font-bold text-[var(--ink-soft)]">攜帶數量</span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="減少數量"
                disabled={qty <= 1}
                onClick={() => {
                  const result = store.updateItemQuantity(row.id, qty - 1);
                  if (!result.ok) setError(result.reason);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] transition hover:border-[var(--accent)] disabled:opacity-40"
              >
                −
              </button>
              <span className="tabular min-w-[26px] text-center text-sm font-black text-[var(--ink)]">
                {qty}
              </span>
              <button
                type="button"
                aria-label="增加數量"
                disabled={qty >= 99}
                onClick={() => {
                  const result = store.updateItemQuantity(row.id, qty + 1);
                  if (!result.ok) setError(result.reason);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-full border border-[var(--line)] bg-white text-sm font-black text-[var(--ink)] transition hover:border-[var(--accent)] disabled:opacity-40"
              >
                ＋
              </button>
              <button
                type="button"
                className="ml-1 text-xs font-bold text-[var(--accent)] hover:underline"
                onClick={() => setQtyEditingId(null)}
              >
                完成
              </button>
            </div>
          </div>
        ) : null}

        {noteEditingId === row.id ? (
          <form
            className="mt-2 flex flex-col gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] p-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              const result = store.updateItemNote(row.id, noteDraft);
              setError(result.ok ? "" : result.reason);
              if (result.ok) {
                setNoteEditingId(null);
                showToast("已更新備註");
              }
            }}
          >
            <label className="wire-field">
              備註說明
              <textarea value={noteDraft} onChange={(event) => setNoteDraft(event.target.value)} rows={2} />
            </label>
            <div className="flex gap-2">
              <button type="button" className="wire-btn flex-1 !min-h-[38px]" onClick={() => setNoteEditingId(null)}>
                取消
              </button>
              <button type="submit" className="wire-btn wire-btn-primary flex-1 !min-h-[38px]">
                儲存
              </button>
            </div>
          </form>
        ) : null}

        {movingId === row.id ? (
          <div className="mt-2">
            {(() => {
              const catalogEntry = row.itemId
                ? liveCatalog?.items.find((entry) => entry.id === row.itemId)
                : liveCatalog?.items.find((entry) => entry.name.trim() === itemName.trim());
              const prefs: BagPref[] = resolveItemBagPrefs(itemName, row.categoryId, row.itemId);
              const tags = Array.from(
                new Set([...(row.tags ?? []), ...(catalogEntry?.tags ?? [])]),
              );
              const allowedBags = bags.filter((candidate) =>
                isBagAllowedForPrefs(
                  candidate.type,
                  prefs,
                  candidate.type === "suitcase" && candidate.name.includes("登機")
                    ? "carryon"
                    : undefined,
                  tags,
                ),
              );
              const hasOtherTarget = allowedBags.some((candidate) => candidate.id !== row.bagId);
              return hasOtherTarget ? (
                <BagPicker
                  bags={allowedBags}
                  onPick={(bagId) => {
                    const targetBag = bags.find((b) => b.id === bagId);
                    if (
                      targetBag &&
                      prefs &&
                      !isBagAllowedForPrefs(
                        targetBag.type,
                        prefs,
                        targetBag.type === "suitcase" && targetBag.name.includes("登機")
                          ? "carryon"
                          : undefined,
                        tags,
                      )
                    ) {
                      setError(`「${itemName}」不可放入「${targetBag.name}」`);
                      return;
                    }
                    const result = store.moveItem(row.id, bagId);
                    setError(result.ok ? "" : result.reason);
                    if (result.ok) {
                      setMovingId(null);
                      showToast(`已移至「${targetBag?.name ?? ""}」`);
                    }
                  }}
                />
              ) : (
                <p className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-xs font-semibold text-[var(--ink-soft)]">
                  「{itemName}」依規定僅能放入目前對應的包款，沒有其他可移動的目標包包。
                </p>
              );
            })()}
            <button
              type="button"
              className="mt-1.5 text-xs font-bold text-[var(--ink-soft)]"
              onClick={() => setMovingId(null)}
            >
              保持原包包
            </button>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              className="icon-btn shrink-0"
              aria-label="回主頁"
              title="回主頁"
            >
              <IconChevronLeft size={19} />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-black leading-tight text-[var(--ink)]">
                {journey.name}
              </h1>
              <p className="tabular truncate text-xs font-semibold text-[var(--ink-soft)]">
                {journey.location} · {journey.days} 天
                {!owner ? " · 共用清單" : ""}
              </p>
            </div>
          </div>

          <div ref={headerActionsRef} className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              data-testid="journey-tour-open"
              className="inline-flex h-9 items-center rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 text-xs font-extrabold text-[var(--ink-soft)] transition hover:border-[var(--accent)] hover:bg-white hover:text-[var(--ink)]"
              onClick={() => {
                setTourStepIndex(0);
                setTourOpen(true);
              }}
            >
              說明
            </button>
            <button
              type="button"
              data-testid="share-open"
              className="icon-btn"
              aria-label="分享與匯出清單"
              title="分享與匯出清單"
              onClick={() => setShareOpen(true)}
            >
              <IconShare size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="旅程設定"
              title="旅程設定與管理"
              onClick={() => setSettingsOpen(true)}
            >
              <IconSettings size={17} />
            </button>
          </div>
        </header>
      }
    >
      <main className="workspace-grid pb-20">
        {/* 左欄（手機在上，桌機固定左側）：總進度、天氣、安檢警告與包包快速動作 */}
        <aside className="workspace-aside flex flex-col gap-3">
          {isCollaborative && editLock.status === "acquiring" ? (
            <p className="wire-card text-xs font-semibold text-[var(--ink-soft)]">正在取得雲端編輯權…</p>
          ) : null}
          {isCollaborative && editLock.status === "blocked" ? (
            <p role="status" className="warning-banner text-xs font-bold leading-5">
              {editLock.reason ?? "其他人正在編輯這份清單"}。目前為唯讀檢視；對方離開後會自動重新取得編輯權。
            </p>
          ) : null}
          <ErrorText>{error}</ErrorText>

          {/* 總打包進度 + 內嵌 5B 當地天氣預報 */}
          <section ref={progressCardRef} className="wire-card flex flex-col gap-3" aria-label="打包進度">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-[var(--ink-soft)]">總打包進度</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <span className="tabular rounded-full bg-[var(--paper)] px-2.5 py-0.5 text-[11.5px] font-bold text-[var(--ink)]">
                    已收 {checkedCount} / {rows.length} 項
                    {remainingCount > 0 ? (
                      <span className="ml-1 font-semibold text-[var(--ink-soft)]">（還剩 {remainingCount} 項）</span>
                    ) : (
                      <span className="ml-1 font-bold text-[var(--accent)]">（全部收完）</span>
                    )}
                  </span>
                  <span className="tabular rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 text-[11.5px] font-extrabold text-[var(--accent-strong)]">
                    已完成 {sealedCount} / {bags.length} 包
                  </span>
                </div>
              </div>
              <span className="tabular shrink-0 text-2xl font-black text-[var(--accent)]">{totalProgress}%</span>
            </div>

            <div className="progress-track" aria-hidden="true">
              <div className="progress-fill" style={{ width: `${totalProgress}%` }} />
            </div>

            {allDone ? (
              <div className="flex items-center gap-3 rounded-xl bg-[var(--accent-soft)] p-2.5">
                <IllustrationPackedDone size={38} />
                <div>
                  <p className="text-xs font-black text-[var(--accent-strong)]">全數收拾完成！</p>
                  <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                    確認無安檢警告即可封箱出發，祝旅途愉快。
                  </p>
                </div>
              </div>
            ) : null}

            {/* 內嵌精簡當地天氣（出發前 16 天自動切換真實預報） */}
            <WeatherHint
              city={journey.location}
              location={journey.location}
              startDate={journey.startDate}
              days={journey.days}
              compact
            />
          </section>

          {/* 每日行程重點（預設收合，僅由行程匯入產生時顯示） */}
          <ItinerarySummaryCard itinerary={journey.itinerary} />

          {/* 託運安檢警告（可點擊查看民航局 2026 規定詳情） */}
          {warnings.length > 0 ? (
            <section className="warning-banner flex flex-col gap-1.5" role="alert">
              <div className="flex items-center gap-1.5 text-sm font-black">
                <IconAlert size={17} />
                <span>託運安檢提醒</span>
              </div>
              {warnings.map((warning) => (
                <div key={warning.bagId} className="text-xs leading-5">
                  「<strong>{warning.bagName}</strong>」裡有不可託運的物品：
                  <span className="ml-1 inline-flex flex-wrap gap-1">
                    {warning.itemTags.map((tagId) => {
                      const tag = SAFETY_TAGS[tagId];
                      return (
                        <button
                          key={tagId}
                          type="button"
                          onClick={() => tag && setSafetyModalTag(tag)}
                          className="underline font-extrabold"
                        >
                          {tag?.title ?? tagId}
                        </button>
                      );
                    })}
                  </span>
                </div>
              ))}
            </section>
          ) : null}

          {/* 緊湊分區包包總覽 ＋ 單一「＋」新增小正方格 */}
          {(() => {
            const checkedZoneBags = bags.filter(
              (b) => b.type !== "digital_docs" && zoneOfBagType(b.type) === "checked",
            );
            const carryonZoneBags = bags.filter(
              (b) => b.type !== "digital_docs" && zoneOfBagType(b.type) !== "checked",
            );
            const digitalZoneBags = bags.filter((b) => b.type === "digital_docs");
            const zoneSections = [
              { id: "checked", label: "大型託運", list: checkedZoneBags },
              { id: "carryon", label: "小型隨身", list: carryonZoneBags },
              { id: "digital", label: "電子檔", list: digitalZoneBags },
            ].filter((sec) => sec.list.length > 0 || sec.id !== "digital");

            function focusBagCard(targetBagId: string) {
              setViewMode("bags");
              setExpandedBagIds((prev) => ({ ...prev, [targetBagId]: true }));
              window.setTimeout(() => {
                document
                  .getElementById(`bag-${targetBagId}`)
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }, 50);
            }

            return (
              <section
                aria-label="包包分區總覽"
                className="flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-white p-2.5 shadow-sm"
              >
                {zoneSections.map((sec, secIdx) => (
                  <div key={sec.id} className="flex flex-col gap-1">
                    <span className="px-0.5 text-[10.5px] font-extrabold tracking-wide text-[var(--ink-soft)]">
                      {sec.label}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[var(--line-soft)] bg-[#f9fbf9] p-1.5">
                      {sec.list.map((bag) => {
                        const allBagRows = rows.filter((r) => r.bagId === bag.id);
                        const childDone = bags
                          .filter((c) => c.parentBagId === bag.id && c.packedIntoParent)
                          .length;
                        const childTotal = bags.filter((c) => c.parentBagId === bag.id).length;
                        const done = allBagRows.filter((r) => r.isChecked).length + childDone;
                        const total = allBagRows.length + childTotal;
                        return (
                          <button
                            key={bag.id}
                            type="button"
                            onClick={() => focusBagCard(bag.id)}
                            className="inline-flex min-h-[38px] max-w-full items-center gap-1.5 rounded-xl border border-[var(--line)] bg-white px-2 py-1 text-left shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:border-[var(--accent)]"
                          >
                            <BagGlyph type={bag.type} color={bag.color} size={18} />
                            <span className="max-w-[92px] truncate text-xs font-extrabold text-[var(--ink)]">
                              {bag.name}
                            </span>
                            <span className="tabular text-[10px] font-bold text-[var(--ink-muted)]">
                              {done}/{total}
                            </span>
                          </button>
                        );
                      })}
                      <button
                        ref={secIdx === 0 ? addBagBtnRef : undefined}
                        type="button"
                        disabled={writeBlocked}
                        aria-label={sec.id === "digital" ? "新增電子檔" : `新增${sec.label}包包`}
                        title={sec.id === "digital" ? "新增電子檔" : `新增${sec.label}包包`}
                        onClick={() => {
                          if (sec.id === "digital" && sec.list[0]) {
                            setAddingBagId(sec.list[0].id);
                            setAddSearch("");
                            setAddCategoryFilter("all");
                            return;
                          }
                          openCreateBagSheet(sec.id === "carryon" ? "backpack" : "suitcase");
                        }}
                        className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg border border-dashed border-[var(--accent)]/60 bg-[var(--accent-soft)]/60 text-[var(--accent-strong)] transition hover:bg-[var(--accent-soft)] disabled:opacity-45"
                      >
                        <IconPlus size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </section>
            );
          })()}
        </aside>

        {/* 右欄（主清單工作區） */}
        <section className="flex flex-col gap-3">
          {/* 黏性篩選列：檢視模式 + 搜尋 + 只看未收拾 */}
          <div className="sticky top-0 z-10 -mx-1 rounded-2xl border border-[var(--line)] bg-white/95 p-2.5 shadow-sm backdrop-blur-md">
            <div className="pack-tabs" role="tablist" aria-label="檢視方式">
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "bags"}
                className={viewMode === "bags" ? "is-active" : undefined}
                onClick={() => setViewMode("bags")}
              >
                包包細項（{bags.length}）
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "all"}
                className={viewMode === "all" ? "is-active" : undefined}
                onClick={() => setViewMode("all")}
              >
                全部物品（{rows.length}）
              </button>
            </div>

            <div className="mt-2 flex items-center gap-2">
              <label className="flex flex-1 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5">
                <span className="text-[var(--ink-soft)]">
                  <IconSearch size={15} />
                </span>
                <input
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="搜尋物品、包包或備註…"
                  className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
                />
              </label>

              <button
                type="button"
                aria-pressed={onlyUnchecked}
                onClick={() => setOnlyUnchecked((prev) => !prev)}
                className={`shrink-0 rounded-xl border px-3 py-2 text-xs font-extrabold transition ${
                  onlyUnchecked
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : "border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
                }`}
              >
                只看未收拾
              </button>
            </div>
            {query.trim() || onlyUnchecked ? (
              <p className="mt-1.5 text-[11px] font-bold text-[var(--ink-soft)]">
                篩選結果：共 {filteredRows.length} 項
              </p>
            ) : null}
          </div>

          {/* 依包包檢視 */}
          {viewMode === "bags" ? (
            <div className="flex flex-col gap-3">
              {bags.map((bag, bagIdx) => {
                const allBagRows = rows.filter((row) => row.bagId === bag.id);
                const bagRows = filteredRows.filter((row) => row.bagId === bag.id);
                const childBags = bags.filter((candidate) => candidate.parentBagId === bag.id);
                const parentBag = bag.parentBagId
                  ? bags.find((candidate) => candidate.id === bag.parentBagId) ?? null
                  : null;
                const childDoneCount = childBags.filter((child) => child.packedIntoParent).length;
                const bagDone = allBagRows.filter((row) => row.isChecked).length + childDoneCount;
                const bagSafetyHints = computeBagSafetyHints(
                  bag.type,
                  allBagRows.map((row) => {
                    const itemName = journeyItemName(store.state, row);
                    const catalogEntry = row.itemId
                      ? liveCatalog?.items.find((entry) => entry.id === row.itemId)
                      : liveCatalog?.items.find((entry) => entry.name.trim() === itemName.trim());
                    return {
                      name: itemName,
                      tags: Array.from(new Set([...(row.tags ?? []), ...(catalogEntry?.tags ?? [])])),
                    };
                  }),
                  bag.type === "suitcase" && bag.name.includes("登機") ? "carryon" : undefined,
                );
                const bagTotal = allBagRows.length + childBags.length;
                const bagProgress = bagTotal === 0 ? 0 : Math.round((bagDone / bagTotal) * 100);
                const sealedExpanded = expandedSealedBagIds.has(bag.id);
                const isDigitalBag = bag.type === "digital_docs";
                const visibleChildBags = childBags.filter((child) => {
                  if (onlyUnchecked && child.packedIntoParent) return false;
                  if (query && !child.name.toLowerCase().includes(query.toLowerCase())) return false;
                  return true;
                });

                const hasActiveFilter = Boolean(query.trim() || onlyUnchecked);
                const bagExpanded =
                  hasActiveFilter && bagRows.length > 0
                    ? true
                    : Boolean(expandedBagIds[bag.id]);

                return (
                  <section
                    key={bag.id}
                    ref={bagIdx === 0 ? firstBagCardRef : undefined}
                    id={`bag-${bag.id}`}
                    className={`pack-bag-card scroll-mt-24 ${bag.sealed ? "bag-sealed" : ""}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        aria-expanded={bagExpanded}
                        onClick={() =>
                          setExpandedBagIds((prev) => ({
                            ...prev,
                            [bag.id]: !bagExpanded,
                          }))
                        }
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--line-soft)] bg-[var(--paper)]">
                          <BagGlyph type={bag.type} color={bag.color} size={28} />
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h2 className="truncate text-[15px] font-black text-[var(--ink)]">{bag.name}</h2>
                            {parentBag ? (
                              <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                                放進「{parentBag.name}」
                              </span>
                            ) : null}
                          </div>
                          <p className="tabular text-xs font-semibold text-[var(--ink-soft)]">
                            {bagLabel(bag.type)} · {bagDone}/{bagTotal}（{bagProgress}%）
                          </p>
                        </div>
                      </button>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span className={`seal-badge ${bag.sealed ? "sealed" : "unsealed"}`}>
                          {isDigitalBag
                            ? bag.sealed
                              ? "已備妥"
                              : "待備妥"
                            : bag.sealed
                              ? "已封箱"
                              : "未封箱"}
                        </span>
                        {!writeBlocked ? (
                          <button
                            type="button"
                            className="icon-btn !h-7 !w-7 !rounded-lg"
                            aria-label={`編輯${bag.name}`}
                            title="編輯或刪除包包"
                            onClick={() => openEditBagSheet(bag)}
                          >
                            <IconEdit size={13} />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          aria-label={bagExpanded ? `收合${bag.name}` : `展開${bag.name}`}
                          aria-expanded={bagExpanded}
                          onClick={() =>
                            setExpandedBagIds((prev) => ({
                              ...prev,
                              [bag.id]: !bagExpanded,
                            }))
                          }
                          className="icon-btn !h-7 !w-7 !rounded-lg"
                        >
                          <IconChevronDown
                            size={14}
                            className={`transition-transform ${bagExpanded ? "rotate-180" : ""}`}
                          />
                        </button>
                      </div>
                    </div>

                    <div className="progress-track mt-2.5" aria-hidden="true">
                      <div className="progress-fill" style={{ width: `${bagProgress}%` }} />
                    </div>
                    {bagExpanded ? (
                      <>
                    {bagSafetyHints.length > 0 ? (
                      <div className="mt-2.5 flex flex-col gap-1.5">
                        {bagSafetyHints.map((hint) => (
                          <p
                            key={hint.id}
                            className={`rounded-xl px-3 py-2 text-[11px] font-semibold leading-5 ${
                              hint.tone === "warn"
                                ? "border border-[#f2c4bd] bg-[#fff5f3] text-[#a33327]"
                                : "border border-[#cde2f5] bg-[#f4f8fc] text-[#1B5E99]"
                            }`}
                          >
                            {hint.message}
                          </p>
                        ))}
                      </div>
                    ) : null}

                    {!bag.sealed && bag.name.includes("推車") ? (
                      <details className="mt-2.5 rounded-xl border border-[#e8d9b8] bg-[var(--gold-soft)]/60 px-3 py-2 text-xs">
                        <summary className="cursor-pointer font-extrabold text-[var(--accent-gold)]">
                          推車搭機小提醒（點此展開 5 項注意）
                        </summary>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-[11.5px] leading-5 text-[var(--ink)]">
                          <li>報到櫃檯先告知「機邊託運（Gate Check）」並領取推車專屬行李條。</li>
                          <li>登機推車若要手提上機，多數航空須裝進專屬收納袋並符合尺寸限制。</li>
                          <li>夾式推車電風扇等含鋰電池配件，託運前務必拆下改放隨身包登機。</li>
                          <li>杯架、掛鉤、雨罩先拆下收進拉鍊袋，推車本體建議套保護袋並綁顯眼名牌。</li>
                          <li>登機口交給地勤前，順口確認落地是在空橋門口領取還是行李轉盤領取。</li>
                        </ul>
                      </details>
                    ) : null}

                    {!bag.sealed ? (
                      bagRows.length > 0 || visibleChildBags.length > 0 ? (
                        <ul className="pack-item-list">
                          {visibleChildBags.map((child) => {
                            const childRows = rows.filter((row) => row.bagId === child.id);
                            const childDone = childRows.filter((row) => row.isChecked).length;
                            const childReady = childRows.every((row) => row.isChecked);
                            const checked = Boolean(child.packedIntoParent) && childReady;
                            return (
                              <li
                                key={`child-bag-${child.id}`}
                                className={`pack-item-row ${checked ? "is-checked" : ""}`}
                              >
                                <div className="flex items-center gap-2.5">
                                  <button
                                    type="button"
                                    role="checkbox"
                                    aria-checked={checked}
                                    disabled={writeBlocked || !childReady}
                                    data-testid={`pack-child-bag-${child.id}`}
                                    aria-label={`把「${child.name}」放進「${bag.name}」`}
                                    onClick={() => {
                                      const willCheck = !checked;
                                      const result = store.packChildBag(child.id, willCheck);
                                      if (!result.ok) {
                                        showToast(result.reason);
                                        return;
                                      }
                                      if (willCheck) playCheckSound();
                                    }}
                                    className={`pack-check ${checked ? "checked" : ""} ${
                                      !childReady ? "opacity-40 cursor-not-allowed" : ""
                                    }`}
                                  >
                                    {checked ? <IconCheck size={13} /> : !childReady ? <IconLock size={11} /> : null}
                                  </button>
                                  <BagGlyph type={child.type} color={child.color} size={22} />
                                  <div className="min-w-0 flex-1">
                                    <p className={`pack-item-name ${checked ? "line-through opacity-60" : ""}`}>
                                      {child.name}
                                    </p>
                                    <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                                      {childReady
                                        ? checked
                                          ? "已打包完畢並放進此包"
                                          : "包中包已打包完畢，可打勾放入"
                                        : `尚未打包完畢（${childDone}/${childRows.length}），打包完才能打勾`}
                                    </p>
                                  </div>
                                  {!childReady ? (
                                    <button
                                      type="button"
                                      className="shrink-0 rounded-full border border-[var(--line)] bg-[var(--paper)] px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent)] hover:border-[var(--accent)]"
                                      onClick={() => {
                                        document
                                          .getElementById(`bag-${child.id}`)
                                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                                      }}
                                    >
                                      去打包
                                    </button>
                                  ) : null}
                                </div>
                              </li>
                            );
                          })}
                          {bagRows.map((row) => renderItemRow(row, bag))}
                        </ul>
                      ) : (
                        <p className="mt-3 rounded-xl bg-[var(--paper)] py-3 text-center text-xs font-semibold text-[var(--ink-muted)]">
                          {onlyUnchecked && bagTotal > 0
                            ? "這個包包的物品都已收拾完畢！"
                            : query
                              ? "這個包包裡沒有符合搜尋的物品"
                              : "尚未放入任何物品"}
                        </p>
                      )
                    ) : (
                      <div className="mt-3 flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2 rounded-xl bg-[var(--accent-soft)]/60 px-3 py-2">
                          <p className="text-xs font-bold text-[var(--accent-strong)]">
                            {isDigitalBag
                              ? `已確認全數存妥（共 ${bagTotal} 項）`
                              : `已封箱鎖定（共 ${bagTotal} 項）`}
                          </p>
                          {bagTotal > 0 ? (
                            <button
                              type="button"
                              data-testid={`toggle-sealed-preview-${bag.id}`}
                              aria-expanded={sealedExpanded}
                              onClick={() => toggleSealedPreview(bag.id)}
                              className="shrink-0 rounded-full border border-[var(--accent)]/30 bg-white px-2.5 py-1 text-[11px] font-extrabold text-[var(--accent-strong)] transition hover:border-[var(--accent)]"
                            >
                              {sealedExpanded ? "收合清單 ▲" : "檢視內部清單 ▾"}
                            </button>
                          ) : null}
                        </div>

                        {sealedExpanded ? (
                          <ul className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2 text-xs">
                            {childBags.map((child) => (
                              <li
                                key={`sealed-child-${child.id}`}
                                className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] py-1.5 last:border-b-0"
                              >
                                <span className="flex items-center gap-1.5 font-bold text-[var(--ink)]">
                                  <BagGlyph type={child.type} color={child.color} size={16} />
                                  <span>{child.name}</span>
                                  <span className="rounded-full bg-white px-1.5 py-0.5 text-[10px] font-bold text-[var(--ink-soft)]">
                                    包中包
                                  </span>
                                </span>
                                <span className="text-[11px] font-bold text-[var(--accent)]">
                                  {child.packedIntoParent ? "已放入" : "未打勾"}
                                </span>
                              </li>
                            ))}
                            {allBagRows.map((row) => {
                              const qty = row.quantity && row.quantity > 1 ? row.quantity : 1;
                              return (
                                <li
                                  key={`sealed-row-${row.id}`}
                                  className="flex items-center justify-between gap-2 border-b border-[var(--line-soft)] py-1.5 last:border-b-0"
                                >
                                  <span className="min-w-0 flex-1 truncate font-semibold text-[var(--ink)]">
                                    {journeyItemName(store.state, row)}
                                    {qty > 1 ? (
                                      <span className="ml-1.5 rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                                        ×{qty}
                                      </span>
                                    ) : null}
                                  </span>
                                  <span
                                    className={`shrink-0 text-[11px] font-bold ${
                                      row.isChecked ? "text-[var(--accent)]" : "text-[var(--ink-muted)]"
                                    }`}
                                  >
                                    {row.isChecked ? "已收" : "未勾"}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                        ) : null}
                      </div>
                    )}

                    {/* B 區：電子檔卡片內精簡呈現該國行前攻略（台灣國內自動隱藏） */}
                    {isDigitalBag ? (
                      <EsimSlimCard
                        recommendation={digitalGuide}
                        countryLabel={journeyCountryLabel}
                      />
                    ) : null}

                    {(() => {
                      const bagAllPacked = bagTotal > 0 && bagDone === bagTotal;
                      return (
                        <div className="mt-3.5 flex gap-2 border-t border-[var(--line-soft)] pt-3">
                          {!bag.sealed ? (
                            <button
                              type="button"
                              disabled={writeBlocked}
                              data-testid="add-item"
                              className={`wire-btn flex-1 !min-h-[40px] !text-xs ${
                                bagAllPacked ? "" : "wire-btn-primary"
                              }`}
                              onClick={() => {
                                setAddingBagId(bag.id);
                                setAddSearch("");
                                setAddCategoryFilter("all");
                              }}
                            >
                              <IconPlus size={14} />
                              <span>{isDigitalBag ? "新增電子檔" : "塞入新物品"}</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={writeBlocked}
                            className={`wire-btn flex-1 !min-h-[40px] !text-xs ${
                              !bag.sealed && bagAllPacked ? "wire-btn-primary" : ""
                            }`}
                            onClick={() => handleSealClick(bag, allBagRows)}
                          >
                            {bag.sealed ? <IconUnlock size={14} /> : <IconLock size={14} />}
                            <span>
                              {isDigitalBag
                                ? bag.sealed
                                  ? "重新編輯"
                                  : "確認全數存妥"
                                : bag.sealed
                                  ? "開箱調整"
                                  : bagAllPacked
                                    ? "完成！一鍵封箱"
                                    : "一鍵封箱"}
                            </span>
                          </button>
                        </div>
                      );
                    })()}
                      </>
                    ) : null}
                  </section>
                );
              })}

              {/* 離家檢查：固定顯示在最底下，單純讓用戶瀏覽或自由打勾，不影響行李進度 */}
              <HomeDepartureCard
                journeyId={journey.id}
                onOpenCalendarReminder={() => {
                  setReminderDate(journey.startDate || todayISO());
                  setReminderTime("07:00");
                  setReminderOpen(true);
                }}
              />
            </div>
          ) : (
            <section className="pack-bag-card">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-black text-[var(--ink)]">
                  {onlyUnchecked ? "尚未收拾的物品" : "全部物品"}
                </h2>
                <span className="tabular text-xs font-bold text-[var(--ink-soft)]">
                  {filteredRows.length} 項
                </span>
              </div>
              {filteredRows.length > 0 ? (
                <ul className="pack-item-list">
                  {filteredRows.map((row) =>
                    renderItemRow(
                      row,
                      bags.find((bag) => bag.id === row.bagId),
                    ),
                  )}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl bg-[var(--paper)] py-5 text-center text-xs font-semibold text-[var(--ink-muted)]">
                  {onlyUnchecked ? "太棒了！目前沒有未收拾的物品。" : "沒有符合搜尋的物品。"}
                </p>
              )}
            </section>
          )}
        </section>
      </main>

      {/* ============ Bottom Sheet 1：搜尋與新增物品（單層順滑＋搜尋自訂合一） ============ */}
      <BottomSheet
        open={Boolean(addingBagId)}
        title={`加入物品至「${bags.find((b) => b.id === addingBagId)?.name ?? ""}」`}
        onClose={() => {
          setAddingBagId(null);
          setAddSearch("");
          setAddCategoryFilter("all");
        }}
      >
        {(() => {
          const trimmedSearch = addSearch.trim();
          const hasExactCatalogMatch =
            Boolean(trimmedSearch) &&
            catalogItems.some(
              (item) =>
                item.isActive &&
                item.name.trim().toLowerCase() === trimmedSearch.toLowerCase(),
            );
          const visibleCategories = catalogCategories.filter((cat) =>
            catalogItems.some((item) => item.isActive && item.categoryId === cat.id),
          );
          const activeFilterCategories =
            trimmedSearch || addCategoryFilter === "all"
              ? visibleCategories
              : visibleCategories.filter((cat) => cat.id === addCategoryFilter);

          const addingBag = bags.find((b) => b.id === addingBagId) ?? null;
          const matchedSections = activeFilterCategories
            .map((category) => ({
              category,
              items: catalogItems.filter((item) => {
                if (item.categoryId !== category.id || !item.isActive) return false;
                if (trimmedSearch && !matchesItemQuery(trimmedSearch, item.name, item.description ?? "")) {
                  return false;
                }
                if (addingBag) {
                  const liveEntry = liveCatalog?.items.find((entry) => entry.id === item.id);
                  const prefs = resolveItemBagPrefs(item.name, item.categoryId, item.id);
                  const tags = liveEntry?.tags;
                  if (
                    prefs &&
                    !isBagAllowedForPrefs(
                      addingBag.type,
                      prefs,
                      addingBag.type === "suitcase" && addingBag.name.includes("登機")
                        ? "carryon"
                        : undefined,
                      tags,
                    )
                  ) {
                    return false;
                  }
                }
                return true;
              }),
            }))
            .filter((section) => section.items.length > 0);

          return (
            <div className="flex flex-col gap-3">
              {/* 1. 單一萬用搜尋＋新增輸入框 */}
              <div className="sticky top-0 z-10 -mx-1 bg-white/95 px-1 pb-1 backdrop-blur-sm">
                <label className="flex items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 py-2.5 focus-within:border-[var(--accent)] focus-within:bg-white">
                  <IconSearch size={15} className="shrink-0 text-[var(--ink-soft)]" />
                  <input
                    value={addSearch}
                    onChange={(event) => setAddSearch(event.target.value)}
                    placeholder="搜尋物品庫，或輸入想新增的自訂物品…"
                    className="w-full bg-transparent text-sm outline-none placeholder:text-[var(--ink-muted)]"
                  />
                  {trimmedSearch ? (
                    <button
                      type="button"
                      onClick={() => setAddSearch("")}
                      className="shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold text-[var(--ink-muted)] hover:bg-[var(--paper-subtle)] hover:text-[var(--ink)]"
                    >
                      清除
                    </button>
                  ) : null}
                </label>

                {/* 有打字且無完全同名系統物品時，浮現快速自訂加入條 */}
                {trimmedSearch && !hasExactCatalogMatch ? (
                  <form
                    className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-[var(--accent)]/35 bg-[var(--accent-soft)]/50 p-2.5"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!addingBagId || !trimmedSearch) return;
                      const targetCat =
                        addCategoryFilter !== "all" ? addCategoryFilter : customCategoryId;
                      const result = store.addItem({
                        journeyId,
                        bagId: addingBagId,
                        itemId: null,
                        customName: trimmedSearch,
                        categoryId: targetCat,
                      });
                      if (!result.ok) {
                        setError(result.reason);
                        return;
                      }
                      showToast(`已加入「${trimmedSearch}」`);
                      setAddSearch("");
                      setError("");
                    }}
                  >
                    <span className="min-w-0 flex-1 truncate text-xs font-extrabold text-[var(--accent-strong)]">
                      ＋ 新增自訂「{trimmedSearch}」
                    </span>
                    <select
                      aria-label="自訂物品分類"
                      className="min-h-[36px] rounded-lg border border-[var(--line)] bg-white px-2 text-xs font-bold text-[var(--ink)]"
                      value={addCategoryFilter !== "all" ? addCategoryFilter : customCategoryId}
                      onChange={(event) => setCustomCategoryId(event.target.value)}
                    >
                      {catalogCategories.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="submit"
                      className="wire-btn wire-btn-primary !min-h-[36px] shrink-0 !px-3.5 !py-1 !text-xs"
                    >
                      加入
                    </button>
                  </form>
                ) : null}
              </div>

              {/* 2. 搜尋空白時顯示分類快選膠囊 */}
              {!trimmedSearch ? (
                <div className="destination-picks" role="tablist" aria-label="物品分類快選">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addCategoryFilter === "all"}
                    onClick={() => setAddCategoryFilter("all")}
                    className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                      addCategoryFilter === "all"
                        ? "border-[var(--ink)] bg-[var(--ink)] text-white"
                        : "border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
                    }`}
                  >
                    全部
                  </button>
                  {visibleCategories.map((category) => {
                    const active = addCategoryFilter === category.id;
                    return (
                      <button
                        key={category.id}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => {
                          setAddCategoryFilter(category.id);
                          setCustomCategoryId(category.id);
                        }}
                        className={`inline-flex min-h-[34px] shrink-0 items-center rounded-full border px-3 py-1 text-xs font-extrabold transition ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                            : "border-[var(--line)] bg-white text-[var(--ink-soft)] hover:text-[var(--ink)]"
                        }`}
                      >
                        {category.name}
                      </button>
                    );
                  })}
                </div>
              ) : null}

              {/* 3. 子群組分段 ＋ 整齊兩欄列表（取代雜亂膠囊牆） */}
              {matchedSections.length > 0 ? (
                <div className="space-y-3">
                  {matchedSections.map(({ category, items: catItems }) => {
                    const subgroups = trimmedSearch
                      ? [{ label: "", rows: catItems }]
                      : groupBySubgroup(
                          category.id,
                          catItems,
                          (item) => item.name,
                        );
                    return (
                      <div
                        key={category.id}
                        className="rounded-xl border border-[var(--line-soft)] bg-white p-3"
                      >
                        <p className="mb-2 text-xs font-black text-[var(--ink)]">
                          {category.name}
                        </p>
                        <div className="space-y-2.5">
                          {subgroups.map((sub) => (
                            <div key={sub.label || "default"} className="space-y-1.5">
                              {sub.label ? (
                                <p className="text-[11px] font-bold text-[var(--ink-muted)]">
                                  {sub.label}
                                </p>
                              ) : null}
                              <div className="grid grid-cols-2 gap-1.5">
                                {sub.rows.map((item) => {
                                  const existingRow = rows.find((r) => r.itemId === item.id);
                                  const inThisBag = existingRow?.bagId === addingBagId;
                                  const otherBagName =
                                    existingRow && !inThisBag
                                      ? bags.find((b) => b.id === existingRow.bagId)?.name ?? "他包"
                                      : null;
                                  const exists = Boolean(existingRow);

                                  return (
                                    <button
                                      key={item.id}
                                      type="button"
                                      disabled={exists}
                                      onClick={() => {
                                        if (!addingBagId) return;
                                        const result = store.addItem({
                                          journeyId,
                                          bagId: addingBagId,
                                          itemId: item.id,
                                          customName: null,
                                          categoryId: item.categoryId,
                                        });
                                        if (!result.ok) setError(result.reason);
                                        else showToast(`已加入「${item.name}」`);
                                      }}
                                      className={`flex min-h-[40px] items-center justify-between gap-1.5 rounded-xl border px-2.5 py-1.5 text-left text-xs font-bold transition ${
                                        inThisBag
                                          ? "border-[var(--accent)]/35 bg-[var(--accent-soft)]/70 text-[var(--accent-strong)]"
                                          : otherBagName
                                            ? "border-[var(--line-soft)] bg-[var(--paper)] text-[var(--ink-muted)]"
                                            : "border-[var(--line)] bg-[var(--paper)]/50 text-[var(--ink)] hover:border-[var(--accent)] hover:bg-white hover:text-[var(--accent)]"
                                      }`}
                                    >
                                      <span className="min-w-0 truncate">{item.name}</span>
                                      <span className="shrink-0 text-[11px] font-extrabold">
                                        {inThisBag ? "✓" : otherBagName ? otherBagName : "＋"}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="py-4 text-center text-xs font-semibold text-[var(--ink-muted)]">
                  系統物品庫找不到「{trimmedSearch}」，可直接點上方「加入」新增為自訂物品。
                </p>
              )}
            </div>
          );
        })()}
      </BottomSheet>

      {/* ============ Bottom Sheet 2：新增／編輯／刪除包包 ============ */}
      <BottomSheet
        open={Boolean(bagSheetMode)}
        title={bagSheetMode === "edit" ? "編輯包包" : "新增包包"}
        onClose={() => setBagSheetMode(null)}
      >
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (bagSheetMode === "edit" && editingBagId) {
              const result = store.editBag(editingBagId, {
                name: bagName,
                type: bagType,
                color: bagColor,
              });
              if (!result.ok) {
                setError(result.reason);
                return;
              }
              setBagSheetMode(null);
              showToast("已更新包包設定");
            } else {
              const result = store.createBag(journeyId, {
                name: bagName,
                type: bagType,
                color: bagColor,
              });
              if (!result.ok) {
                setError(result.reason);
                return;
              }
              if (bagIncludeAirtag && bagType !== "digital_docs") {
                store.addItem({
                  journeyId,
                  bagId: result.id,
                  itemId: itemIds.airtag,
                  customName: null,
                  categoryId: categoryIds.electronics,
                });
              }
              setBagIncludeAirtag(false);
              setBagSheetMode(null);
              showToast(
                bagIncludeAirtag ? `已新增「${bagName}」並自動加入 AirTag` : `已新增「${bagName}」`,
              );
            }
          }}
        >
          {bagType !== "digital_docs" ? (
            <label className="wire-field">
              包包種類（共 {bagTypeCatalog.length} 款）
              <select
                value={bagType}
                onChange={(event) => {
                  const next = event.target.value as BagType;
                  setBagType(next);
                  const matched = bagTypeCatalog.find((entry) => entry.bagType === next);
                  if (bagSheetMode === "create") setBagName(matched?.label || bagLabel(next));
                }}
              >
                {bagTypeCatalog.map((entry) => (
                  <option key={entry.id} value={entry.bagType}>
                    {entry.label}
                    {entry.hint ? `（${entry.hint}）` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="rounded-xl bg-[#f4f8fc] px-3 py-2 text-xs font-semibold text-[#1B5E99]">
              「電子檔」為出國必備區塊，僅可修改名稱與配色，無法刪除。
            </p>
          )}

          <label className="wire-field">
            自訂名稱
            <input value={bagName} onChange={(event) => setBagName(event.target.value)} required />
          </label>

          <div className="space-y-1.5">
            <p className="text-xs font-bold text-[var(--ink-soft)]">包包配色</p>
            <BagColorPicker value={bagColor} onChange={setBagColor} />
          </div>

          {bagSheetMode === "create" && bagType !== "digital_docs" ? (
            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] px-3 py-2.5">
              <input
                type="checkbox"
                checked={bagIncludeAirtag}
                onChange={(event) => setBagIncludeAirtag(event.target.checked)}
                className="h-4 w-4 shrink-0 accent-[var(--accent)]"
              />
              <span className="text-xs font-extrabold text-[var(--ink)]">
                這咖包包要放入 AirTag
              </span>
            </label>
          ) : null}

          {bagSheetMode === "edit" &&
          editingBagId &&
          bagType !== "digital_docs" &&
          bags.filter((b) => b.type !== "digital_docs").length <= 1 ? (
            <p className="text-[11px] font-semibold text-[var(--ink-muted)]">
              至少需保留 1 個實體包包，無法刪除最後一個實體包包。
            </p>
          ) : null}

          <div className="mt-2 flex gap-2">
            {bagSheetMode === "edit" && editingBagId && bagType !== "digital_docs" ? (
              <button
                type="button"
                data-testid="request-delete-bag"
                disabled={bags.filter((b) => b.type !== "digital_docs").length <= 1}
                className="wire-btn wire-btn-danger disabled:cursor-not-allowed disabled:opacity-45"
                onClick={() => {
                  const target = bags.find((entry) => entry.id === editingBagId) ?? null;
                  setBagSheetMode(null);
                  setDeleteBagConfirm(target);
                }}
              >
                <IconTrash size={15} />
                <span>刪除包包</span>
              </button>
            ) : null}
            <button type="submit" className="wire-btn wire-btn-primary flex-1">
              儲存包包
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* ============ Bottom Sheet 3：分享與匯出清單 ============ */}
      <BottomSheet open={shareOpen} title="分享與匯出清單" onClose={() => setShareOpen(false)}>
        <div className="flex flex-col gap-3">
          <button
            type="button"
            className="wire-btn wire-btn-soft w-full"
            onClick={copyLineSummary}
          >
            <IconCopy size={16} />
            <span>一鍵複製文字清單（貼給 LINE 旅伴）</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="export-txt-btn"
              className="wire-btn !text-xs"
              onClick={handleDownloadTxt}
            >
              下載文字檔（.txt）
            </button>
            <button
              type="button"
              data-testid="export-pdf-btn"
              className="wire-btn !text-xs"
              onClick={handlePrintPdf}
            >
              列印 / 存成 PDF
            </button>
          </div>

          <button
            type="button"
            data-testid="open-reminder-from-share"
            className="wire-btn w-full !text-xs"
            onClick={() => {
              setShareOpen(false);
              setReminderDate(journey.startDate || todayISO());
              setReminderOpen(true);
            }}
          >
            新增出發前手機行事曆提醒（.ics）
          </button>

          {owner ? (
            <div className="space-y-2.5 border-t border-[var(--line-soft)] pt-3">
              <p className="text-xs font-extrabold text-[var(--ink)]">
                團員／旅伴分享連結{share ? `（目前：${share.permission === "read_only" ? "團員打包／唯讀" : "可編輯共編"}）` : ""}
              </p>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                產生「團員連結」後，團員免登入即可瀏覽清單、各自打勾打包或存成自己的副本；切換為唯讀將移除其他共編者。
              </p>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  data-testid="share-readonly"
                  disabled={Boolean(shareBusy)}
                  className="wire-btn !text-xs"
                  onClick={() => publish("read_only")}
                >
                  {shareBusy === "read_only" ? "產生中…" : "產生團員連結"}
                </button>
                <button
                  type="button"
                  data-testid="share-editable"
                  disabled={Boolean(shareBusy)}
                  className="wire-btn wire-btn-primary !text-xs"
                  onClick={() => publish("editable")}
                >
                  {shareBusy === "editable" ? "產生中…" : "產生共編連結"}
                </button>
              </div>
              {shareError ? (
                <div className="space-y-2">
                  <ErrorText>{shareError}</ErrorText>
                  {shareError.includes("重新登入") ? (
                    <Link
                      href={`/login?next=${encodeURIComponent(`/journey/${journeyId}`)}`}
                      className="wire-btn wire-btn-primary w-full !min-h-[36px] !text-xs"
                    >
                      前往重新登入
                    </Link>
                  ) : null}
                </div>
              ) : null}
              {activeShareLink ? (
                <div className="space-y-2 pt-1">
                  <div className="flex gap-2">
                    <input
                      data-testid="share-url"
                      readOnly
                      value={activeShareLink}
                      className="min-h-[40px] flex-1 rounded-xl border border-[var(--line)] bg-[var(--paper)] px-3 text-xs font-mono"
                    />
                    <button
                      type="button"
                      className="wire-btn shrink-0 !min-h-[40px] !px-3 !text-xs"
                      onClick={() => void copyToClipboard(activeShareLink, "已複製分享連結")}
                    >
                      <IconCopy size={14} />
                      <span>複製</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="share-rotate"
                      disabled={Boolean(shareBusy)}
                      className="wire-btn !min-h-[36px] !text-xs"
                      onClick={() => void rotateShareLink()}
                    >
                      {shareBusy === "rotate" ? "重設中…" : "重設連結（舊連結失效）"}
                    </button>
                    <button
                      type="button"
                      data-testid="share-disable"
                      disabled={Boolean(shareBusy)}
                      className="wire-btn !min-h-[36px] !text-xs text-[#9b2c2c]"
                      onClick={() => void disableShareLink()}
                    >
                      {shareBusy === "disable" ? "停用中…" : "停用連結"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </BottomSheet>

      {/* ============ Bottom Sheet 4：旅程設定、複製與刪除 ============ */}
      <BottomSheet
        open={settingsOpen}
        title="旅程設定與管理"
        onClose={() => {
          setSettingsError("");
          setSettingsOpen(false);
        }}
      >
        <div className="flex flex-col gap-3">
          <ErrorText>{settingsError}</ErrorText>
          <SoundSettingCard />
          <p className="text-xs font-bold text-[var(--ink-soft)]">
            模式：{journey.mode === "detail" ? "細節控" : "通用範本"}（不可切換）
          </p>
          <form
            className="flex flex-col gap-2.5"
            onSubmit={(event) => {
              event.preventDefault();
              saveMeta();
            }}
          >
            <label className="wire-field">
              <span className="flex items-center justify-between gap-2">
                <span>清單名稱</span>
                <span className="tabular text-[11px] font-semibold text-[var(--ink-muted)]">
                  {meta.name.length}/100
                </span>
              </span>
              <input
                maxLength={100}
                value={meta.name}
                onChange={(event) => {
                  setSettingsError("");
                  setMeta({ ...meta, name: event.target.value });
                }}
              />
            </label>
            <label className="wire-field">
              目的地
              <input value={meta.location} onChange={(event) => setMeta({ ...meta, location: event.target.value })} />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="wire-field">
                出發日
                <input
                  type="date"
                  min="2000-01-01"
                  max="2100-12-31"
                  value={meta.startDate}
                  onChange={(event) => {
                    setSettingsError("");
                    setMeta({ ...meta, startDate: event.target.value });
                  }}
                />
              </label>
              <label className="wire-field">
                天數
                <input
                  inputMode="numeric"
                  value={meta.days}
                  onChange={(event) => {
                    setSettingsError("");
                    setMeta({ ...meta, days: event.target.value });
                  }}
                />
              </label>
            </div>
            {meta.startDate && isIsoDate(meta.startDate) && meta.startDate < todayISO() ? (
              <p className="text-[11px] font-semibold text-[#9a6300]">
                提醒：您選擇了過去的日期（將提供去年同期氣候參考）
              </p>
            ) : null}
            <label className="wire-field">
              目的
              <input value={meta.purpose} onChange={(event) => setMeta({ ...meta, purpose: event.target.value })} />
            </label>
            <button type="submit" className="wire-btn wire-btn-primary mt-1">
              儲存旅程資料
            </button>
          </form>

          <div className="flex flex-col gap-2 border-t border-[var(--line-soft)] pt-3">
            <button
              type="button"
              data-testid="copy-journey"
              className="wire-btn w-full"
              onClick={openCopySheet}
            >
              <IconCopy size={15} />
              <span>複製整份清單當新旅程</span>
            </button>
            {owner ? (
              <button
                type="button"
                data-testid="delete-journey"
                className="wire-btn wire-btn-danger w-full"
                onClick={() => {
                  setSettingsOpen(false);
                  setDeleteConfirmOpen(true);
                }}
              >
                <IconTrash size={15} />
                <span>刪除這份清單</span>
              </button>
            ) : null}
          </div>
        </div>
      </BottomSheet>

      {/* ============ Bottom Sheet 5：複製清單 ============ */}
      <BottomSheet open={copyOpen} title="複製整份清單" onClose={() => setCopyOpen(false)}>
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            confirmCopy();
          }}
        >
          <p className="text-xs leading-5 text-[var(--ink-soft)]">
            會使用 1 個旅程空位，收拾勾選會重新開始，天數沿用目前這份清單；出發日將設為今天（可自行修改）。
          </p>
          <label className="wire-field">
            新清單的出發日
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

      {/* ============ Bottom Sheet 6：封箱確認（取代 window.confirm） ============ */}
      <BottomSheet
        open={Boolean(sealConfirm)}
        title={
          sealConfirm?.bag.type === "digital_docs"
            ? "仍有電子檔未打勾，確定標記已備妥？"
            : "仍有物品未打勾，確定封箱？"
        }
        onClose={() => setSealConfirm(null)}
      >
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          「<strong className="text-[var(--ink)]">{sealConfirm?.bag.name}</strong>」裡還有{" "}
          <strong className="text-[var(--ink)]">{sealConfirm?.openCount}</strong> 項尚未打勾。
          {sealConfirm?.bag.type === "digital_docs"
            ? "標記備妥後仍可隨時點「重新編輯」修改。"
            : "封箱後仍可隨時開箱修改。"}
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="wire-btn flex-1" onClick={() => setSealConfirm(null)}>
            再檢查一下
          </button>
          <button
            type="button"
            className="wire-btn wire-btn-primary flex-1"
            onClick={() => {
              if (!sealConfirm) return;
              const isDigital = sealConfirm.bag.type === "digital_docs";
              const result = store.sealBag(sealConfirm.bag.id, true);
              setSealConfirm(null);
              if (!result.ok) setError(result.reason);
              else
                showToast(
                  isDigital
                    ? `已確認「${sealConfirm.bag.name}」全數存妥`
                    : `已封箱「${sealConfirm.bag.name}」`,
                );
            }}
          >
            {sealConfirm?.bag.type === "digital_docs" ? "仍要標記備妥" : "仍要封箱"}
          </button>
        </div>
      </BottomSheet>

      {/* ============ Bottom Sheet 6b：軟鎖定「必帶」項目防誤刪確認 ============ */}
      <BottomSheet
        open={Boolean(removingEssentialItem)}
        title="確定要移出這項必帶文件嗎？"
        onClose={() => setRemovingEssentialItem(null)}
      >
        {removingEssentialItem ? (
          <div className="flex flex-col gap-3">
            <div className="rounded-xl border border-[#e6c98e] bg-[var(--gold-soft)]/70 px-3.5 py-2.5 text-sm font-extrabold text-[var(--accent-gold)]">
              {journeyItemName(store.state, removingEssentialItem)}
            </div>
            <p className="text-sm leading-6 text-[var(--ink-soft)]">
              這屬於抵達當地後無法臨時購買的重要證件或入境憑證。若您本次行程確實不需要（例如由旅伴統一保管或免辦），仍可選擇移出。
            </p>
            <div className="mt-1 flex gap-2">
              <button
                type="button"
                className="wire-btn flex-1 text-[#9b2c2c]"
                onClick={() => {
                  const target = removingEssentialItem;
                  setRemovingEssentialItem(null);
                  executeRemoveItem(target);
                }}
              >
                確定移出
              </button>
              <button
                type="button"
                className="wire-btn wire-btn-primary flex-1"
                onClick={() => setRemovingEssentialItem(null)}
              >
                保留在清單
              </button>
            </div>
          </div>
        ) : null}
      </BottomSheet>

      {/* ============ Bottom Sheet 7：刪除清單確認 ============ */}
      <BottomSheet
        open={deleteConfirmOpen}
        title="確定刪除這份清單？"
        onClose={() => setDeleteConfirmOpen(false)}
      >
        <p className="text-sm leading-6 text-[var(--ink-soft)]">
          刪除後會釋出這個旅程欄位（用點數加的欄位不會消失，累計天數也不再計入這份）。
        </p>
        <div className="mt-4 flex gap-2">
          <button type="button" className="wire-btn flex-1" onClick={() => setDeleteConfirmOpen(false)}>
            取消
          </button>
          <button
            type="button"
            className="wire-btn wire-btn-danger flex-1"
            onClick={() => {
              const result = store.remove(journeyId);
              setDeleteConfirmOpen(false);
              if (!result.ok) {
                setError(result.reason);
                return;
              }
              router.push("/");
            }}
          >
            確定刪除
          </button>
        </div>
      </BottomSheet>

      {/* ============ Bottom Sheet 7b：刪除包包二次確認 ============ */}
      <BottomSheet
        open={Boolean(deleteBagConfirm)}
        title="確定刪除這個包包？"
        onClose={() => setDeleteBagConfirm(null)}
      >
        {deleteBagConfirm ? (
          bags.filter((b) => b.type !== "digital_docs").length <= 1 ? (
            <>
              <p className="text-sm leading-6 text-[var(--ink-soft)]">
                「<strong className="text-[var(--ink)]">{deleteBagConfirm.name}</strong>」是這份清單裡最後一個實體包包，無法直接刪除。若要更換包款，請直接編輯或先新增其他包包後再刪除。
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="wire-btn wire-btn-primary flex-1"
                  onClick={() => setDeleteBagConfirm(null)}
                >
                  我知道了
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="text-sm leading-6 text-[var(--ink-soft)]">
                即將刪除「<strong className="text-[var(--ink)]">{deleteBagConfirm.name}</strong>」。裡面的物品不會消失，會自動移到其他包包裡。
              </p>
              <div className="mt-4 flex gap-2">
                <button
                  type="button"
                  className="wire-btn flex-1"
                  onClick={() => setDeleteBagConfirm(null)}
                >
                  取消
                </button>
                <button
                  type="button"
                  data-testid="confirm-delete-bag"
                  className="wire-btn wire-btn-danger flex-1"
                  onClick={() => {
                    const target = deleteBagConfirm;
                    const res = store.removeBag(target.id);
                    setDeleteBagConfirm(null);
                    if (!res.ok) {
                      setError(res.reason);
                      return;
                    }
                    showToast(`已刪除「${target.name}」（物品已自動移到其他包包）`);
                  }}
                >
                  確定刪除
                </button>
              </div>
            </>
          )
        ) : null}
      </BottomSheet>

      {/* ============ Bottom Sheet 8：2026 民航安檢法規詳情 ============ */}
      <BottomSheet
        open={Boolean(safetyModalTag)}
        title={safetyModalTag?.title ?? "航空安檢規定"}
        onClose={() => setSafetyModalTag(null)}
      >
        {safetyModalTag ? (
          <div className="flex flex-col gap-3">
            <span
              className={`tag-chip w-fit ${safetyModalTag.forbidChecked ? "is-danger" : ""}`}
            >
              {safetyModalTag.label}
            </span>
            <p className="text-sm leading-6 text-[var(--ink)]">{safetyModalTag.detail}</p>
            {safetyModalTag.sources.length > 0 ? (
              <div className="space-y-1.5 border-t border-[var(--line-soft)] pt-3">
                <p className="text-xs font-extrabold text-[var(--ink-soft)]">官方依據來源</p>
                {safetyModalTag.sources.map((src) => (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer"
                    className="block text-xs font-bold text-[var(--accent)] underline"
                  >
                    {src.name} ↗
                  </a>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </BottomSheet>

      {/* ============ Bottom Sheet 9：達 90% 出發前行事曆提醒 ============ */}
      <BottomSheet
        open={reminderOpen}
        title="新增出發前行事曆提醒"
        onClose={() => setReminderOpen(false)}
      >
        <div className="flex flex-col gap-3">
          <p className="text-xs leading-5 text-[var(--ink-soft)]">
            {totalProgress >= 90 && remainingItems.length > 0
              ? `太棒了，打包已達 ${totalProgress}%！剩下的 ${remainingItems.length} 項很可能是出門前一刻才要放進包包的物品，要不要順手加入手機行事曆提醒自己？`
              : "把還沒收拾的最後幾項物品存進手機行事曆，時間到準時響鈴不怕忘記帶！"}
          </p>

          {remainingItems.length > 0 ? (
            <div className="rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] p-3">
              <p className="text-[11px] font-extrabold text-[var(--ink-soft)]">
                提醒內容（目前未收拾 {remainingItems.length} 項）
              </p>
              <ul className="mt-1.5 flex max-h-32 flex-col gap-1 overflow-y-auto text-xs">
                {remainingItems.map((item) => {
                  const bagName = bags.find((b) => b.id === item.bagId)?.name ?? "隨身";
                  const qty = item.quantity && item.quantity > 1 ? ` ×${item.quantity}` : "";
                  return (
                    <li key={`rem-${item.id}`} className="flex items-center justify-between gap-2">
                      <span className="truncate font-bold text-[var(--ink)]">
                        ・{journeyItemName(store.state, item)}
                        {qty}
                      </span>
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-[var(--ink-soft)]">
                        {bagName}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)]"
              onClick={() => {
                setReminderDate(journey.startDate || todayISO());
                setReminderTime("07:00");
              }}
            >
              出發當天 07:00
            </button>
            <button
              type="button"
              className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-[11px] font-bold text-[var(--ink)] hover:border-[var(--accent)]"
              onClick={() => {
                const base = journey.startDate || todayISO();
                setReminderDate(shiftIsoDate(base, -1));
                setReminderTime("21:00");
              }}
            >
              出發前晚 21:00
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="wire-field">
              提醒日期
              <input
                type="date"
                value={reminderDate}
                onChange={(event) => setReminderDate(event.target.value)}
              />
            </label>
            <label className="wire-field">
              提醒時間
              <input
                type="time"
                value={reminderTime}
                onChange={(event) => setReminderTime(event.target.value)}
              />
            </label>
          </div>

          <div className="flex gap-2 pt-1">
            <button
              type="button"
              className="wire-btn flex-1"
              onClick={() => setReminderOpen(false)}
            >
              先不用
            </button>
            <button
              type="button"
              data-testid="download-calendar-ics"
              className="wire-btn wire-btn-primary flex-1"
              onClick={handleDownloadCalendar}
            >
              加入手機行事曆
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* ============ Bottom Sheet 10：全部完成 → 匯出清單 ============ */}
      <BottomSheet
        open={allSealedOpen}
        title="全部完成！"
        onClose={() => setAllSealedOpen(false)}
      >
        <div className="flex flex-col items-center gap-3 text-center">
          <IllustrationPackedDone size={56} />
          <div>
            <p className="text-base font-black text-[var(--ink)]">
              {bags.length} 個包包已全部完成，準備出發！
            </p>
            <p className="mt-1 text-xs font-semibold text-[var(--ink-soft)]">
              共整理好 {rows.length} 項物品，隨時可以匯出這份清單留存或傳給旅伴。
            </p>
          </div>

          <div className="mt-1 flex w-full flex-col gap-2">
            <button
              type="button"
              className="wire-btn wire-btn-primary w-full"
              onClick={handleDownloadTxt}
            >
              下載文字清單（.txt）
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                className="wire-btn !text-xs"
                onClick={handlePrintPdf}
              >
                列印 / 存成 PDF
              </button>
              <button
                type="button"
                className="wire-btn !text-xs"
                onClick={copyLineSummary}
              >
                複製貼給 LINE
              </button>
            </div>
            <button
              type="button"
              className="wire-btn w-full text-[var(--ink-soft)]"
              onClick={() => setAllSealedOpen(false)}
            >
              完成，關閉視窗
            </button>
          </div>
        </div>
      </BottomSheet>

      {/* 互動式聚光燈教學（Spotlight Tour） */}
      <SpotlightTour
        open={tourOpen}
        steps={tourSteps}
        stepIndex={tourStepIndex}
        dontShowAgain={tourDontShowAgain}
        onDontShowAgainChange={setTourDontShowAgain}
        onStepChange={setTourStepIndex}
        onSkip={() => closeTour(tourDontShowAgain)}
        onFinish={() => closeTour(tourDontShowAgain)}
      />

      {/* 浮動 Toast + 5 秒刪除 Undo */}
      <ToastBar
        message={toast?.message ?? ""}
        actionLabel={toast?.undoItem ? "復原" : undefined}
        onAction={
          toast?.undoItem
            ? () => {
                const target = toast.undoItem!;
                const res = store.restoreItem(target);
                setToast(null);
                if (!res.ok) setError(res.reason);
              }
            : undefined
        }
      />
    </Phone>
  );
}
