import { describe, expect, it } from "vitest";
import {
  createEmptyGuestPack,
  diffGuestTemplate,
  syncGuestTemplate,
} from "@/lib/guest-pack";

describe("guest-pack", () => {
  it("diffGuestTemplate 能精準計算新增與移除項目數", () => {
    const diff = diffGuestTemplate(["a", "b", "c"], ["b", "c", "d", "e"]);
    expect(diff).toEqual({
      addedCount: 2,
      removedCount: 1,
      hasChanges: true,
    });
  });

  it("syncGuestTemplate 保留團員已勾選狀態、數量調整與個人物品", () => {
    const state = {
      ...createEmptyGuestPack(["a", "b"]),
      started: true,
      checkedIds: ["a", "b", "custom:1"],
      qtyOverrides: { a: 3, b: 5 },
      customItems: [
        { id: "custom:1", bagId: "bag-1", name: "自備頸枕", quantity: 1, checked: true },
      ],
    };

    // 導遊移除 a、保留 b、新增 c
    const synced = syncGuestTemplate(state, ["b", "c"]);
    expect(synced.knownTemplateIds).toEqual(["b", "c"]);
    expect(synced.checkedIds).toEqual(["b", "custom:1"]);
    expect(synced.qtyOverrides).toEqual({ b: 5 });
    expect(synced.customItems).toHaveLength(1);
  });
});
