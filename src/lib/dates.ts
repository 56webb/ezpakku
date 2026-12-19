export function todayISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function addDays(isoDate: string, days: number): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return todayISO(date);
}

export function formatRange(start: string, end: string): string {
  return `${start.replaceAll("-", "/")} – ${end.replaceAll("-", "/")}`;
}

export const MIN_TRAVEL_YEAR = 2000;
export const MAX_TRAVEL_YEAR = 2100;

export function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

/** 驗證出發日是否必填、格式合法且年份介於 2000–2100；允許過去日期並標記 isPast。 */
export function validateTravelDate(
  value: string,
  now = new Date(),
): { ok: true; isPast: boolean } | { ok: false; reason: string } {
  const trimmed = value.trim();
  if (!trimmed) {
    return { ok: false, reason: "請填寫出發日" };
  }
  if (!isIsoDate(trimmed)) {
    return { ok: false, reason: "出發日格式不正確" };
  }
  const year = Number(trimmed.slice(0, 4));
  if (year < MIN_TRAVEL_YEAR || year > MAX_TRAVEL_YEAR) {
    return { ok: false, reason: `出發年份需介於 ${MIN_TRAVEL_YEAR} 到 ${MAX_TRAVEL_YEAR} 年之間` };
  }
  return { ok: true, isPast: trimmed < todayISO(now) };
}
