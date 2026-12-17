"use client";

import Link from "next/link";
import { useState } from "react";
import { IconCatalog, IconCheck, IconLock, IconUsers } from "@/components/icons";
import { playCheckSound } from "@/lib/sound";

type DemoTripId = "japan_drive" | "korea_winter" | "europe_city";

type DemoTrip = {
  id: DemoTripId;
  label: string;
  tag: string;
  weather: string;
  plug: string;
  alert: string;
  docs: { name: string; bag: "隨身" | "電子檔"; note: string }[];
};

const DEMO_TRIPS: readonly DemoTrip[] = [
  {
    id: "japan_drive",
    label: "日本・自駕",
    tag: "最多人易漏",
    weather: "預報 4–13°C · 1 天有雨",
    plug: "100V 兩孔扁插（免轉接頭）",
    alert: "日本不承認台灣國際駕照！必須帶「台灣駕照正本＋監理所日文譯本」",
    docs: [
      { name: "台灣駕照正本", bag: "隨身", note: "須與日文譯本同時出示" },
      { name: "駕照日文譯本", bag: "隨身", note: "當地買不到，系統自動鎖定防誤刪" },
      { name: "Visit Japan Web QR Code", bag: "電子檔", note: "自動歸類至「電子檔」專屬包" },
    ],
  },
  {
    id: "korea_winter",
    label: "韓國・冬季",
    tag: "氣溫把關",
    weather: "預報 -4–5°C · 2 天有雪",
    plug: "220V 雙圓孔（需轉接頭）",
    alert: "行動電源限隨身攜帶且須清楚標示容量，絕不可放進託運行李箱",
    docs: [
      { name: "韓國雙圓孔轉接頭", bag: "隨身", note: "依目的地電壓自動提醒" },
      { name: "護照正本", bag: "隨身", note: "效期須超過 6 個月（必帶鎖定）" },
      { name: "電子機票與住宿憑證", bag: "電子檔", note: "自動集中於「電子檔」包" },
    ],
  },
  {
    id: "europe_city",
    label: "歐洲・自由行",
    tag: "防偷防漏",
    weather: "去年同期 6–15°C · 16 天前自動換預報",
    plug: "230V 歐規雙圓孔（需轉接頭）",
    alert: "長途線強烈建議備妥申根旅平險保單電子檔與貼身防盜包",
    docs: [
      { name: "歐規轉接頭", bag: "隨身", note: "依國家規格自動帶入" },
      { name: "旅平險保單電子檔", bag: "電子檔", note: "歐洲海關抽查必備" },
      { name: "護照影本與大頭照", bag: "隨身", note: "遺失護照緊急補辦備用" },
    ],
  },
];

