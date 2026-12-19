import { describe, expect, it } from "vitest";
import { FREE_JOURNEY_LIMIT, POINTS_PER_SLOT } from "@/lib/constants";
import { categoryIds, systemCategories, systemItems } from "@/lib/seed";
import {
  addBag,
  buySlot,
  commitJourney,
  copyJourney,
  createInitialState,
  deleteBag,
  deleteJourney,
  grantPoints,
  ownedJourneyCount,
  quoteCreate,
  removeJourneyItem,
  restoreJourneyItem,
  travelDays,
  updateBag,
  updateJourneyMeta,
} from "@/lib/domain";
import type { AppState, NewJourneyInput, User } from "@/lib/types";

const userA = "demo-traveler-a";

function baseInput(overrides: Partial<NewJourneyInput> = {}): NewJourneyInput {
  return {
    mode: "detail",
    location: "東京",
    days: 3,
    purpose: "旅遊",
    name: "東京三日",
    startDate: "2026-12-01",
    bags: [{ name: "隨身包包", type: "backpack", color: "#2471a3" }],
    categories: [
      {
        id: categoryIds.misc,
        name: "其他",
        isSystem: true,
        sortOrder: 0,
        collapseChecked: false,
      },
    ],
    items: [
      {
        itemId: null,
        customName: "充電器",
        categoryId: categoryIds.misc,
        bagIndex: 0,
      },
    ],
    ...overrides,
  };
}

function withPoints(state: AppState, points: number): AppState {
  return {
    ...state,
    users: state.users.map((user) => (user.id === userA ? { ...user, points } : user)),
  };
}

function userOf(state: AppState): User {
  const user = state.users.find((entry) => entry.id === userA);
  if (!user) throw new Error("missing demo user");
  return user;
}

