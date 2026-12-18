import { describe, expect, it } from "vitest";
import {
  isEsimItemName,
  matchContextualGuides,
  matchDigitalCardGuide,
  matchEntryGuides,
  matchEsimRecommendations,
  matchGuideForItem,
  normalizeEsimUrl,
  type EsimRecommendation,
} from "@/lib/esim-recommendations";

function makeRec(partial: Partial<EsimRecommendation>): EsimRecommendation {
  return {
    id: partial.id ?? "rec-1",
    topic: partial.topic ?? "esim",
    scopeType: partial.scopeType ?? "country",
    scopeValue: partial.scopeValue ?? "日本",
    title: partial.title ?? "日本 eSIM 實測推薦",
    badge: partial.badge ?? "原生線路",
    shortPitch: partial.shortPitch ?? "實測東京大阪不斷線",
    detailPitch: partial.detailPitch ?? "實測 Docomo 原生線路，掃碼即可用。",
    blogUrl: partial.blogUrl ?? "/blog/japan-esim",
    ctaLabel: partial.ctaLabel ?? "看實測攻略",
    promoCode: partial.promoCode ?? "",
    matchKeywords: partial.matchKeywords ?? "",
    triggerCondition: partial.triggerCondition ?? "always",
    sortOrder: partial.sortOrder ?? 10,
    isActive: partial.isActive ?? true,
    createdAt: "2026-12-18T00:00:00Z",
    updatedAt: "2026-12-18T00:00:00Z",
  };
}

describe("esim-recommendations & multi-topic travel guides", () => {
  const samplePool: EsimRecommendation[] = [
    makeRec({ id: "jp-2", topic: "esim", scopeType: "country", scopeValue: "日本", title: "日本小資備案", sortOrder: 20, blogUrl: "/blog/jp-2" }),
    makeRec({ id: "jp-1", topic: "esim", scopeType: "country", scopeValue: "日本", title: "日本首選實測", sortOrder: 10, blogUrl: "/blog/jp-1" }),
    makeRec({ id: "eu-esim", topic: "esim", scopeType: "region", scopeValue: "歐洲多國", title: "歐洲跨國 eSIM 實測", sortOrder: 10, blogUrl: "/blog/eu-esim" }),
    makeRec({ id: "eu-sec", topic: "security", scopeType: "region", scopeValue: "歐洲多國", title: "歐洲防偷配件實測", sortOrder: 12, blogUrl: "/blog/eu-security" }),
    makeRec({ id: "global-adapter", topic: "adapter", scopeType: "global", scopeValue: "", title: "萬國轉接頭怎麼挑", triggerCondition: "high_voltage", sortOrder: 15, blogUrl: "/blog/adapter" }),
    makeRec({ id: "global-flight", topic: "flight", scopeType: "global", scopeValue: "", title: "長途飛行救命神器", triggerCondition: "long_haul", sortOrder: 18, blogUrl: "/blog/flight" }),
    makeRec({ id: "global-kids", topic: "kids", scopeType: "global", scopeValue: "", title: "親子出國必帶清單", triggerCondition: "with_kids", sortOrder: 19, blogUrl: "/blog/kids" }),
    makeRec({ id: "global-packing", topic: "packing", scopeType: "global", scopeValue: "", title: "我的包中包收納神器", sortOrder: 25, blogUrl: "/blog/packing" }),
    makeRec({ id: "global-esim", topic: "esim", scopeType: "global", scopeValue: "", title: "全球通用 eSIM 攻略", sortOrder: 30, blogUrl: "/blog/global-esim" }),
    makeRec({ id: "kr-inactive", topic: "esim", scopeType: "country", scopeValue: "韓國", isActive: false, blogUrl: "/blog/kr-esim" }),
    makeRec({ id: "th-empty", topic: "esim", scopeType: "country", scopeValue: "泰國", blogUrl: "" }),
  ];

  it("台灣國內旅程永遠不顯示推薦", () => {
    expect(matchEsimRecommendations("台北市", samplePool)).toEqual([]);
    expect(matchEsimRecommendations("花蓮縣", samplePool)).toEqual([]);
    expect(matchEsimRecommendations("台灣環島", samplePool)).toEqual([]);
  });

  it("日本 100V 不會觸發 220V 轉接頭與長途飛行，但會命中日本 eSIM 與包中包", () => {
    const matched = matchContextualGuides({ location: "東京", children: 0 }, samplePool);
    const ids = matched.map((r) => r.id);
    expect(ids).toContain("jp-1");
    expect(ids).toContain("jp-2");
    expect(ids).toContain("global-packing");
    expect(ids).not.toContain("global-adapter");
    expect(ids).not.toContain("global-flight");
    expect(ids).not.toContain("global-kids");
  });

  it("帶小孩去東京會自動觸發親子攻略", () => {
    const matched = matchContextualGuides({ location: "東京", children: 1 }, samplePool);
    expect(matched.map((r) => r.id)).toContain("global-kids");
  });

  it("去法國巴黎自動觸發歐洲 eSIM、歐洲防偷、220V 轉接頭與長途飛行", () => {
    const matched = matchContextualGuides({ location: "法國 巴黎" }, samplePool);
    const ids = matched.map((r) => r.id);
    expect(ids).toContain("eu-esim");
    expect(ids).toContain("eu-sec");
    expect(ids).toContain("global-adapter");
    expect(ids).toContain("global-flight");
  });

  it("A 區物品關鍵字精準配對（不同物品拿到各自對應的部落格文章）", () => {
    const guides = matchContextualGuides({ location: "法國 巴黎" }, samplePool);
    expect(matchGuideForItem("SIM / eSIM", guides)?.blogUrl).toBe("/blog/eu-esim");
    expect(matchGuideForItem("手機背繩", guides)?.blogUrl).toBe("/blog/eu-security");
    expect(matchGuideForItem("萬國轉接頭", guides)?.blogUrl).toBe("/blog/adapter");
    expect(matchGuideForItem("衣物壓縮袋", guides)?.blogUrl).toBe("/blog/packing");
    expect(matchGuideForItem("護照", guides)).toBeNull();
  });

  it("B 區電子檔優先顯示 eSIM，C 區入境須知優先呈現不同主題最多 3 張", () => {
    const guides = matchContextualGuides({ location: "法國 巴黎" }, samplePool);
    expect(matchDigitalCardGuide(guides)?.id).toBe("eu-esim");
    const entry = matchEntryGuides(guides, 3);
    expect(entry).toHaveLength(3);
    expect(new Set(entry.map((e) => e.topic)).size).toBe(3);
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
  });
});