export function InteractiveDemo({ compact = false }: { compact?: boolean }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [tripId, setTripId] = useState<DemoTripId>("japan_drive");

  // 步驟 2 互動狀態：包中包防呆體驗
  const [pouchItems, setPouchItems] = useState({ toothbrush: false, toothpaste: false });
  const [pouchPacked, setPouchPacked] = useState(false);
  const [coatChecked, setCoatChecked] = useState(false);
  const [lockHint, setLockHint] = useState("");
  const [sealed, setSealed] = useState(false);

  const trip = DEMO_TRIPS.find((t) => t.id === tripId) ?? DEMO_TRIPS[0];
  const pouchDoneCount = (pouchItems.toothbrush ? 1 : 0) + (pouchItems.toothpaste ? 1 : 0);
  const pouchReady = pouchDoneCount === 2;
  const suitcaseDoneCount = (pouchPacked ? 1 : 0) + (coatChecked ? 1 : 0);
  const totalPercent = Math.round(((pouchDoneCount + suitcaseDoneCount) / 4) * 100);

  function togglePouchItem(key: "toothbrush" | "toothpaste") {
    if (sealed) return;
    setLockHint("");
    setPouchItems((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      if (!prev[key]) playCheckSound();
      if (!(next.toothbrush && next.toothpaste)) {
        setPouchPacked(false);
      }
      return next;
    });
  }

  function togglePouchInSuitcase() {
    if (sealed) return;
    if (!pouchReady) {
      setLockHint(`盥洗包還沒收完（目前 ${pouchDoneCount}/2），先把裡面的牙刷、牙膏打勾才會解鎖！`);
      return;
    }
    setLockHint("");
    setPouchPacked((prev) => {
      if (!prev) playCheckSound();
      return !prev;
    });
  }

  function toggleCoat() {
    if (sealed) return;
    setCoatChecked((prev) => {
      if (!prev) playCheckSound();
      return !prev;
    });
  }

  function handleSeal() {
    playCheckSound();
    setSealed(true);
    setStep(3);
  }

  function resetDemo() {
    setStep(1);
    setPouchItems({ toothbrush: false, toothpaste: false });
    setPouchPacked(false);
    setCoatChecked(false);
    setLockHint("");
    setSealed(false);
  }

  return (
    <section
      aria-label="EZpakku 30 秒互動試玩體驗"
      className={`rounded-3xl border border-[var(--line)] bg-white shadow-sm ${compact ? "p-4" : "p-5 sm:p-6"}`}
    >
      {/* 標題與步驟切換膠囊 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[11px] font-extrabold tracking-widest text-[var(--accent)]">
            INTERACTIVE DEMO · 免登入先玩 30 秒
          </p>
          <h2 className="mt-0.5 text-lg font-black text-[var(--ink)]">
            點點看，感受 EZpakku 怎麼治好打包焦慮
          </h2>
        </div>
        {sealed || step > 1 ? (
          <button
            type="button"
            onClick={resetDemo}
            className="rounded-full border border-[var(--line)] bg-[var(--paper)] px-3 py-1 text-xs font-bold text-[var(--ink-soft)] hover:text-[var(--ink)]"
          >
            重新試玩
          </button>
        ) : null}
      </div>

      {/* 3 關進度導覽 */}
      <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-2xl bg-[var(--paper)] p-1.5">
        {(
          [
            { id: 1, title: "1. 入境把關" },
            { id: 2, title: "2. 包中包防呆" },
            { id: 3, title: "3. 一鍵封箱" },
          ] as const
        ).map((tab) => {
          const active = step === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStep(tab.id)}
              className={`rounded-xl px-2 py-2 text-xs font-extrabold transition ${
                active
                  ? "bg-[var(--accent)] text-white shadow-xs"
                  : "text-[var(--ink-soft)] hover:bg-white/70 hover:text-[var(--ink)]"
              }`}
            >
              {tab.title}
            </button>
          );
        })}
      </div>

      {/* 關卡 1：選國家看自動把關 */}
      {step === 1 ? (
        <div className="mt-4 flex flex-col gap-3.5">
          <p className="text-xs font-semibold text-[var(--ink-soft)]">
            點一個目的地，看看系統會幫你抓出哪些「到了當地買不到」的關鍵規定：
          </p>
          <div className="flex flex-wrap gap-2">
            {DEMO_TRIPS.map((item) => {
              const selected = item.id === tripId;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTripId(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
                    selected
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:border-[var(--accent)]/50"
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                      selected ? "bg-white/20 text-white" : "bg-white text-[var(--ink-muted)]"
                    }`}
                  >
                    {item.tag}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)]/70 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[var(--ink)]">
              <span className="rounded-full bg-white px-2.5 py-1 border border-[var(--line-soft)]">
                {trip.weather}
              </span>
              <span className="rounded-full bg-white px-2.5 py-1 border border-[var(--line-soft)]">
                {trip.plug}
              </span>
            </div>

            <div className="rounded-xl border border-[#f5c2c7] bg-[#fff5f5] px-3 py-2 text-xs font-bold leading-5 text-[#9f1239]">
              把關提醒：{trip.alert}
            </div>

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

          <button
            type="button"
            onClick={() => setStep(2)}
            className="wire-btn wire-btn-primary w-full !min-h-[44px] text-sm"
          >
            下一關：親手玩「包中包防呆」 →
          </button>
        </div>
      ) : null}

      {/* 關卡 2：獨家包中包防呆互動 */}
      {step === 2 ? (
        <div className="mt-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <p className="font-semibold text-[var(--ink-soft)]">
              試著點看看大箱裡的「盥洗包」，再把下面盥洗包內的物品打勾！
            </p>
            <span className="tabular shrink-0 rounded-full bg-[var(--accent-soft)] px-2.5 py-0.5 font-extrabold text-[var(--accent-strong)]">
              進度 {totalPercent}%
            </span>
          </div>

          <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--paper-subtle)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${totalPercent}%` }}
            />
          </div>

          {/* 迷你 28 吋行李箱卡片 */}
          <div className="rounded-2xl border border-[var(--line)] bg-[var(--paper)]/60 p-3.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent-strong)]">
                  <IconCatalog size={16} />
                </span>
                <span className="text-sm font-black text-[var(--ink)]">28 吋行李箱</span>
              </div>
              <span className="rounded-full bg-[#fef3c7] px-2 py-0.5 text-[10px] font-extrabold text-[#92400e]">
                {sealed ? "已封箱" : "未封箱"}
              </span>
            </div>

            <div className="mt-2.5 space-y-2">
              {/* 子包：盥洗包（未收完時鎖定） */}
              <button
                type="button"
                onClick={togglePouchInSuitcase}
                className={`flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition ${
                  pouchPacked
                    ? "border-[var(--accent)]/40 bg-[var(--accent-soft)]/50"
                    : pouchReady
                      ? "border-[var(--accent)] bg-white ring-2 ring-[var(--accent)]/20"
                      : "border-[var(--line)] bg-white/80"
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    pouchPacked
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : pouchReady
                        ? "border-[var(--accent)] bg-white"
                        : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink-muted)]"
                  }`}
                >
                  {pouchPacked ? <IconCheck size={12} /> : !pouchReady ? <IconLock size={11} /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className={`text-xs font-extrabold ${pouchPacked ? "text-[var(--ink-muted)] line-through" : "text-[var(--ink)]"}`}>
                    盥洗包（包中包）
                  </p>
                  <p className="text-[11px] font-semibold text-[var(--ink-soft)]">
                    {pouchPacked
                      ? "已打包完畢並放進 28 吋行李箱"
                      : pouchReady
                        ? "已解鎖！點這裡打勾放進大箱"
                        : `尚未打包完畢（${pouchDoneCount}/2），打包完才能打勾`}
                  </p>
                </div>
              </button>

              {/* 一般物品：厚外套 */}
              <button
                type="button"
                onClick={toggleCoat}
                className="flex w-full items-center gap-2.5 rounded-xl border border-[var(--line-soft)] bg-white px-3 py-2.5 text-left transition hover:border-[var(--accent)]/40"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                    coatChecked
                      ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                      : "border-[var(--ink-muted)]/40 bg-white"
                  }`}
                >
                  {coatChecked ? <IconCheck size={12} /> : null}
                </span>
                <span className={`text-xs font-extrabold ${coatChecked ? "text-[var(--ink-muted)] line-through" : "text-[var(--ink)]"}`}>
                  厚外套
                </span>
              </button>
            </div>

            {lockHint ? (
              <p className="mt-2 rounded-lg bg-[#fff7ed] px-2.5 py-1.5 text-[11px] font-bold text-[#9a3412]">
                {lockHint}
              </p>
            ) : null}
          </div>

          {/* 迷你子包：盥洗包 */}
          <div className="rounded-2xl border border-dashed border-[var(--accent)]/45 bg-[var(--accent-soft)]/25 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-[var(--ink)]">
                盥洗包 <span className="font-semibold text-[var(--ink-soft)]">· 放進「28 吋行李箱」</span>
              </span>
              <span className="tabular text-[11px] font-extrabold text-[var(--accent-strong)]">
                {pouchDoneCount}/2
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(
                [
                  { key: "toothbrush", label: "牙刷" },
                  { key: "toothpaste", label: "牙膏" },
                ] as const
              ).map((entry) => {
                const checked = pouchItems[entry.key];
                return (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => togglePouchItem(entry.key)}
                    className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-extrabold transition ${
                      checked
                        ? "border-[var(--accent)] bg-[var(--accent-soft)]/70 text-[var(--accent-strong)]"
                        : "border-[var(--line)] bg-white text-[var(--ink)] hover:border-[var(--accent)]"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                        checked
                          ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                          : "border-[var(--ink-muted)]/40 bg-white"
                      }`}
                    >
                      {checked ? <IconCheck size={11} /> : null}
                    </span>
                    <span className={checked ? "line-through opacity-75" : ""}>{entry.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSeal}
            className={`wire-btn w-full !min-h-[44px] text-sm ${
              totalPercent === 100 ? "wire-btn-primary" : ""
            }`}
          >
            {totalPercent === 100
              ? "全部收好了！按一下「一鍵封箱」 →"
              : "直接體驗下一關：一鍵封箱 →"}
          </button>
        </div>
      ) : null}

      {/* 關卡 3：封箱完成與行動引導 */}
      {step === 3 ? (
        <div className="mt-4 flex flex-col items-center gap-3.5 rounded-2xl border border-[var(--accent)]/30 bg-[var(--accent-soft)]/35 p-5 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent)] text-white shadow-sm">
            <IconCheck size={24} />
          </span>
          <div className="space-y-1">
            <p className="text-base font-black text-[var(--ink)]">28 吋行李箱・已封箱鎖定！</p>
            <p className="text-xs leading-6 text-[var(--ink-soft)]">
              不用再反覆打開行李箱懷疑有沒有漏帶。打包完也能一鍵產生唯讀或共編連結，和旅伴一起核對進度。
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] font-bold text-[var(--accent-strong)]">
            <span className="rounded-full bg-white px-2.5 py-1 border border-[var(--accent)]/20">
              10 大分類由上而下排好
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 border border-[var(--accent)]/20">
              <IconUsers size={11} className="mr-1 inline" />
              旅伴即時共編
            </span>
            <span className="rounded-full bg-white px-2.5 py-1 border border-[var(--accent)]/20">
              免下載手機打開即用
            </span>
          </div>
          <div className="flex w-full flex-col gap-2 pt-1 sm:flex-row">
            <Link href="/new" className="wire-btn wire-btn-primary flex-1 !min-h-[44px] text-sm">
              開始建立我的打包清單 →
            </Link>
            <button type="button" onClick={resetDemo} className="wire-btn !min-h-[44px] text-xs sm:w-32">
              再玩一次
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
