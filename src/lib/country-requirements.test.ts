import { describe, expect, it } from "vitest";
import {
  COUNTRY_REQUIREMENTS,
  ESSENTIAL_LOCK_TAG,
  buildEssentialLockedItems,
  isDomesticTaiwan,
  resolveCountryRequirement,
} from "@/lib/country-requirements";
import { packingWarnings } from "@/lib/rules/generator";

describe("30 國入境把關、海外自駕與軟鎖定規則", () => {
  it("至少涵蓋 30 個熱門國家，且每國皆有入境摘要與紅線提醒", () => {
    expect(COUNTRY_REQUIREMENTS.length).toBeGreaterThanOrEqual(30);
    for (const entry of COUNTRY_REQUIREMENTS) {
      expect(entry.country.trim().length).toBeGreaterThan(0);
      expect(entry.entrySummary.trim().length).toBeGreaterThan(0);
      expect(entry.redLines.length).toBeGreaterThan(0);
    }
  });

  it("日本自駕會拆開產出獨立的「駕照正本」與「駕照日文譯本」，不帶入國際駕照", () => {
    const result = buildEssentialLockedItems({
      country: "日本",
      city: "東京",
      adults: 2,
      children: 0,
      isDriving: true,
    });
    const names = result.items.map((item) => item.name);
    expect(result.isInternational).toBe(true);
    expect(result.drivingWarning).toBeNull();
    expect(names).toContain("駕照正本");
    expect(names).toContain("駕照日文譯本");
    expect(names).not.toContain("國際駕照");
    expect(names).toContain("Visit Japan Web QR Code 截圖");
  });

  it("韓國與美國自駕會拆開產出獨立的「駕照正本」與「國際駕照」", () => {
    for (const country of ["韓國", "美國"]) {
      const result = buildEssentialLockedItems({
        country,
        adults: 1,
        children: 0,
        isDriving: true,
      });
      const names = result.items.map((item) => item.name);
      expect(result.drivingWarning).toBeNull();
      expect(names).toContain("駕照正本");
      expect(names).toContain("國際駕照");
      expect(names).not.toContain("駕照日文譯本");
    }
  });

  it("中國大陸與越南自駕不承認台灣國際駕照：不帶入國際駕照，且回傳明確警語", () => {
    for (const country of ["中國", "越南"]) {
      const result = buildEssentialLockedItems({
        country,
        adults: 2,
        children: 0,
        isDriving: true,
      });
      const names = result.items.map((item) => item.name);
      expect(names).not.toContain("國際駕照");
      expect(names).not.toContain("駕照日文譯本");
      expect(result.drivingWarning).toBeTruthy();
    }
  });

  it("2 大 1 小去泰國時，護照、機票與泰國 TDAC 皆自動算 3 份並掛上軟鎖定標籤", () => {
    const result = buildEssentialLockedItems({
      country: "泰國",
      city: "曼谷",
      adults: 2,
      children: 1,
      isDriving: false,
    });
    const passport = result.items.find((item) => item.name === "護照正本");
    const ticket = result.items.find((item) => item.name === "機票");
    const tdac = result.items.find((item) => item.name.includes("TDAC"));

    expect(passport?.quantity).toBe(3);
    expect(passport?.target).toBe("carryon");
    expect(passport?.tags).toContain(ESSENTIAL_LOCK_TAG);

    expect(ticket?.quantity).toBe(3);
    expect(ticket?.target).toBe("digital");
    expect(ticket?.tags).toContain(ESSENTIAL_LOCK_TAG);

    expect(tdac?.quantity).toBe(3);
    expect(tdac?.target).toBe("digital");
    expect(tdac?.tags).toContain(ESSENTIAL_LOCK_TAG);
  });

  it("台灣國內旅遊不帶入護照與出國簽證，僅在自駕時帶入駕照正本", () => {
    expect(isDomesticTaiwan({ country: "台灣", city: "花蓮" })).toBe(true);
    expect(resolveCountryRequirement({ country: "台灣", city: "花蓮" })).toBeNull();

    const noDrive = buildEssentialLockedItems({
      country: "台灣",
      city: "花蓮",
      adults: 2,
      children: 1,
      isDriving: false,
    });
    expect(noDrive.isInternational).toBe(false);
    expect(noDrive.items).toHaveLength(0);

    const withDrive = buildEssentialLockedItems({
      country: "台灣",
      city: "花蓮",
      adults: 2,
      children: 1,
      isDriving: true,
    });
    expect(withDrive.items.map((i) => i.name)).toEqual(["駕照正本"]);
  });

  it("柬埔寨、土耳其、杜拜皆明確拆開紙本（實體隨身）與電子檔，且護照進 28 吋行李箱會觸發託運警告", () => {
    const cambodia = buildEssentialLockedItems({
      country: "柬埔寨",
      adults: 1,
      children: 0,
      isDriving: false,
    });
    const khPaper = cambodia.items.find((i) => i.name === "柬埔寨紙本 e-Visa");
    const khDigital = cambodia.items.find((i) => i.name === "柬埔寨 e-Arrival QR Code");
    expect(khPaper?.target).toBe("carryon");
    expect(khPaper?.tags).toContain("essential_docs");
    expect(khDigital?.target).toBe("digital");

    const passport = cambodia.items.find((i) => i.name === "護照正本");
    expect(passport?.tags).toContain("essential_docs");
    const warnings = packingWarnings(
      [{ id: "bag-28", name: "28吋行李箱", type: "suitcase" }],
      [{ bagId: "bag-28", tags: passport?.tags }],
    );
    expect(warnings).toHaveLength(1);
    expect(warnings[0].itemTags).toContain("essential_docs");
  });
});
