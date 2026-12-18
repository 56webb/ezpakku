export type ClickSlot = "area_a" | "area_b" | "area_c" | "blog_cta";

export type ClickTrackPayload = {
  slot: ClickSlot;
  targetUrl: string;
  label?: string;
  country?: string;
  topic?: string;
};

/**
 * 背景無感紀錄攻略／導購點擊（使用 sendBeacon，完全不阻礙跳轉，管理員點擊會於伺服器端自動排除）
 */
export function trackGuideClick(payload: ClickTrackPayload): void {
  if (typeof window === "undefined") return;
  const targetUrl = payload.targetUrl.trim();
  if (!targetUrl) return;

  const body = JSON.stringify({
    slot: payload.slot,
    targetUrl: targetUrl.slice(0, 500),
    label: (payload.label ?? "").trim().slice(0, 140),
    country: (payload.country ?? "").trim().slice(0, 60),
    topic: (payload.topic ?? "").trim().slice(0, 40),
  });

  try {
    if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
      const blob = new Blob([body], { type: "application/json" });
      if (navigator.sendBeacon("/api/track", blob)) return;
    }
    void fetch("/api/track", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // 追蹤失敗不影響用戶跳轉
  }
}
