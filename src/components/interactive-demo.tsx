"use client";

import Link from "next/link";
import { useState } from "react";
import { IconCatalog, IconCheck, IconLock } from "@/components/icons";
import { playCheckSound } from "@/lib/sound";
import { useStore } from "@/lib/store";

type DemoTripId = "japan_drive" | "korea_winter" | "uk_city";

type DemoTrip = {
  id: DemoTripId;
  label: string;
  weather: string;
  plugTitle: string;
  plugNote: string;
  plugImage: string;
  tip: string;
  docs: { name: string; bag: "隨身" | "電子檔"; note: string }[];
};

const DEMO_TRIPS: readonly DemoTrip[] = [
  {
    id: "japan_drive",
    label: "日本・自駕",
    weather: "當地預報 4–13°C · 1 天有雨",
    plugTitle: "100V 兩孔扁插",
    plugNote: "與台灣相同，一般手機充電器免轉接頭",
    plugImage: "/plugs/flat2.webp",
    tip: "日本不承認台灣國際駕照，自駕要同時帶「台灣駕照正本」跟「監理所日文譯本」喔。",
    docs: [
      { name: "台灣駕照正本", bag: "隨身", note: "須與日文譯本同時出示" },
      { name: "駕照日文譯本", bag: "隨身", note: "當地買不到，自動鎖定防誤刪" },
      { name: "Visit Japan Web QR Code", bag: "電子檔", note: "自動放進「電子檔」專屬包" },
    ],
  },
  {
    id: "korea_winter",
    label: "韓國・冬季",
    weather: "當地預報 -4–5°C · 2 天有雪",
    plugTitle: "220V 雙圓孔插座",
    plugNote: "需要帶圓腳轉接頭，吹風機留意電壓",
    plugImage: "/plugs/round2.webp",
    tip: "行動電源一定要放隨身包上機，不能塞進託運行李箱。",
    docs: [
      { name: "韓國雙圓孔轉接頭", bag: "隨身", note: "依目的地插座規格自動提醒" },
      { name: "護照正本", bag: "隨身", note: "出發前確認效期超過 6 個月" },
      { name: "電子機票與住宿憑證", bag: "電子檔", note: "統一收在「電子檔」包不怕找不到" },
    ],
  },
  {
    id: "uk_city",
    label: "英國・倫敦",
    weather: "當地預報 6–14°C · 3 天有雨",
    plugTitle: "230V 三孔方插",
    plugNote: "英規三腳大方插，務必準備對應轉接頭",
    plugImage: "/plugs/uk3.webp",
    tip: "長途班機建議把旅平險保單與住宿單都先存進手機「電子檔」包，過海關查起來最安心。",
    docs: [
      { name: "英規三孔轉接頭", bag: "隨身", note: "依國家規格自動帶入" },
      { name: "旅平險保單電子檔", bag: "電子檔", note: "緊急狀況與海關備查" },
      { name: "護照影本與大頭照", bag: "隨身", note: "遺失護照時補辦備用" },
    ],
  },
];

function GuidePointer({ text }: { text: string }) {
  return (
    <div className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent)] px-3 py-1 text-[11px] font-extrabold text-white shadow-sm animate-bounce">
      <span aria-hidden="true">↓</span>
      <span>{text}</span>
    </div>
  );
}

