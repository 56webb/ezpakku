import { describe, expect, it } from "vitest";
import { systemCategories } from "@/lib/seed";
import { mergeCategories } from "./cloud";
import type { Category } from "@/lib/types";

describe("mergeCategories", () => {
  it("合併全部系統分類與雲端用戶自訂分類，並保留待上雲旅程的本機自訂分類", () => {
    const cloudCustom: Category[] = [
      {
        id: "30000000-0000-4000-8000-000000000001",
        name: "攝影器材",
        isSystem: false,
        userId: "user-1",
        sortOrder: 12,
      },
    ];
    const localPending: Category = {
      id: "30000000-0000-4000-8000-000000000002",
      name: "毛小孩用品",
      isSystem: false,
      userId: "user-1",
      sortOrder: 13,
    };
    const staleOtherUser: Category = {
      id: "30000000-0000-4000-8000-000000000099",
      name: "已刪除或他人的舊分類",
      isSystem: false,
      userId: "user-2",
      sortOrder: 14,
    };

    const merged = mergeCategories(
      [...systemCategories, localPending, staleOtherUser],
      cloudCustom,
      new Set([localPending.id]),
    );

    expect(merged.length).toBe(systemCategories.length + 2);
    expect(merged.some((c) => c.name === "藥品" && c.isSystem)).toBe(true);
    expect(merged.some((c) => c.id === cloudCustom[0].id && c.name === "攝影器材")).toBe(true);
    expect(merged.some((c) => c.id === localPending.id && c.name === "毛小孩用品")).toBe(true);
    expect(merged.some((c) => c.id === staleOtherUser.id)).toBe(false);
  });
});
