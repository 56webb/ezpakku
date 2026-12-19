import { describe, expect, it } from "vitest";
import { isBagAllowedForPrefs, isForbidCheckedItem, resolveBagIndex } from "@/lib/bag-prefs";
import { computeBagSafetyHints } from "@/lib/safety-hints";

describe("resolveBagIndex", () => {
  const bags = [
    { type: "sling" as const, kind: "personal" },
    { type: "backpack" as const, kind: "other" },
    { type: "suitcase" as const, kind: "checked" },
  ];

  it("衣物志願：行李箱 > 後揹包 > 隨身包", () => {
    expect(resolveBagIndex(["suitcase", "backpack", "sling"], bags)).toBe(2);
  });

  it("行動電源志願：後揹包優先，不進託運箱", () => {
    expect(resolveBagIndex(["backpack", "anti_theft", "sling"], bags)).toBe(1);
  });

  it("證件志願：沒有防盜包時退到後揹包或隨身包", () => {
    expect(resolveBagIndex(["anti_theft", "wallet", "backpack", "sling"], bags)).toBe(1);
  });

  it("personal 別名會對到現有隨身類型", () => {
    expect(resolveBagIndex(["personal"], bags, "personal")).toBe(0);
  });
});

describe("isBagAllowedForPrefs & safety tags", () => {
  it("essential_docs 與純 digital_docs 永不允許進入 kind=checked 託運箱", () => {
    expect(isForbidCheckedItem(["essential_docs"], ["anti_theft", "wallet", "backpack"])).toBe(true);
    expect(
      isBagAllowedForPrefs("suitcase", ["anti_theft", "wallet", "backpack"], "checked", ["essential_docs"]),
    ).toBe(false);
    expect(isBagAllowedForPrefs("suitcase", ["digital_docs"], "checked", [])).toBe(false);
    expect(isBagAllowedForPrefs("backpack", ["digital_docs"], "personal", [])).toBe(false);
    expect(isBagAllowedForPrefs("digital_docs", ["digital_docs"], "digital", [])).toBe(true);
  });

  it("廉航登機箱 (type=suitcase, kind=carryon) 放行允許 carryon_case 的隨身貴重物品", () => {
    expect(
      isBagAllowedForPrefs("suitcase", ["carryon_case", "backpack"], "carryon", ["device"]),
    ).toBe(true);
    expect(
      isBagAllowedForPrefs("suitcase", ["carryon_case", "backpack"], "checked", ["device"]),
    ).toBe(false);
  });

  it("computeBagSafetyHints 對齊 SAFETY_TAGS 的 forbidChecked 與 liquids", () => {
    const checkedHints = computeBagSafetyHints(
      "suitcase",
      [
        { name: "護照正本", tags: ["essential_docs"] },
        { name: "個人處方藥", tags: ["essential_docs"] },
        { name: "筆電", tags: ["device", "lithium"] },
      ],
      "checked",
    );
    expect(checkedHints.some((h) => h.id === "no-checked-battery" && h.message.includes("護照正本"))).toBe(
      true,
    );

    const liquidHints = computeBagSafetyHints(
      "backpack",
      [{ name: "眼藥水", tags: ["liquids"] }],
      "carryon",
    );
    expect(liquidHints.some((h) => h.id === "liquid-100ml")).toBe(true);
  });
});