export function InteractiveDemo({
  compact = false,
  onFinish,
}: {
  compact?: boolean;
  /** 若嵌入在 /login 抽屜內，點結束按鈕直接關閉抽屜回到登入鈕，避免先跳 /new 再被踢回 /login */
  onFinish?: () => void;
}) {
  const { user } = useStore();
  const [step, setStep] = useState<1 | 2>(1);
  const [tripId, setTripId] = useState<DemoTripId>("japan_drive");
  const [hasSwitchedTrip, setHasSwitchedTrip] = useState(false);

  // 步驟 2（打包看看）引導進度：0=等點牙刷 → 1=等點牙膏 → 2=等點大箱裡的盥洗包 → 3=完成示範
  const [guideStage, setGuideStage] = useState<0 | 1 | 2 | 3>(0);

  const trip = DEMO_TRIPS.find((t) => t.id === tripId) ?? DEMO_TRIPS[0];
  const toothbrushDone = guideStage >= 1;
  const toothpasteDone = guideStage >= 2;
  const pouchPacked = guideStage >= 3;
  const pouchCount = (toothbrushDone ? 1 : 0) + (toothpasteDone ? 1 : 0);

  function selectTrip(id: DemoTripId) {
    setTripId(id);
    setHasSwitchedTrip(true);
  }

  function handleTapToothbrush() {
    if (guideStage !== 0) return;
    playCheckSound();
    setGuideStage(1);
  }

  function handleTapToothpaste() {
    if (guideStage !== 1) return;
    playCheckSound();
    setGuideStage(2);
  }

  function handleTapPouchInSuitcase() {
    if (guideStage !== 2) return;
    playCheckSound();
    setGuideStage(3);
  }

  function resetDemo() {
    setStep(1);
    setHasSwitchedTrip(false);
    setGuideStage(0);
  }

  return (
    <section
      aria-label="EZpakku 互動介紹"
      className={`rounded-3xl border border-[var(--line)] bg-white shadow-sm ${compact ? "p-4" : "p-5 sm:p-6"}`}
    >
      {/* 切題痛點開場 */}
      <div className="flex items-start justify-between gap-2">
        <div className="space-y-1">
          <p className="text-[11px] font-extrabold tracking-widest text-[var(--accent)]">
            30 秒互動介紹
          </p>
          <h2 className="text-base font-black leading-snug text-[var(--ink)] sm:text-lg">
            清單落落長看了好有壓力？
            <br />
            用小包分類，一次只收眼前這一袋
          </h2>
        </div>
        {step === 2 && guideStage === 3 ? (
          <button
            type="button"
            onClick={resetDemo}
            className="shrink-0 rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            再看一次
          </button>
        ) : null}
      </div>

      {/* 步驟指示條（僅顯示進度，不讓使用者跳過） */}
      <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-2xl bg-[var(--paper)] p-1.5 text-center text-xs font-extrabold">
        <div
          className={`rounded-xl px-2 py-2 transition ${
            step === 1 ? "bg-[var(--accent)] text-white shadow-xs" : "text-[var(--ink-soft)]"
          }`}
        >
          1. 目的地與插座
        </div>
        <div
          className={`rounded-xl px-2 py-2 transition ${
            step === 2 ? "bg-[var(--accent)] text-white shadow-xs" : "text-[var(--ink-soft)]"
          }`}
        >
          2. 打包看看
        </div>
      </div>

      {/* 階段 1：目的地、插座實圖與小提醒 */}
      {step === 1 ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-[var(--ink-soft)]">
              選好要去哪裡，天氣、插座跟必帶文件都會先幫你整理好：
            </p>
            {!hasSwitchedTrip ? <GuidePointer text="點其他國家看看插座變化" /> : null}
          </div>

          <div className="flex flex-wrap gap-2">
            {DEMO_TRIPS.map((item) => {
              const selected = item.id === tripId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectTrip(item.id)}
                  className={`rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : !hasSwitchedTrip && item.id === "korea_winter"
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/50 text-[var(--accent-strong)] ring-2 ring-[var(--accent)]/20"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div className="space-y-3 rounded-2xl border border-[var(--line)] bg-[var(--paper)]/70 p-3.5">
            {/* 插座實圖 ＋ 電壓與氣溫 */}
            <div className="flex items-center gap-3 rounded-xl border border-[var(--line-soft)] bg-white p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={trip.plugImage}
                alt={`${trip.label} ${trip.plugTitle}`}
                className="h-16 w-16 shrink-0 rounded-xl border border-[var(--line-soft)] bg-[var(--paper)] object-contain p-1.5"
              />
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="text-xs font-black text-[var(--ink)]">{trip.plugTitle}</p>
                <p className="text-[11px] leading-4 text-[var(--ink-soft)]">{trip.plugNote}</p>
                <p className="pt-0.5 text-[11px] font-bold text-[var(--accent-strong)]">{trip.weather}</p>
              </div>
            </div>

            {/* 小提醒 */}
            <div className="rounded-xl border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-xs leading-5 text-[#92400e]">
              <span className="font-black">小提醒：</span>
              <span className="font-semibold">{trip.tip}</span>
            </div>

            {/* 自動帶出的必帶文件 */}
            <ul className="divide-y divide-[var(--line-soft)] rounded-xl border border-[var(--line-soft)] bg-white px-3">
              {trip.docs.map((doc) => (
                <li key={doc.name} className="flex items-start justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-xs font-extrabold text-[var(--ink)]">{doc.name}</p>
                    <p className="text-[11px] text-[var(--ink-muted)]">{doc.note}</p>
                  </div>
                  <span className="shrink-0 rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-[10px] font-extrabold text-[var(--accent-strong)]">
                    {doc.bag}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="flex flex-col items-center gap-2 pt-1">
            {hasSwitchedTrip ? <GuidePointer text="接下來點這裡「打包看看」" /> : null}
            <button
              type="button"
              onClick={() => setStep(2)}
              className="wire-btn wire-btn-primary w-full !min-h-[44px] text-sm"
            >
              下一步：打包看看 →
            </button>
          </div>
        </div>
      ) : null}

      {/* 階段 2：打包看看（一步步箭頭引導，體驗把長清單拆進小包有多輕鬆） */}
      {step === 2 ? (
        <div className="mt-4 flex flex-col gap-3">
          <p className="text-xs leading-5 font-semibold text-[var(--ink-soft)]">
            傳統清單全部擠在一起，看一眼就累。在這裡只要照著小包一袋一袋收，收完再整袋放進大行李箱就好：
          </p>

          {/* 小包：盥洗包 */}
          <div className="rounded-2xl border border-dashed border-[var(--accent)]/45 bg-[var(--accent-soft)]/25 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[var(--ink)]">
                小包：盥洗包 <span className="font-semibold text-[var(--ink-soft)]">（準備放進 28 吋行李箱）</span>
              </span>
              <span className="tabular text-[11px] font-extrabold text-[var(--accent-strong)]">
                {pouchCount}/2
              </span>
            </div>

            {guideStage === 0 ? (
              <div className="mt-2">
                <GuidePointer text="點一下「牙刷」收進盥洗包" />
              </div>
            ) : null}
            {guideStage === 1 ? (
              <div className="mt-2 flex justify-end">
                <GuidePointer text="再點一下「牙膏」收完這袋" />
              </div>
            ) : null}

            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleTapToothbrush}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
                  toothbrushDone
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/80 text-[var(--accent-strong)]"
                    : guideStage === 0
                      ? "border-[var(--accent)] bg-white text-[var(--ink)] ring-2 ring-[var(--accent)]/30"
                      : "border-[var(--line)] bg-white text-[var(--ink)]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    toothbrushDone
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--ink-muted)]/40 bg-white"
                  }`}
                >
                  {toothbrushDone ? <IconCheck size={11} /> : null}
                </span>
                <span className={toothbrushDone ? "line-through opacity-75" : ""}>牙刷</span>
              </button>

              <button
                type="button"
                onClick={handleTapToothpaste}
                className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
                  toothpasteDone
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/80 text-[var(--accent-strong)]"
                    : guideStage === 1
                      ? "border-[var(--accent)] bg-white text-[var(--ink)] ring-2 ring-[var(--accent)]/30"
                      : "border-[var(--line)] bg-white/70 text-[var(--ink-muted)]"
                }`}
              >
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded border ${
                    toothpasteDone
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--ink-muted)]/30 bg-white"
                  }`}
                >
                  {toothpasteDone ? <IconCheck size={11} /> : null}
                </span>
                <span className={toothpasteDone ? "line-through opacity-75" : ""}>牙膏</span>
              </button>
            </div>
          </div>

          {/* 大箱：28 吋行李箱 */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)]/70 p-3.5">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)]">
                <IconCatalog size={15} />
              </span>
              <span className="text-sm font-black text-[var(--ink)]">28 吋行李箱</span>
            </div>

            {guideStage === 2 ? (
              <div className="mt-2.5">
                <GuidePointer text="盥洗包收完了！點這裡整袋放進大箱" />
              </div>
            ) : null}

            <button
              type="button"
              onClick={handleTapPouchInSuitcase}
              disabled={guideStage !== 2}
              className={`mt-2 flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                pouchPacked
                  ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/60"
                  : guideStage === 2
                    ? "border-[var(--accent)] bg-white ring-2 ring-[var(--accent)]/30"
                    : "cursor-default border-[var(--line)] bg-white/75 opacity-80"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                  pouchPacked
                    ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                    : guideStage === 2
                      ? "border-[var(--accent)] bg-white"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]"
                }`}
              >
                {pouchPacked ? <IconCheck size={12} /> : guideStage < 2 ? <IconLock size={11} /> : null}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`text-xs font-extrabold ${pouchPacked ? "text-[var(--ink-muted)] line-through" : "text-[var(--ink)]"}`}>
                  盥洗包
                </p>
                <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                  {pouchPacked
                    ? "已整袋放進 28 吋行李箱！"
                    : guideStage === 2
                      ? "裡面的東西都收齊了，點這裡打勾"
                      : `等上面盥洗包收好（${pouchCount}/2），這裡就會亮起來`}
                </p>
              </div>
            </button>
          </div>

          {/* 完成全部引導後才出現的收尾行動按鈕 */}
          {guideStage === 3 ? (
            <div className="flex flex-col gap-2.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/35 p-4 text-center">
              <p className="text-sm font-black text-[var(--ink)]">
                就這麼簡單！把東西拆進小包，打包一點壓力都沒有
              </p>
              <p className="text-xs leading-5 text-[var(--ink-soft)]">
                收好的清單還會自動記在手機裡，也能直接分享給旅伴一起對。
              </p>
              {onFinish && !user ? (
                <button
                  type="button"
                  onClick={onFinish}
                  className="wire-btn wire-btn-primary mt-1 w-full !min-h-[44px] text-sm"
                >
                  去登入，開始整理我的行李 →
                </button>
              ) : (
                <Link
                  href={user ? "/new" : "/login?next=%2Fnew"}
                  className="wire-btn wire-btn-primary mt-1 w-full !min-h-[44px] text-sm"
                >
                  {user ? "開始整理我的行李 →" : "前往登入，開始整理我的行李 →"}
                </Link>
              )}
            </div>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
