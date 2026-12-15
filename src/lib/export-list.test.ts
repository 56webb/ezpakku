import { describe, expect, it } from "vitest";
import { buildDepartureCalendarIcs, buildPackingText, shiftIsoDate } from "./export-list";
import type { Bag, Journey, JourneyItem } from "./types";

const sampleJourney: Journey = {
  id: "j-1",
  ownerId: "u-1",
  mode: "detail",
  name: "福岡7日行李",
  location: "福岡",
  days: 7,
  purpose: "自由行",
  startDate: "2026-12-20",
  endDate: "2026-12-26",
  createdAt: "2026-12-15T00:00:00Z",
  updatedAt: "2026-12-15T00:00:00Z",
};

const sampleBags: Bag[] = [
  {
    id: "b-1",
    journeyId: "j-1",
    name: "登機箱",
    type: "carryon_case",
    color: "#1c6b4e",
    sortOrder: 0,
    sealed: false,
    parentBagId: null,
    packedIntoParent: false,
  },
  {
    id: "b-2",
    journeyId: "j-1",
    name: "斜背包",
    type: "sling",
    color: "#2563eb",
    sortOrder: 1,
    sealed: true,
    parentBagId: null,
    packedIntoParent: false,
  },
];

const sampleRows: JourneyItem[] = [
  {
    id: "i-1",
    journeyId: "j-1",
    itemId: null,
    customName: "手機充電器",
    categoryId: "cat-tech",
    bagId: "b-2",
    isChecked: false,
    sortOrder: 0,
    tags: [],
    note: "",
    quantity: 1,
  },
  {
    id: "i-2",
    journeyId: "j-1",
    itemId: null,
    customName: "內褲",
    categoryId: "cat-cloth",
    bagId: "b-1",
    isChecked: true,
    sortOrder: 1,
    tags: [],
    note: "",
    quantity: 8,
  },
];

describe("export-list", () => {
  it("產生含勾選、數量與封箱標記的純文字清單", () => {
    const text = buildPackingText(sampleJourney, sampleBags, sampleRows, (item) => item.customName ?? "");
    expect(text).toContain("【EZpakku】福岡7日行李");
    expect(text).toContain("▸ 登機箱（1/1）");
    expect(text).toContain("☑ 內褲 ×8");
    expect(text).toContain("▸ 斜背包 [已封箱]（0/1）");
    expect(text).toContain("☐ 手機充電器");
  });

  it("正確加減 ISO 日期天數", () => {
    expect(shiftIsoDate("2026-12-20", -1)).toBe("2026-12-19");
    expect(shiftIsoDate("2026-01-01", -1)).toBe("2025-12-31");
  });

  it("產生符合 RFC 5545 的出發前行事曆提醒 .ics", () => {
    const ics = buildDepartureCalendarIcs({
      journey: sampleJourney,
      bags: sampleBags,
      remainingItems: [sampleRows[0]],
      resolveName: (item) => item.customName ?? "",
      reminderDate: "2026-12-20",
      reminderTime: "07:00",
    });
    expect(ics).toContain("BEGIN:VCALENDAR");
    expect(ics).toContain("DTSTART:20261220T070000");
    expect(ics).toContain("DTEND:20261220T073000");
    expect(ics).toContain("SUMMARY:出發前最後確認：福岡7日行李");
    expect(ics).toContain("手機充電器（放進：斜背包）");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics).toContain("END:VCALENDAR");
  });
});
