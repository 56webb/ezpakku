import { describe, expect, it } from "vitest";
import {
  isEsimItemName,
  matchEsimRecommendations,
  normalizeEsimUrl,
  type EsimRecommendation,
} from "@/lib/esim-recommendations";

function makeRec(partial: Partial<EsimRecommendation>): EsimRecommendation {
  return {
    id: partial.id ?? "rec-1",
    scopeType: partial.scopeType ?? "country",
    scopeValue: partial.scopeValue ?? "日本",
    title: partial.title ?? "日本 eSIM 實測推薦",
    badge: partial.badge ?? "原生線路",
    shortPitch: partial.shortPitch ?? "實測東京大阪不斷線",
    detailPitch: partial.detailPitch ?? "實測 Docomo 原生線路，掃碼即可用。",
    blogUrl: partial.blogUrl ?? "/blog/japan-esim",
    ctaLabel: partial.ctaLabel ?? "看實測推薦",
    promoCode: partial.promoCode ?? "",
    sortOrder: partial.sortOrder ?? 10,
    isActive: partial.isActive ?? true,
    createdAt: "2026-12-18T00:00:00Z",
    updatedAt: "2026-12-18T00:00:00Z",
  };
}

describe("esim-recommendations", () => {
  const samplePool: EsimRecommendation[] = [
    makeRec({ id: "jp-2", scopeType: "country", scopeValue: "日本", title: "日本小資備案", sortOrder: 20, blogUrl: "/blog/jp-2" }),
    makeRec({ id: "jp-1", scopeType: "country", scopeValue: "日本", title: "日本首選實測", sortOrder: 10, blogUrl: "/blog/jp-1" }),
    makeRec({ id: "eu-1", scopeType: "region", scopeValue: "歐洲多國", title: "歐洲跨國 eSIM 實測", blogUrl: "/blog/eu-esim" }),
    makeRec({ id: "global-1", scopeType: "global", scopeValue: "", title: "全球通用 eSIM 攻略", blogUrl: "/blog/global-esim" }),
    makeRec({ id: "kr-inactive", scopeType: "country", scopeValue: "韓國", isActive: false, blogUrl: "/blog/kr-esim" }),
    makeRec({ id: "th-empty", scopeType: "country", scopeValue: "泰國", blogUrl: "" }),
  ];

  it("台灣國內旅程永遠不顯示 eSIM 推薦", () => {
    expect(matchEsimRecommendations("台北市", samplePool)).toEqual([]);
    expect(matchEsimRecommendations("花蓮縣", samplePool)).toEqual([]);
    expect(matchEsimRecommendations("台灣環島", samplePool)).toEqual([]);
  });

  it("精準國家優先命中並依 sortOrder 排序", () => {
    const matched = matchEsimRecommendations("東京", samplePool, 2);
    expect(matched.map((r) => r.id)).toEqual(["jp-1", "jp-2"]);
  });

  it("沒有精準國家時自動降級命中區域群組", () => {
    const matched = matchEsimRecommendations("法國 巴黎", samplePool, 2);
    expect(matched.map((r) => r.id)).toEqual(["eu-1"]);
  });

  it("沒有國家也沒有區域時降級命中全球預設", () => {
    const matched = matchEsimRecommendations("韓國 首爾", samplePool, 2);
    // 韓國專屬已停用且沒有東北亞區域，退回全球預設
    expect(matched.map((r) => r.id)).toEqual(["global-1"]);
  });

  it("停用或空白連結的項目不會被回傳", () => {
    const matched = matchEsimRecommendations("泰國 曼谷", samplePool, 2);
    expect(matched.map((r) => r.id)).toEqual(["global-1"]);
  });

  it("網址驗證允許站內 /blog 路徑與 https，拒絕不安全協定", () => {
    expect(normalizeEsimUrl("/blog/japan-esim")).toBe("/blog/japan-esim");
    expect(normalizeEsimUrl("https://ezpakku.vercel.app/blog/eu")).toBe("https://ezpakku.vercel.app/blog/eu");
    expect(normalizeEsimUrl("javascript:alert(1)")).toBeNull();
    expect(normalizeEsimUrl("//evil.com")).toBeNull();
    expect(normalizeEsimUrl("")).toBeNull();
  });

  it("正確辨識 SIM / eSIM / 網卡相關物品名稱", () => {
    expect(isEsimItemName("SIM / eSIM")).toBe(true);
    expect(isEsimItemName("eSIM QR Code 截圖")).toBe(true);
    expect(isEsimItemName("日本上網卡")).toBe(true);
    expect(isEsimItemName("護照")).toBe(false);
    expect(isEsimItemName("行動電源")).toBe(false);
  });
});
