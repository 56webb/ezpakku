/** 物品數量預設與雲端同步工具（1–99 整數） */

const QTY_PREFIX_RE = /^\[qty:(\d{1,2})\]\s*/;

export function clampQuantity(value: unknown): number {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num < 1) return 1;
  if (num > 99) return 99;
  return num;
}

/** 依物品名稱與旅程天數決定預設數量（消耗型衣物與隱形眼鏡自動依天數計算，其餘為 1） */
export function defaultQuantityForItem(name: string, days: number): number {
  const safeDays = Math.max(1, Math.min(60, Math.round(Number(days) || 1)));
  const trimmed = name.trim();
  if (trimmed === "內褲" || trimmed === "襪子" || trimmed === "襪子組") {
    return clampQuantity(safeDays + 1);
  }
  if (trimmed === "上衣" || trimmed === "免洗內褲" || trimmed === "隱形眼鏡") {
    return clampQuantity(safeDays);
  }
  return 1;
}

/** 寫入雲端 note 時將大於 1 的數量編碼為前綴，確保免資料庫改表也能跨裝置同步 */
export function encodeNoteWithQuantity(note: string, quantity?: number): string {
  const cleanNote = (note ?? "").replace(QTY_PREFIX_RE, "").trim();
  const qty = clampQuantity(quantity ?? 1);
  if (qty <= 1) return cleanNote;
  return cleanNote ? `[qty:${qty}] ${cleanNote}` : `[qty:${qty}]`;
}

/** 從雲端 note 還原數量與乾淨備註 */
export function decodeNoteWithQuantity(rawNote: string | null | undefined): {
  note: string;
  quantity: number;
} {
  const text = rawNote ?? "";
  const match = text.match(QTY_PREFIX_RE);
  if (!match) return { note: text, quantity: 1 };
  const quantity = clampQuantity(Number(match[1]));
  const note = text.slice(match[0].length);
  return { note, quantity };
}