describe("欄位與點數", () => {
  it("一開始有兩個免費欄位，建滿前不扣點", () => {
    let state = createInitialState();
    expect(userOf(state).slotCapacity).toBe(FREE_JOURNEY_LIMIT);
    expect(quoteCreate(userOf(state), 0).allowed).toBe(true);

    for (let index = 0; index < FREE_JOURNEY_LIMIT; index += 1) {
      const created = commitJourney(state, userA, baseInput({ name: `清單 ${index}` }));
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      state = created.state;
    }

    expect(ownedJourneyCount(state, userA)).toBe(FREE_JOURNEY_LIMIT);
    expect(quoteCreate(userOf(state), ownedJourneyCount(state, userA)).allowed).toBe(false);
    expect(userOf(state).points).toBe(0);
  });

  it("100 點永久加一格，點數與欄位同一狀態更新", () => {
    let state = withPoints(createInitialState(), POINTS_PER_SLOT);
    const bought = buySlot(state, userA);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    state = bought.state;
    expect(userOf(state).points).toBe(0);
    expect(userOf(state).slotCapacity).toBe(FREE_JOURNEY_LIMIT + 1);
  });

  it("刪除釋出欄位但不退點、也不減少容量", () => {
    let state = withPoints(createInitialState(), POINTS_PER_SLOT);
    const bought = buySlot(state, userA);
    expect(bought.ok).toBe(true);
    if (!bought.ok) return;
    state = bought.state;

    for (let index = 0; index < FREE_JOURNEY_LIMIT + 1; index += 1) {
      const created = commitJourney(state, userA, baseInput({ name: `滿欄 ${index}` }));
      expect(created.ok).toBe(true);
      if (!created.ok) return;
      state = created.state;
    }

    const victim = state.journeys.find((journey) => journey.ownerId === userA);
    expect(victim).toBeTruthy();
    const removed = deleteJourney(state, userA, victim!.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    state = removed.state;

    expect(userOf(state).points).toBe(0);
    expect(userOf(state).slotCapacity).toBe(FREE_JOURNEY_LIMIT + 1);
    expect(ownedJourneyCount(state, userA)).toBe(FREE_JOURNEY_LIMIT);
    expect(quoteCreate(userOf(state), ownedJourneyCount(state, userA)).allowed).toBe(true);
  });

  it("點數不足不能加欄位", () => {
    const granted = grantPoints(createInitialState(), userA, POINTS_PER_SLOT - 1);
    expect(granted.ok).toBe(true);
    if (!granted.ok) return;
    const bought = buySlot(granted.state, userA);
    expect(bought.ok).toBe(false);
  });

  it("示範點每位帳號只能領一次", () => {
    const first = grantPoints(createInitialState(), userA, POINTS_PER_SLOT);
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(userOf(first.state).points).toBe(POINTS_PER_SLOT);
    const second = grantPoints(first.state, userA, POINTS_PER_SLOT);
    expect(second.ok).toBe(false);
    if (second.ok) return;
    expect(second.reason).toMatch(/限一次|已領過/);
  });
});

describe("累計旅行天數", () => {
  it("是目前擁有清單天數加總；改天數跟著改；刪掉就離開加總", () => {
    let state = createInitialState();
    const first = commitJourney(state, userA, baseInput({ days: 3, name: "三日" }));
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    state = first.state;
    expect(travelDays(state, userA)).toBe(3);

    const second = commitJourney(state, userA, baseInput({ days: 5, name: "五日", startDate: "2026-12-10" }));
    expect(second.ok).toBe(true);
    if (!second.ok) return;
    state = second.state;
    expect(travelDays(state, userA)).toBe(8);

    const patched = updateJourneyMeta(state, userA, first.id, { days: 4 });
    expect(patched.ok).toBe(true);
    if (!patched.ok) return;
    state = patched.state;
    expect(travelDays(state, userA)).toBe(9);

    const removed = deleteJourney(state, userA, second.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    state = removed.state;
    expect(travelDays(state, userA)).toBe(4);
  });
});

describe("建立旅程", () => {
  it("必須有正確出發日", () => {
    const state = createInitialState();
    const bad = commitJourney(state, userA, baseInput({ startDate: "明天" }));
    expect(bad.ok).toBe(false);
    if (bad.ok) return;
    expect(bad.reason).toMatch(/出發日/);

    const good = commitJourney(state, userA, baseInput({ startDate: "2026-11-20" }));
    expect(good.ok).toBe(true);
  });

  it("建立只佔空欄位，不扣點", () => {
    let state = withPoints(createInitialState(), 50);
    const created = commitJourney(state, userA, baseInput());
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    state = created.state;
    expect(userOf(state).points).toBe(50);
  });
});

describe("包包編輯／刪除與物品復原（Undo）", () => {
  it("可修改包包名稱、類型與顏色，並保留至少一個包包且刪包自動轉移物品", () => {
    const created = commitJourney(createInitialState(), userA, baseInput());
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    let state = created.state;
    const journeyId = created.id;

    // 只有一個包時禁止刪除
    const onlyBag = state.bags.find((b) => b.journeyId === journeyId)!;
    const cantDelete = deleteBag(state, userA, onlyBag.id);
    expect(cantDelete.ok).toBe(false);

    // 新增第二個包並修改屬性
    const added = addBag(state, userA, journeyId, {
      name: "20吋登機箱",
      type: "carryon_case",
      color: "#1F7A54",
    });
    expect(added.ok).toBe(true);
    if (!added.ok) return;
    state = added.state;
    const bags = state.bags.filter((b) => b.journeyId === journeyId);
    expect(bags.length).toBe(2);

    const updated = updateBag(state, userA, bags[1].id, {
      name: "墨綠登機箱",
      type: "duffel",
      color: "#1B4B66",
    });
    expect(updated.ok).toBe(true);
    if (!updated.ok) return;
    state = updated.state;
    const editedBag = state.bags.find((b) => b.id === bags[1].id)!;
    expect(editedBag.name).toBe("墨綠登機箱");
    expect(editedBag.type).toBe("duffel");
    expect(editedBag.color).toBe("#1B4B66");

    // 刪除第一個包時，原屬於該包的物品會自動轉移到第二個包
    const deleted = deleteBag(state, userA, bags[0].id);
    expect(deleted.ok).toBe(true);
    if (!deleted.ok) return;
    state = deleted.state;
    const remainingBags = state.bags.filter((b) => b.journeyId === journeyId);
    expect(remainingBags.length).toBe(1);
    const items = state.journeyItems.filter((item) => item.journeyId === journeyId);
    expect(items.every((item) => item.bagId === remainingBags[0].id)).toBe(true);
  });

  it("刪除物品後可用 restoreJourneyItem 還原（5 秒 Undo）", () => {
    const created = commitJourney(createInitialState(), userA, baseInput());
    expect(created.ok).toBe(true);
    if (!created.ok) return;
    let state = created.state;
    const target = state.journeyItems.find((item) => item.journeyId === created.id)!;

    const removed = removeJourneyItem(state, userA, target.id);
    expect(removed.ok).toBe(true);
    if (!removed.ok) return;
    state = removed.state;
    expect(state.journeyItems.some((item) => item.id === target.id)).toBe(false);

    const restored = restoreJourneyItem(state, userA, target);
    expect(restored.ok).toBe(true);
    if (!restored.ok) return;
    state = restored.state;
    expect(state.journeyItems.some((item) => item.id === target.id)).toBe(true);
  });

  it("複製旅程時完整保留物品數量與包中包父子關係並歸零勾選", () => {
    const base = baseInput();
    const created = commitJourney(createInitialState(), userA, {
      ...base,
      bags: [
        { name: "28吋行李箱", type: "suitcase", color: "#FBFBF9" },
        { name: "3C 收納包", type: "tech_pouch", color: "#4E8C70", parentBagIndex: 0 },
      ],
      items: [
        {
          itemId: systemItems[0].id,
          customName: null,
          categoryId: systemCategories[0].id,
          bagIndex: 1,
          quantity: 4,
          note: "每人各 1 個",
        },
      ],
    });
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    const copied = copyJourney(created.state, userA, created.id, "2026-12-30");
    expect(copied.ok).toBe(true);
    if (!copied.ok) return;

    const copiedBags = copied.state.bags.filter((b) => b.journeyId === copied.id);
    expect(copiedBags.length).toBe(2);
    expect(copiedBags[1].parentBagId).toBe(copiedBags[0].id);

    const copiedItems = copied.state.journeyItems.filter((i) => i.journeyId === copied.id);
    expect(copiedItems.length).toBe(1);
    expect(copiedItems[0].quantity).toBe(4);
    expect(copiedItems[0].note).toBe("每人各 1 個");
    expect(copiedItems[0].isChecked).toBe(false);
  });
});
