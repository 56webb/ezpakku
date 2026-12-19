/** 僅允許 https:// 絕對網址（或站內以單一 / 開頭的相對路徑），防範 javascript: / data: 等 XSS 連結。 */
export function isSafeExternalUrl(raw: string, allowRelative = false): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (allowRelative && trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function toSafeHref(raw: string | null | undefined, allowRelative = false): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  return isSafeExternalUrl(trimmed, allowRelative) ? trimmed : null;
}
