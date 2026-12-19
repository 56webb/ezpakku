"use client";

import { useEffect, useRef, useState } from "react";
import { IconCheck, IconChevronDown } from "@/components/icons";
import { playCheckSound } from "@/lib/sound";

type DepartureGroup = {
  label: string;
  items: readonly { id: string; text: string; hint?: string }[];
};

const DEPARTURE_CHECKLIST: readonly DepartureGroup[] = [
  {
    label: "水電瓦斯與安全",
    items: [
      { id: "gas", text: "關閉瓦斯總開關" },
      { id: "plugs", text: "拔除高耗電或非必要插頭", hint: "熱水瓶、微波爐、吹風機、延長線" },
      { id: "lights_ac", text: "確認冷氣、電扇、除濕機與室內電燈全關" },
      { id: "water_tap", text: "關閉陽台或洗衣機水龍頭", hint: "防止出國期間水管爆裂漏水" },
      { id: "windows", text: "確認全室門窗、陽台落地窗與紗門已上鎖" },
    ],
  },
  {
    label: "垃圾、冰箱與衛生",
    items: [
      { id: "trash", text: "清空廚餘、垃圾桶與廁所垃圾", hint: "避免返家時異味或果蠅" },
      { id: "fridge", text: "清理冰箱容易過期的生鮮、牛奶與剩菜" },
      { id: "sink", text: "洗淨水槽碗盤並清理排水孔" },
      { id: "balcony_clothes", text: "收下陽台曬乾的衣服", hint: "避免出國期間下大雨淋濕" },
      { id: "washer", text: "確認洗衣機裡沒有忘記拿出的濕衣服" },
    ],
  },
  {
    label: "帳單、收件與毛孩植物",
    items: [
      { id: "bills", text: "確認水電、瓦斯、信用卡或手機帳單不會逾期" },
      { id: "parcels", text: "處理網購包裹、超商取貨期限或請人代收" },
      { id: "plants", text: "幫陽台與室內盆栽澆水或裝好自動給水" },
      { id: "pets", text: "確認寵物照護、旅館或自動餵食器電量與飲水" },
      { id: "spare_key", text: "備份備用鑰匙給親友或通知鄰居與管理室" },
    ],
  },
  {
    label: "出門前最後 30 秒",
    items: [
      { id: "battery", text: "確認手機、行動電源與耳機都已充飽電" },
      { id: "house_key", text: "確認家裡大門鑰匙或磁扣已帶在身上" },
      { id: "essentials", text: "最後確認護照、錢包、外幣與信用卡都在隨身包" },
      { id: "transport", text: "確認機場接送、高鐵或機捷時刻與報到時間" },
      { id: "photo_proof", text: "拍一張「瓦斯與門鎖已關」照片留存", hint: "專治上飛機後突然焦慮" },
    ],
  },
];

const TOTAL_ITEMS = DEPARTURE_CHECKLIST.reduce((sum, group) => sum + group.items.length, 0);

function storageKeyFor(journeyId: string): string {
  return `ezpakku:home-departure-checks:${journeyId}`;
}

function loadCheckedIds(journeyId: string): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKeyFor(journeyId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function HomeDepartureCard({
  journeyId,
  onOpenCalendarReminder,
}: {
  journeyId: string;
  onOpenCalendarReminder?: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [checkedIds, setCheckedIds] = useState<string[]>(() => loadCheckedIds(journeyId));
  const cardRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!expanded) return;
    const timer = window.setTimeout(() => {
      cardRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 60);
    return () => window.clearTimeout(timer);
  }, [expanded]);

  const checkedSet = new Set(checkedIds);
  const checkedCount = checkedIds.length;

  function toggleItem(id: string) {
    setCheckedIds((prev) => {
      const exists = prev.includes(id);
      const next = exists ? prev.filter((entry) => entry !== id) : [...prev, id];
      if (!exists) playCheckSound();
      try {
        window.localStorage.setItem(storageKeyFor(journeyId), JSON.stringify(next));
      } catch {
        // 忽略無痕模式或儲存空間限制
      }
      return next;
    });
  }

  return (
    <section
      ref={cardRef}
      aria-label="離家檢查"
      data-testid="home-departure-card"
      className="pack-bag-card scroll-mt-4 !border-[var(--line)] !bg-white"
    >
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-black text-[var(--ink)]">離家檢查</h3>
            <span className="rounded-full bg-[var(--paper-subtle)] px-2 py-0.5 text-[11px] font-bold text-[var(--ink-soft)]">
              出遠門參考 · 不計入行李進度
            </span>
          </div>
          <p className="mt-1 text-xs font-semibold text-[var(--ink-soft)]">
            關瓦斯、倒垃圾、鎖門窗等 {TOTAL_ITEMS} 項提醒（純參考，也可點選打勾{checkedCount > 0 ? ` · 已勾 ${checkedCount}/${TOTAL_ITEMS}` : ""}）
          </p>
        </div>
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--paper)] text-[var(--ink-soft)]">
          <IconChevronDown
            size={16}
            className={`transition-transform ${expanded ? "rotate-180" : ""}`}
          />
        </span>
      </button>

      {expanded ? (
        <div className="mt-3.5 space-y-3 border-t border-[var(--line-soft)] pt-3.5">
          {DEPARTURE_CHECKLIST.map((group) => (
            <div key={group.label} className="overflow-hidden rounded-2xl border border-[var(--line-soft)]">
              <p className="border-b border-[var(--line-soft)] bg-[var(--paper)] px-3 py-1.5 text-[11px] font-extrabold tracking-wide text-[var(--ink-muted)]">
                {group.label}
              </p>
              <ul className="divide-y divide-[var(--line-soft)] bg-white">
                {group.items.map((item) => {
                  const checked = checkedSet.has(item.id);
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => toggleItem(item.id)}
                        className="flex w-full items-start gap-2.5 px-3 py-2.5 text-left transition hover:bg-[var(--paper)]/60"
                      >
                        <span
                          className={`mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded border ${
                            checked
                              ? "border-[var(--accent)] bg-[var(--accent)] text-white"
                              : "border-[var(--ink-muted)]/40 bg-white"
                          }`}
                        >
                          {checked ? <IconCheck size={11} /> : null}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-bold leading-5 ${
                              checked ? "text-[var(--ink-muted)] line-through" : "text-[var(--ink)]"
                            }`}
                          >
                            {item.text}
                          </p>
                          {item.hint ? (
                            <p className="text-[11px] leading-4 text-[var(--ink-muted)]">{item.hint}</p>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            {onOpenCalendarReminder ? (
              <button
                type="button"
                onClick={onOpenCalendarReminder}
                className="wire-btn flex-1 !min-h-[40px] !text-xs"
              >
                加入出發前手機行事曆提醒（.ics）
              </button>
            ) : null}
            {checkedCount > 0 ? (
              <button
                type="button"
                onClick={() => {
                  setCheckedIds([]);
                  try {
                    window.localStorage.removeItem(storageKeyFor(journeyId));
                  } catch {
                    // ignore
                  }
                }}
                className="rounded-xl px-3 py-2 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink)]"
              >
                清除勾選
              </button>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
