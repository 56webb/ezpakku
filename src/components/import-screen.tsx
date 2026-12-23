"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  inferDestinationAndCountry,
  inferSeasonalSignals,
  SIGNAL_LABELS,
  SIGNAL_TYPES,
  type ItinerarySignal,
  type ParsedItinerary,
  type SignalType,
} from "@/lib/itinerary/itinerary-rules";
import { buildItemsFromItinerary } from "@/lib/itinerary/signal-items";
import { isBagAllowedForPrefs, resolveBagIndex } from "@/lib/bag-prefs";
import { bagPrefsForItem, getCatalogSnapshot } from "@/lib/catalog/local";
import { DIGITAL_DOCS_BAG_NAME } from "@/lib/constants";
import { isIsoDate, todayISO } from "@/lib/dates";
import { ownedJourneyCount, quoteCreate } from "@/lib/domain";
import { systemCategories } from "@/lib/seed";
import { useStore } from "@/lib/store";
import type { BagType, JourneyItinerary, NewJourneyInput } from "@/lib/types";
import { BrandLockup } from "@/components/brand-logo";
import { IconBolt, IconCheck, IconChevronLeft, IconPlus, IconTrash } from "@/components/icons";
import { ItinerarySummaryCard } from "@/components/itinerary-summary-card";
import { ErrorText, Phone } from "@/components/ui";

const PENDING_IMPORT_KEY = "ezpakku-pending-import-v1";
const MAX_CHARS = 20_000;

const SUPPORTED_AGENCIES_HINT =
  "雄獅、可樂、東南、五福、燦星、喜鴻、山富、鳳凰、易遊網、易飛網、長汎、良友、大興、百威、巨匠、晴天、加利利、誠翔、太一、華友、世邦、旅天下";

const ZAO_SAMPLE_ITINERARY = `藏王樹冰冰雪奇緣・銀山溫泉山形 5 日
出發日期：2027/01/14

DAY 1 桃園機場 → 仙台空港 → 仙台一番街購物
早餐：溫暖的家 午餐：機上簡餐 晚餐：仙台牛舌風味餐
住宿：仙台大都會飯店

DAY 2 銀山溫泉街散策 → 藏王狐狸村 → 藏王溫泉
早餐：飯店內 午餐：山形鄉土料理 晚餐：飯店迎賓會席料理
住宿：藏王國際溫泉飯店

DAY 3 藏王樹冰纜車 → SNOW PARK 玩雪（雪圈、雪橇）
早餐：飯店內 午餐：園區自理 晚餐：飯店自助餐
住宿：藏王國際溫泉飯店

DAY 4 羽黑山五重塔石階 2446 階 → 鶴岡物產會館購物 → 仙台
早餐：飯店內 午餐：莊內海鮮御膳 晚餐：敬請自理
住宿：仙台威斯汀飯店

DAY 5 仙台三井 OUTLET → 仙台空港 → 桃園機場
早餐：飯店內 午餐：OUTLET 自理 晚餐：機上簡餐
住宿：溫暖的家

注意事項：
1. 本行程安排冬季雪地活動，請自備保暖衣物。
2. 部分飯店響應環保，不提供一次性盥洗備品。`;

