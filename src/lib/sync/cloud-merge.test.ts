import { describe, expect, it, vi } from "vitest";
import { createInitialState } from "@/lib/domain";
import { systemCategories } from "@/lib/seed";
import { mergeCategories, pullCloudIntoState } from "./cloud";
import type { Category } from "@/lib/types";

vi.mock("@/lib/supabase/env", () => ({
  isSupabaseConfigured: () => true,
}));

const mockFrom = vi.fn();
vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    from: mockFrom,
  }),
}));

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

describe("pullCloudIntoState 錯誤保護", () => {
  it("當雲端任一查詢回傳 error 時，原樣保留本機旅程與物品而不洗白", async () => {
    const base = createInitialState();
    const userId = "00000000-0000-4000-8000-000000000099";
    const localState = {
      ...base,
      sessionUserId: userId,
      journeys: [
        {
          id: "j-local-1",
          ownerId: userId,
          name: "東京 7 日行李",
          location: "東京",
          days: 7,
          purpose: "",
          startDate: "2026-12-20",
          endDate: "2026-12-26",
          mode: "detail" as const,
          createdAt: "2026-12-17T00:00:00Z",
        },
      ],
    };

    mockFrom.mockImplementation((table: string) => {
      if (table === "journeys") {
        return {
          select: () => Promise.resolve({ data: null, error: { message: "network timeout" } }),
        };
      }
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: () => Promise.resolve({ data: null, error: null }),
            eq: () => Promise.resolve({ data: [], error: null }),
          }),
        }),
      };
    });

    const result = await pullCloudIntoState(localState, userId);
    expect(result).toBe(localState);
    expect(result.journeys).toHaveLength(1);
    expect(result.journeys[0].name).toBe("東京 7 日行李");
  });
});
