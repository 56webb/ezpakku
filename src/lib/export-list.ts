/**
 * 清單匯出（純文字 .txt、列印／PDF）與「出發前行事曆提醒（.ics）」工具模組。
 */

import { formatRange } from "@/lib/dates";
import type { Bag, Journey, JourneyItem } from "@/lib/types";

export type ItemNameResolver = (item: JourneyItem) => string;

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n|\r|\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeFilename(raw: string): string {
  const cleaned = raw.trim().replace(/[\\/:*?"<>|]+/g, "_");
  return cleaned || "EZpakku_清單";
}

/**
 * 產生結構清楚的純文字打包清單（可用於複製貼進 LINE 或下載 .txt）。
 */
export function buildPackingText(
  journey: Journey,
  bags: Bag[],
  rows: JourneyItem[],
  resolveName: ItemNameResolver,
): string {
  const checkedCount = rows.filter((row) => row.isChecked).length;
  const totalProgress = rows.length === 0 ? 0 : Math.round((checkedCount / rows.length) * 100);
  const lines: string[] = [
    `【EZpakku】${journey.name}`,
    `${journey.location || "未設定地點"} · ${formatRange(journey.startDate, journey.endDate)}（${journey.days} 天）`,
    `總進度：${checkedCount}/${rows.length} 件（${totalProgress}%）`,
    "",
  ];

  for (const bag of bags) {
    const bagRows = rows.filter((row) => row.bagId === bag.id);
    const parent = bag.parentBagId ? bags.find((candidate) => candidate.id === bag.parentBagId) : null;
    const parentHint = parent ? `（放進「${parent.name}」）` : "";
    const sealHint = bag.sealed ? " [已封箱]" : "";
    lines.push(
      `▸ ${bag.name}${parentHint}${sealHint}（${bagRows.filter((r) => r.isChecked).length}/${bagRows.length}）`,
    );
    for (const item of bagRows) {
      const mark = item.isChecked ? "☑" : "☐";
      const qty = item.quantity && item.quantity > 1 ? ` ×${item.quantity}` : "";
      const note = item.note ? `（${item.note}）` : "";
      lines.push(`  ${mark} ${resolveName(item)}${qty}${note}`);
    }
    lines.push("");
  }

  return lines.join("\n").trim();
}

/**
 * 下載純文字清單（.txt）。
 */
export function downloadPackingTextFile(
  journey: Journey,
  bags: Bag[],
  rows: JourneyItem[],
  resolveName: ItemNameResolver,
) {
  const text = buildPackingText(journey, bags, rows, resolveName);
  const blob = new Blob([`\uFEFF${text}`], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${sanitizeFilename(journey.name)}_打包清單.txt`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * 開啟乾淨可列印／存成 PDF 的清單預覽視窗。
 */
export function openPrintablePackingList(
  journey: Journey,
  bags: Bag[],
  rows: JourneyItem[],
  resolveName: ItemNameResolver,
): boolean {
  if (typeof window === "undefined") return false;
  const popup = window.open("", "_blank", "noopener,noreferrer");
  if (!popup) return false;

  const checkedCount = rows.filter((row) => row.isChecked).length;
  const sectionsHtml = bags
    .map((bag) => {
      const bagRows = rows.filter((row) => row.bagId === bag.id);
      const parent = bag.parentBagId ? bags.find((c) => c.id === bag.parentBagId) : null;
      const itemsHtml =
        bagRows.length > 0
          ? bagRows
              .map((item) => {
                const qty = item.quantity && item.quantity > 1 ? ` <span class="qty">×${item.quantity}</span>` : "";
                const note = item.note ? `<div class="note">${escapeHtml(item.note)}</div>` : "";
                return `<li class="${item.isChecked ? "done" : ""}">
                  <span class="box">${item.isChecked ? "✓" : ""}</span>
                  <div class="info"><strong>${escapeHtml(resolveName(item))}</strong>${qty}${note}</div>
                </li>`;
              })
              .join("")
          : `<li class="empty">尚無物品</li>`;

      return `<section class="bag">
        <h2>
          <span>${escapeHtml(bag.name)}${parent ? ` <small>放進「${escapeHtml(parent.name)}」</small>` : ""}</span>
          <span class="meta">${bag.sealed ? "已封箱 · " : ""}${bagRows.filter((r) => r.isChecked).length}/${bagRows.length}</span>
        </h2>
        <ul>${itemsHtml}</ul>
      </section>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(journey.name)} · EZpakku 打包清單</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif; color: #162621; margin: 0; padding: 24px; background: #fff; }
    .wrap { max-width: 720px; margin: 0 auto; }
    header { border-bottom: 2px solid #1c6b4e; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; gap: 12px; flex-wrap: wrap; }
    h1 { margin: 0; font-size: 22px; }
    .sub { margin: 4px 0 0; font-size: 13px; color: #546861; }
    .print-btn { border: none; background: #1c6b4e; color: #fff; font-weight: 700; font-size: 13px; padding: 9px 16px; border-radius: 10px; cursor: pointer; }
    .bag { border: 1px solid #dbe4df; border-radius: 14px; padding: 14px 16px; margin-bottom: 14px; break-inside: avoid; }
    .bag h2 { margin: 0 0 10px; font-size: 15px; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .bag h2 small { font-size: 11px; color: #546861; font-weight: 600; }
    .meta { font-size: 12px; color: #1c6b4e; font-weight: 700; }
    ul { list-style: none; padding: 0; margin: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 8px 16px; }
    li { display: flex; align-items: flex-start; gap: 8px; font-size: 13.5px; line-height: 1.4; }
    li.done strong { text-decoration: line-through; color: #7a8d86; }
    li.empty { color: #8c9e97; font-size: 12.5px; }
    .box { width: 16px; height: 16px; border: 1.6px solid #1c6b4e; border-radius: 4px; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; color: #1c6b4e; flex-shrink: 0; margin-top: 2px; }
    .qty { display: inline-block; background: #e8f3ee; color: #14523b; font-size: 11px; font-weight: 700; padding: 0 6px; border-radius: 999px; margin-left: 4px; }
    .note { font-size: 11.5px; color: #5e726b; margin-top: 2px; }
    @media print { .print-btn { display: none; } body { padding: 8px; } }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <div>
        <h1>${escapeHtml(journey.name)}</h1>
        <p class="sub">${escapeHtml(journey.location || "未設定地點")} · ${escapeHtml(formatRange(journey.startDate, journey.endDate))}（${journey.days} 天）· 已收 ${checkedCount}/${rows.length} 件</p>
      </div>
      <button class="print-btn" onclick="window.print()">列印 / 存成 PDF</button>
    </header>
    ${sectionsHtml}
  </div>
</body>
</html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}

/**
 * 依據 ISO 日期（YYYY-MM-DD）增減天數，回傳 YYYY-MM-DD。
 */
export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!m) return isoDate;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + deltaDays);
  const y = dt.getFullYear();
  const mo = String(dt.getMonth() + 1).padStart(2, "0");
  const d = String(dt.getDate()).padStart(2, "0");
  return `${y}-${mo}-${d}`;
}

/**
 * 產生標準 RFC 5545 行事曆檔（.ics），提醒用戶出門前收拾剩餘物品。
 */
export function buildDepartureCalendarIcs(params: {
  journey: Journey;
  bags: Bag[];
  remainingItems: JourneyItem[];
  resolveName: ItemNameResolver;
  reminderDate: string; // YYYY-MM-DD
  reminderTime: string; // HH:MM
}): string {
  const { journey, bags, remainingItems, resolveName, reminderDate, reminderTime } = params;
  const dateCompact = reminderDate.replace(/-/g, "");
  const [hhRaw = "07", mmRaw = "00"] = reminderTime.split(":");
  const hh = hhRaw.padStart(2, "0");
  const mm = mmRaw.padStart(2, "0");

  // 活動長度設為 30 分鐘
  const startTotalMin = Number(hh) * 60 + Number(mm);
  const endTotalMin = Math.min(23 * 60 + 59, startTotalMin + 30);
  const endH = String(Math.floor(endTotalMin / 60)).padStart(2, "0");
  const endM = String(endTotalMin % 60).padStart(2, "0");

  const dtStart = `${dateCompact}T${hh}${mm}00`;
  const dtEnd = `${dateCompact}T${endH}${endM}00`;

  const now = new Date();
  const dtStamp =
    `${now.getUTCFullYear()}` +
    `${String(now.getUTCMonth() + 1).padStart(2, "0")}` +
    `${String(now.getUTCDate()).padStart(2, "0")}T` +
    `${String(now.getUTCHours()).padStart(2, "0")}` +
    `${String(now.getUTCMinutes()).padStart(2, "0")}` +
    `${String(now.getUTCSeconds()).padStart(2, "0")}Z`;

  const itemLines =
    remainingItems.length > 0
      ? remainingItems.map((item) => {
          const bagName = bags.find((b) => b.id === item.bagId)?.name ?? "隨身";
          const qty = item.quantity && item.quantity > 1 ? ` ×${item.quantity}` : "";
          return `・${resolveName(item)}${qty}（放進：${bagName}）`;
        })
      : ["・檢查護照、錢包、手機充電器與所有已封箱包包"];

  const description = [
    `【EZpakku 出發前最後確認】`,
    `旅程：${journey.name}（${journey.location || "未設定地點"}）`,
    "",
    remainingItems.length > 0 ? `出門前別忘記放進包包的物品（共 ${remainingItems.length} 件）：` : "出發前最後檢查：",
    ...itemLines,
  ].join("\n");

  const summary = `出發前最後確認：${journey.name}`;
  const uid = `ezpakku-${journey.id}-${dateCompact}${hh}${mm}@ezpakku.vercel.app`;

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EZpakku//Packing Reminder//ZH-TW",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(summary)}`,
    `DESCRIPTION:${escapeIcsText(description)}`,
    journey.location ? `LOCATION:${escapeIcsText(journey.location)}` : null,
    "BEGIN:VALARM",
    "TRIGGER:-PT15M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escapeIcsText(summary)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .filter((line): line is string => line !== null)
    .join("\r\n");
}

/**
 * 下載並喚起手機行事曆匯入（.ics）。
 */
export function downloadDepartureCalendarIcs(params: {
  journey: Journey;
  bags: Bag[];
  remainingItems: JourneyItem[];
  resolveName: ItemNameResolver;
  reminderDate: string;
  reminderTime: string;
}) {
  const ics = buildDepartureCalendarIcs(params);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${sanitizeFilename(params.journey.name)}_出發前提醒.ics`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