export function ImportScreen() {
  const store = useStore();
  const router = useRouter();
  const [inputMode, setInputMode] = useState<"url" | "text">("url");
  const [agencyUrl, setAgencyUrl] = useState("");
  const [rawText, setRawText] = useState("");
  const [parsing, setParsing] = useState(false);
  const [error, setError] = useState("");
  const [fallbackHint, setFallbackHint] = useState("");
  const [parsed, setParsed] = useState<ParsedItinerary | null>(null);
  const [sourceUrl, setSourceUrl] = useState<string | null>(null);
  const [sourceAgency, setSourceAgency] = useState<string | null>(null);
  const [signals, setSignals] = useState<ItinerarySignal[]>([]);
  const [destination, setDestination] = useState("");
  const [departureDate, setDepartureDate] = useState("");
  const [days, setDays] = useState(5);
  const [selectedItemIds, setSelectedItemIds] = useState<Set<string>>(() => new Set());
  const [addingSignalType, setAddingSignalType] = useState<SignalType>("snow");
  const [addingSignalDay, setAddingSignalDay] = useState(1);
  const [pendingRestored, setPendingRestored] = useState<NewJourneyInput | null>(null);

  // 若未登入按「產出清單」導去登入，回來後自動恢復並建立
  useEffect(() => {
    if (!store.user || typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(PENDING_IMPORT_KEY);
      if (!raw) return;
      const payload = JSON.parse(raw) as NewJourneyInput;
      window.localStorage.removeItem(PENDING_IMPORT_KEY);
      queueMicrotask(() => setPendingRestored(payload));
    } catch {
      // ignore
    }
  }, [store.user]);

  useEffect(() => {
    if (!pendingRestored || !store.user) return;
    const result = store.commit(pendingRestored);
    if (result.ok) {
      router.replace(`/journey/${result.id}`);
    } else {
      queueMicrotask(() => {
        setError(result.reason);
        setPendingRestored(null);
      });
    }
  }, [pendingRestored, router, store]);

  const inferredCountry = useMemo(
    () => inferDestinationAndCountry(destination || parsed?.destination || "").country,
    [destination, parsed?.destination],
  );

  // 補填或修改出發日／目的地時，即時重算季節訊號
  const effectiveSignals = useMemo(() => {
    const nonSeason = signals.filter(
      (s) => s.type !== "winter_season" && s.type !== "summer_season" && s.type !== "rainy_season",
    );
    const seasonal = inferSeasonalSignals(
      inferredCountry,
      isIsoDate(departureDate) ? departureDate : null,
    );
    return [...seasonal, ...nonSeason];
  }, [departureDate, inferredCountry, signals]);

  const recommendedItems = useMemo(() => {
    if (!parsed) return [];
    return buildItemsFromItinerary(
      { country: inferredCountry, duration_days: days },
      effectiveSignals,
    );
  }, [days, effectiveSignals, inferredCountry, parsed]);

  // 組裝結構化每日行程重點（供預覽與存入旅程）
  const structuredItinerary: JourneyItinerary | null = useMemo(() => {
    if (!parsed || parsed.days.length === 0) return null;
    return {
      sourceUrl,
      sourceAgency,
      days: parsed.days.slice(0, 30).map((d) => {
        const daySignals = Array.from(
          new Set(
            effectiveSignals
              .filter((s) => s.day_no === d.day_no)
              .map((s) => SIGNAL_LABELS[s.type]),
          ),
        );
        return {
          dayNo: d.day_no,
          route: d.title_route.slice(0, 140),
          ...(d.meals ? { meals: d.meals.slice(0, 140) } : {}),
          ...(d.hotel ? { hotel: d.hotel.slice(0, 100) } : {}),
          ...(daySignals.length > 0 ? { signals: daySignals } : {}),
        };
      }),
    };
  }, [effectiveSignals, parsed, sourceAgency, sourceUrl]);

  async function handleParse() {
    setError("");
    setFallbackHint("");

    const payloadBody =
      inputMode === "url"
        ? { url: agencyUrl.trim() }
        : { text: rawText.trim() };

    if (inputMode === "url") {
      if (!agencyUrl.trim()) {
        setError("請先貼上旅行社行程網址（https:// 開頭）");
        return;
      }
    } else {
      const trimmed = rawText.trim();
      if (!trimmed) {
        setError("請先貼上旅行團行程文字");
        return;
      }
      if (trimmed.length > MAX_CHARS) {
        setError(`超過 ${MAX_CHARS.toLocaleString()} 字元上限，請分段貼上`);
        return;
      }
    }

    setParsing(true);
    try {
      const res = await fetch("/api/itinerary/parse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadBody),
      });
      const data = (await res.json()) as {
        ok: boolean;
        reason?: string;
        fallbackToText?: boolean;
        sourceUrl?: string | null;
        sourceAgency?: string | null;
        parsed?: ParsedItinerary;
      };
      if (!res.ok || !data.ok || !data.parsed) {
        if (data.fallbackToText) {
          setFallbackHint(
            data.reason ?? "這個頁面無法直接讀取，已幫你切換到「貼上行程文字」，請全選複製行程內容貼入即可。",
          );
          setInputMode("text");
        } else {
          setError(data.reason ?? "解析失敗，請稍後再試");
        }
        return;
      }
      const next = data.parsed;
      setParsed(next);
      setSourceUrl(data.sourceUrl ?? null);
      setSourceAgency(data.sourceAgency ?? null);
      setSignals(next.signals);
      setDestination(next.destination || "");
      setDepartureDate(next.departure_date ?? "");
      setDays(Math.max(1, next.duration_days || 5));
      const initialRecs = buildItemsFromItinerary(
        { country: next.country, duration_days: next.duration_days },
        next.signals,
      );
      setSelectedItemIds(
        new Set(initialRecs.filter((item) => item.defaultChecked).map((item) => item.itemId)),
      );
    } catch {
      setError("連線失敗，請檢查網路後再試");
    } finally {
      setParsing(false);
    }
  }

  function buildCommitPayload(): NewJourneyInput | null {
    const cleanDest = destination.trim() || "旅遊行程";
    const cleanDate = isIsoDate(departureDate) ? departureDate : todayISO();
    const chosen = recommendedItems.filter((item) => selectedItemIds.has(item.itemId));
    if (chosen.length === 0) return null;

    const bags: { name: string; type: BagType; color: string; parentBagIndex: number | null }[] = [
      { name: "大行李箱", type: "suitcase", color: "#2F6F4E", parentBagIndex: null },
      { name: "隨身後揹包", type: "backpack", color: "#34444E", parentBagIndex: null },
      { name: "隨身防盜小包", type: "anti_theft", color: "#C68B2C", parentBagIndex: null },
    ];

    const catalogItems = getCatalogSnapshot()?.items ?? [];
    const needsDigital = chosen.some((entry) => {
      const live = catalogItems.find((c) => c.id === entry.itemId);
      const prefs = live?.bagPrefs?.length
        ? live.bagPrefs
        : bagPrefsForItem(entry.name, entry.categoryId);
      return prefs[0] === "digital_docs";
    });
    if (needsDigital) {
      bags.push({
        name: DIGITAL_DOCS_BAG_NAME,
        type: "digital_docs",
        color: "#1B5E99",
        parentBagIndex: null,
      });
    }

    const baseCategories = store.state.categories.length
      ? store.state.categories
      : systemCategories;

    const itemsPayload = chosen.map((entry) => {
      const live = catalogItems.find((c) => c.id === entry.itemId);
      const prefs = live?.bagPrefs?.length
        ? live.bagPrefs
        : bagPrefsForItem(entry.name, entry.categoryId, live?.defaultBag === "personal");
      let bagIndex = 0;
      if (prefs[0] === "digital_docs") {
        const idx = bags.findIndex((b) => b.type === "digital_docs");
        bagIndex = idx >= 0 ? idx : 1;
      } else {
        const physicalPrefs = prefs.filter((p) => p !== "digital_docs");
        const allowedIndices = bags
          .map((b, idx) => ({ b, idx }))
          .filter(
            ({ b }) =>
              b.type !== "digital_docs" &&
              isBagAllowedForPrefs(b.type, physicalPrefs, undefined, entry.tags),
          );
        if (allowedIndices.length > 0) {
          const picked = resolveBagIndex(
            physicalPrefs,
            allowedIndices.map(({ b }) => ({ type: b.type, name: b.name })),
            live?.defaultBag === "personal" ? "personal" : "main",
          );
          bagIndex = allowedIndices[picked]?.idx ?? allowedIndices[0].idx;
        } else {
          bagIndex = 1; // 隨身後揹包
        }
      }
      return {
        itemId: entry.itemId,
        customName: null,
        categoryId: entry.categoryId,
        bagIndex,
        tags: entry.tags,
        note: entry.reasons[0] ?? "",
        quantity: entry.quantity,
      };
    });

    return {
      mode: "detail",
      name: `${cleanDest} ${days}日`,
      location: cleanDest,
      days: Math.max(1, Math.min(365, days)),
      purpose: "貼行程產清單",
      startDate: cleanDate,
      bags,
      categories: baseCategories.map((cat, idx) => ({
        id: cat.id,
        name: cat.name,
        isSystem: cat.isSystem,
        sortOrder: idx,
        collapseChecked: false,
      })),
      items: itemsPayload,
      itinerary: structuredItinerary,
    };
  }

  function handleCreateJourney() {
    if (!destination.trim()) {
      setError("請先補填目的地（例如：日本山形）");
      return;
    }
    if (!isIsoDate(departureDate)) {
      setError("請先補填出發日期（才能準確判斷當地季節）");
      return;
    }
    const payload = buildCommitPayload();
    if (!payload) {
      setError("請至少勾選一項要帶入清單的物品");
      return;
    }

    if (!store.user) {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(PENDING_IMPORT_KEY, JSON.stringify(payload));
      }
      router.push(`/login?next=${encodeURIComponent("/import")}`);
      return;
    }

    const quote = quoteCreate(store.user, ownedJourneyCount(store.state, store.user.id));
    if (!quote.allowed) {
      setError(quote.reason ?? "沒有空的旅程欄位");
      return;
    }

    const result = store.commit(payload);
    if (!result.ok) {
      setError(result.reason);
      return;
    }
    router.push(`/journey/${result.id}`);
  }

  return (
    <Phone
      wide
      header={
        <header className="pack-header">
          <div className="flex items-center gap-2.5">
            <Link href={store.user ? "/" : "/site"} className="icon-btn" aria-label="返回">
              <IconChevronLeft size={19} />
            </Link>
            <BrandLockup size={30} subtitle="貼行程產清單" />
          </div>
          {!store.user ? (
            <Link
              href={`/login?next=${encodeURIComponent("/import")}`}
              className="text-xs font-extrabold text-[var(--accent)] hover:underline"
            >
              登入
            </Link>
          ) : null}
        </header>
      }
    >
      <main className="mx-auto flex max-w-[820px] flex-col gap-3.5 p-4 pb-12">
        <section className="wire-card flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h1 className="text-lg font-black text-[var(--ink)]">
                貼上旅行社網址或行程文字，自動產出行程重點與打包清單
              </h1>
              <p className="mt-0.5 text-xs leading-5 text-[var(--ink-soft)]">
                自動整理每日行程重點與「因為第 X 天有 Y」的提醒理由；產出後可一鍵產生團員連結。
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setInputMode("text");
                setRawText(ZAO_SAMPLE_ITINERARY);
                setError("");
                setFallbackHint("");
              }}
              className="wire-btn !min-h-[34px] !px-3 !text-xs"
            >
              <IconBolt size={14} />
              <span>範例行程一鍵填入</span>
            </button>
          </div>

          {/* 雙模式切換：旅行社網址（白名單） / 貼上行程文字 */}
          <div className="pack-tabs" role="tablist" aria-label="匯入方式">
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "url"}
              className={inputMode === "url" ? "is-active" : undefined}
              onClick={() => {
                setInputMode("url");
                setError("");
              }}
            >
              貼旅行社網址
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={inputMode === "text"}
              className={inputMode === "text" ? "is-active" : undefined}
              onClick={() => {
                setInputMode("text");
                setError("");
              }}
            >
              貼上行程文字（所有網站適用）
            </button>
          </div>

          {fallbackHint ? (
            <div className="rounded-2xl border border-[#e6c98e] bg-[var(--gold-soft)]/80 px-3.5 py-2.5 text-xs font-bold leading-5 text-[#7c5310]">
              {fallbackHint}
            </div>
          ) : null}

          {inputMode === "url" ? (
            <div className="flex flex-col gap-2">
              <input
                type="url"
                value={agencyUrl}
                onChange={(event) => setAgencyUrl(event.target.value)}
                placeholder="https://travel.liontravel.com/detail?NormGroupID=..."
                className="min-h-[44px] w-full rounded-2xl border border-[var(--line)] bg-[var(--paper)] px-3.5 text-sm outline-none focus:border-[var(--accent)] focus:bg-white"
              />
              <p className="text-[11px] leading-5 text-[var(--ink-muted)]">
                目前網址解析僅開放台灣常見旅行社官網（{SUPPORTED_AGENCIES_HINT}）。若該網頁有防讀取保護或為其他網站，請改用「貼上行程文字」。
              </p>
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  disabled={parsing || !agencyUrl.trim()}
                  onClick={() => void handleParse()}
                  className="wire-btn wire-btn-primary !min-h-[42px] !px-5"
                >
                  {parsing ? "讀取與解析中…" : "讀取行程並解析"}
                </button>
              </div>
            </div>
          ) : (
            <>
              <textarea
                value={rawText}
                onChange={(event) => setRawText(event.target.value)}
                maxLength={MAX_CHARS}
                rows={8}
                placeholder="請直接貼上旅行社或自由行行程文字（支援 DAY 1 / 第1天、餐食、住宿與注意事項，上限 20,000 字）…"
                className="w-full rounded-2xl border border-[var(--line)] bg-[var(--paper)] p-3.5 text-sm leading-6 outline-none focus:border-[var(--accent)] focus:bg-white"
              />

              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--ink-muted)]">
                <span>
                  字數：{rawText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}（原文僅供當次解析，不留存）
                </span>
                <button
                  type="button"
                  disabled={parsing || !rawText.trim()}
                  onClick={() => void handleParse()}
                  className="wire-btn wire-btn-primary !min-h-[42px] !px-5"
                >
                  {parsing ? "解析中…" : "解析行程訊號"}
                </button>
              </div>
            </>
          )}

          <ErrorText>{error}</ErrorText>
        </section>

        {parsed ? (
          <>
            {parsed.degraded === "injection_suspected" ? (
              <div className="rounded-2xl border border-[#e6c98e] bg-[var(--gold-soft)]/80 px-4 py-2.5 text-xs font-bold text-[#7c5310]">
                偵測到行程中含特殊指令格式，已自動切換為安全純規則模式解析。
              </div>
            ) : null}

            {/* 每日行程重點預覽（建立後會一併存進旅程與團員分享頁） */}
            <ItinerarySummaryCard itinerary={structuredItinerary} defaultOpen />

            {/* 補填目的地與出發日 */}
            <section className="wire-card flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--ink)]">1. 確認行程基本資訊</h2>
                <span className="text-xs font-bold text-[var(--ink-muted)]">共 {days} 天</span>
              </div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <label className="wire-field">
                  目的地
                  <input
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    placeholder="例：日本山形"
                  />
                </label>
                <label className="wire-field">
                  出發日期（影響季節判斷）
                  <input
                    type="date"
                    value={departureDate}
                    onChange={(e) => setDepartureDate(e.target.value)}
                  />
                </label>
                <label className="wire-field">
                  行程天數
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={days}
                    onChange={(e) => setDays(Math.max(1, Math.min(30, Number(e.target.value) || 1)))}
                  />
                </label>
              </div>
            </section>

            {/* 訊號確認頁 */}
            <section className="wire-card flex flex-col gap-3">
              <div>
                <h2 className="text-sm font-black text-[var(--ink)]">
                  2. 偵測到的打包訊號（{effectiveSignals.length} 項）
                </h2>
                <p className="mt-0.5 text-xs text-[var(--ink-soft)]">
                  可移除誤判訊號或補上漏抓的活動，下方清單與理由會即時連動更新。
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {effectiveSignals.map((sig, idx) => (
                  <div
                    key={`${sig.type}-${sig.day_no}-${idx}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#cfe3d9] bg-[var(--accent-soft)]/50 px-2.5 py-1.5 text-xs"
                  >
                    <span className="font-extrabold text-[var(--accent-strong)]">
                      {SIGNAL_LABELS[sig.type]}
                    </span>
                    <span className="text-[var(--ink-soft)]">
                      第{sig.day_no}天「{sig.evidence}」
                    </span>
                    <button
                      type="button"
                      aria-label={`移除 ${SIGNAL_LABELS[sig.type]}`}
                      onClick={() =>
                        setSignals((prev) =>
                          prev.filter(
                            (entry) => !(entry.type === sig.type && entry.day_no === sig.day_no),
                          ),
                        )
                      }
                      className="ml-0.5 rounded p-0.5 text-[var(--ink-muted)] hover:text-[#9b2c2c]"
                    >
                      <IconTrash size={13} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2 border-t border-[var(--line-soft)] pt-2.5">
                <select
                  value={addingSignalType}
                  onChange={(e) => setAddingSignalType(e.target.value as SignalType)}
                  className="min-h-[36px] rounded-xl border border-[var(--line)] bg-white px-2.5 text-xs font-bold"
                >
                  {SIGNAL_TYPES.filter((t) => t !== "activity_other").map((type) => (
                    <option key={type} value={type}>
                      {SIGNAL_LABELS[type]}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-soft)]">
                  第
                  <input
                    type="number"
                    min={1}
                    max={days}
                    value={addingSignalDay}
                    onChange={(e) => setAddingSignalDay(Math.max(1, Number(e.target.value) || 1))}
                    className="w-12 rounded-lg border border-[var(--line)] px-2 py-1 text-center text-xs"
                  />
                  天
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const nextSig: ItinerarySignal = {
                      type: addingSignalType,
                      day_no: addingSignalDay,
                      evidence: "手動補充確認",
                      confidence: 1,
                      source: "rule",
                    };
                    setSignals((prev) => [...prev, nextSig]);
                    const nextRecs = buildItemsFromItinerary(
                      { country: inferredCountry, duration_days: days },
                      [...effectiveSignals, nextSig],
                    );
                    setSelectedItemIds((prev) => {
                      const copy = new Set(prev);
                      nextRecs.filter((r) => r.defaultChecked).forEach((r) => copy.add(r.itemId));
                      return copy;
                    });
                  }}
                  className="wire-btn !min-h-[36px] !px-3 !text-xs"
                >
                  <IconPlus size={14} />
                  <span>補上訊號</span>
                </button>
              </div>
            </section>

            {/* 物品確認與理由預覽 */}
            <section className="wire-card flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-black text-[var(--ink)]">
                  3. 建議物品與理由（已選 {selectedItemIds.size} / {recommendedItems.length} 項）
                </h2>
                <span className="text-[11px] font-semibold text-[var(--ink-muted)]">
                  依貼上行程產出，出發前請與旅行社最終版核對。
                </span>
              </div>

              <ul className="divide-y divide-[var(--line-soft)]">
                {recommendedItems.map((item) => {
                  const checked = selectedItemIds.has(item.itemId);
                  return (
                    <li key={item.itemId} className="flex items-start justify-between gap-2 py-2">
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedItemIds((prev) => {
                            const next = new Set(prev);
                            if (next.has(item.itemId)) next.delete(item.itemId);
                            else next.add(item.itemId);
                            return next;
                          })
                        }
                        className="flex min-w-0 flex-1 items-start gap-2 text-left"
                      >
                        <span
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                            checked
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[#9fb0b8] bg-white"
                          }`}
                        >
                          {checked ? <IconCheck size={13} /> : null}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex flex-wrap items-center gap-1.5 text-sm font-bold text-[var(--ink)]">
                            <span>{item.name}</span>
                            {item.quantity > 1 ? (
                              <span className="rounded-full bg-[var(--accent-soft)] px-1.5 py-0.5 text-[11px] font-extrabold text-[var(--accent-strong)]">
                                ×{item.quantity}
                              </span>
                            ) : null}
                            {item.optional ? (
                              <span className="rounded-full bg-[var(--gold-soft)] px-1.5 py-0.5 text-[10px] font-extrabold text-[var(--accent-gold)]">
                                選配
                              </span>
                            ) : null}
                          </span>
                          <span className="mt-0.5 block text-xs leading-4 text-[var(--ink-muted)]">
                            {item.reasons.join("；")}
                          </span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>

              <button
                type="button"
                onClick={handleCreateJourney}
                className="wire-btn wire-btn-primary w-full"
              >
                <IconCheck size={16} />
                <span>
                  {store.user
                    ? "建立行程重點與打包清單（可接著產生團員連結）"
                    : "登入並建立行程重點與打包清單"}
                </span>
              </button>
            </section>
          </>
        ) : null}
      </main>
    </Phone>
  );
}
