import { describe, expect, it } from "vitest";
import type { CatalogAffiliate, CatalogItemCountryLink } from "@/lib/catalog/types";
import { resolveCountryLinkForItem } from "@/lib/item-country-links";

const affiliates = new Map<string, CatalogAffiliate>([
  [
    "aff-saily",
    {
      id: "aff-saily",
      key: "saily",
      label: "Saily 全球",
      url: "https://saily.example.org/global",
      platform: "Saily",
      buttonText: "全球推薦",
      isActive: true,
    },
  ],
  [
    "aff-jp",
    {
      id: "aff-jp",
      key: "klook-jp",
      label: "日本 Klook eSIM",
      url: "https://klook.example.org/jp-esim",
      platform: "Klook",
      buttonText: "",
      isActive: true,
    },
  ],
  [
    "aff-asia",
    {
      id: "aff-asia",
      key: "asia-esim",
      label: "亞洲多國 eSIM",
      url: "https://ubigi.example.org/asia",
      platform: "Ubigi",
      buttonText: "",
      isActive: true,
    },
  ],
]);

const countryLinks: CatalogItemCountryLink[] = [
  {
    id: "cl-jp-2",
    itemId: "item-esim",
    countryCode: "JP",
    affiliateId: "aff-saily",
    guideUrl: "https://ezpakku.vercel.app/blog/jp-backup",
    buttonText: "備選日本",
    priority: 20,
  },
  {
    id: "cl-jp-1",
    itemId: "item-esim",
    countryCode: "JP",
    affiliateId: "aff-jp",
    guideUrl: "https://ezpakku.vercel.app/blog/jp-esim",
    buttonText: "",
    priority: 10,
  },
  {
    id: "cl-asia",
    itemId: "item-esim",
    countryCode: "ASIA",
    affiliateId: "aff-asia",
    guideUrl: "https://ezpakku.vercel.app/blog/asia-esim",
    buttonText: "",
    priority: 10,
  },
];

describe("resolveCountryLinkForItem", () => {
  it("精確比對國碼並依 priority 排序顯示第一筆", () => {
    const res = resolveCountryLinkForItem({
      itemId: "item-esim",
      itemName: "eSIM",
      location: "東京",
      countryLinks,
      affiliatesById: affiliates,
      defaultAffiliateUrl: "https://saily.example.org/global",
      defaultButtonText: "推薦",
      defaultGuideUrl: null,
    });
    expect(res.matchedScope).toBe("country");
    expect(res.countryCode).toBe("JP");
    expect(res.affiliateUrl).toBe("https://klook.example.org/jp-esim");
    expect(res.guideUrl).toBe("https://ezpakku.vercel.app/blog/jp-esim");
    expect(res.buttonText).toBe("日本 eSIM 購買");
  });

  it("無精確國碼時退回區域對照（如泰國 -> ASIA）", () => {
    const res = resolveCountryLinkForItem({
      itemId: "item-esim",
      itemName: "eSIM",
      location: "曼谷",
      countryLinks,
      affiliatesById: affiliates,
      defaultAffiliateUrl: "https://saily.example.org/global",
      defaultButtonText: "推薦",
      defaultGuideUrl: null,
    });
    expect(res.matchedScope).toBe("region");
    expect(res.countryCode).toBe("TH");
    expect(res.affiliateUrl).toBe("https://ubigi.example.org/asia");
    expect(res.buttonText).toBe("亞洲 eSIM 購買");
  });

  it("未對照國家（如冰島）退回物品預設連結", () => {
    const res = resolveCountryLinkForItem({
      itemId: "item-esim",
      itemName: "eSIM",
      location: "冰島",
      countryLinks,
      affiliatesById: affiliates,
      defaultAffiliateUrl: "https://saily.example.org/global",
      defaultButtonText: "推薦",
      defaultGuideUrl: "https://ezpakku.vercel.app/blog/global-esim",
    });
    expect(res.matchedScope).toBe("default");
    expect(res.countryCode).toBe("IS");
    expect(res.affiliateUrl).toBe("https://saily.example.org/global");
    expect(res.guideUrl).toBe("https://ezpakku.vercel.app/blog/global-esim");
  });
});
