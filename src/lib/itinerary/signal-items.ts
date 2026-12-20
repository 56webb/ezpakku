import { categoryIds, itemIds, systemItems } from "@/lib/seed";
import type { ItinerarySignal, ParsedItinerary, SignalType } from "@/lib/itinerary/itinerary-rules";

export type RecommendedItineraryItem = {
  itemId: string;
  name: string;
  categoryId: string;
  quantity: number;
  reasons: string[];
  optional: boolean;
  defaultChecked: boolean;
  tags: string[];
};

type ItemSpec = {
  itemId: string;
  quantity?: number;
  optional?: boolean;
  noteSuffix?: string;
};

const BASE_FOREIGN_ITEMS: ItemSpec[] = [
  { itemId: itemIds.passport, quantity: 1 },
  { itemId: itemIds.flightTicket, quantity: 1 },
  { itemId: itemIds.hotelBooking, quantity: 1 },
  { itemId: itemIds.travelInsurance, quantity: 1 },
  { itemId: itemIds.foreignCash, quantity: 1 },
  { itemId: itemIds.creditCard, quantity: 1 },
  { itemId: itemIds.meds, quantity: 1 },
  { itemId: itemIds.personalMeds, quantity: 1 },
  { itemId: itemIds.charger, quantity: 1 },
  { itemId: itemIds.chargingCables, quantity: 1 },
  { itemId: itemIds.powerbank, quantity: 1 },
  { itemId: itemIds.esim, quantity: 1 },
  { itemId: itemIds.toothbrush, quantity: 1 },
  { itemId: itemIds.toothpaste, quantity: 1 },
  { itemId: itemIds.facewash, quantity: 1 },
  { itemId: itemIds.pajamas, quantity: 1 },
  { itemId: itemIds.slippers, quantity: 1 },
  { itemId: itemIds.plasticBag, quantity: 3 },
  { itemId: itemIds.ziplocBag, quantity: 3 },
];

const SIGNAL_ITEM_MAP: Record<SignalType, ItemSpec[]> = {
  snow: [
    { itemId: itemIds.crampons, quantity: 1 },
    { itemId: itemIds.snowBoots, quantity: 1 },
    { itemId: itemIds.gloves, quantity: 1 },
    { itemId: itemIds.snowPants, quantity: 1 },
    { itemId: itemIds.beanie, quantity: 1 },
    { itemId: itemIds.scarfSet, quantity: 1 },
    { itemId: itemIds.neckWarmer, quantity: 1 },
    { itemId: itemIds.heatPack, quantity: 10 },
    { itemId: itemIds.sunglasses, quantity: 1 },
    { itemId: itemIds.faceSunscreen, quantity: 1 },
    { itemId: itemIds.earmuffs, quantity: 1 },
    { itemId: itemIds.cameraBattery, quantity: 1 },
  ],
  winter_season: [
    { itemId: itemIds.thermal, quantity: 3 },
    { itemId: itemIds.thermalPants, quantity: 2 },
    { itemId: itemIds.fleece, quantity: 1 },
    { itemId: itemIds.windbreaker, quantity: 1 },
    { itemId: itemIds.lipBalm, quantity: 1 },
    { itemId: itemIds.moisturizerLotion, quantity: 1 },
  ],
  summer_season: [
    { itemId: itemIds.sunscreen, quantity: 1 },
    { itemId: itemIds.faceSunscreen, quantity: 1 },
    { itemId: itemIds.sunHat, quantity: 1 },
    { itemId: itemIds.sunglasses, quantity: 1 },
    { itemId: itemIds.wetWipes, quantity: 1 },
  ],
  rainy_season: [
    { itemId: itemIds.umbrella, quantity: 1 },
    { itemId: itemIds.raincoat, quantity: 1 },
  ],
  onsen_stay: [
    { itemId: itemIds.towel, quantity: 1 },
    { itemId: itemIds.moisturizerLotion, quantity: 1 },
    { itemId: itemIds.lipBalm, quantity: 1 },
    { itemId: itemIds.swimsuit, quantity: 1, optional: true },
  ],
  onsen_stroll: [{ itemId: itemIds.coinPouch, quantity: 1 }],
  shopping: [
    { itemId: itemIds.luggageScale, quantity: 1 },
    { itemId: itemIds.foldableBag, quantity: 1 },
  ],
  pool_beach: [
    { itemId: itemIds.swimsuit, quantity: 1 },
    { itemId: itemIds.swimGoggles, quantity: 1 },
    { itemId: itemIds.waterproofPhonePouch, quantity: 1 },
    { itemId: itemIds.sandals, quantity: 1 },
  ],
  hiking: [
    { itemId: itemIds.walkingShoes, quantity: 1 },
    { itemId: itemIds.painPatch, quantity: 1 },
    { itemId: itemIds.bandaid, quantity: 1 },
  ],
  self_meal: [{ itemId: itemIds.coinPouch, quantity: 1 }],
  long_transfer: [
    { itemId: itemIds.motionMed, quantity: 1 },
    { itemId: itemIds.neckPillow, quantity: 1 },
  ],
  temple: [],
  formal_dinner: [{ itemId: itemIds.suit, quantity: 1, optional: true }],
  no_amenities: [
    { itemId: itemIds.toothbrush, quantity: 1 },
    { itemId: itemIds.toothpaste, quantity: 1 },
    { itemId: itemIds.towel, quantity: 1 },
    { itemId: itemIds.slippers, quantity: 1 },
  ],
  luggage_self: [{ itemId: itemIds.luggageStrap, quantity: 1, noteSuffix: "提醒：行李須自行提領／無電梯" }],
  outdoor_fruit: [{ itemId: itemIds.wetWipes, quantity: 1 }],
  consecutive_stay: [],
  activity_other: [],
};

const TAGS_BY_ITEM_ID: Record<string, string[]> = {
  [itemIds.passport]: ["essential_docs"],
  [itemIds.flightTicket]: ["essential_docs"],
  [itemIds.hotelBooking]: ["essential_docs"],
  [itemIds.visaDoc]: ["essential_docs"],
  [itemIds.vjwQr]: ["essential_docs"],
  [itemIds.personalMeds]: ["essential_meds"],
  [itemIds.powerbank]: ["powerbank"],
  [itemIds.cameraBattery]: ["lithium"],
};

const systemItemById = new Map(systemItems.map((entry) => [entry.id, entry]));

/** 根據已確認的解析結果與訊號清單，組裝帶理由的建議打包清單。 */
export function buildItemsFromItinerary(
  parsed: Pick<ParsedItinerary, "country" | "duration_days">,
  activeSignals: ItinerarySignal[],
): RecommendedItineraryItem[] {
  const days = Math.max(1, Math.min(30, parsed.duration_days || 5));
  const map = new Map<string, RecommendedItineraryItem>();

  const upsert = (spec: ItemSpec, reason: string) => {
    const sys = systemItemById.get(spec.itemId);
    const name = sys?.name ?? "物品";
    const categoryId = sys?.categoryId ?? categoryIds.misc;
    const qty = Math.max(1, spec.quantity ?? 1);
    const fullReason = spec.noteSuffix ? `${reason}（${spec.noteSuffix}）` : reason;
    const existing = map.get(spec.itemId);
    if (existing) {
      if (!existing.reasons.includes(fullReason)) {
        existing.reasons.push(fullReason);
      }
      existing.quantity = Math.max(existing.quantity, qty);
      if (!spec.optional) {
        existing.optional = false;
        existing.defaultChecked = true;
      }
      return;
    }
    map.set(spec.itemId, {
      itemId: spec.itemId,
      name,
      categoryId,
      quantity: qty,
      reasons: [fullReason],
      optional: Boolean(spec.optional),
      defaultChecked: !spec.optional,
      tags: TAGS_BY_ITEM_ID[spec.itemId] ?? [],
    });
  };

  // 1. 基礎出國必帶
  for (const spec of BASE_FOREIGN_ITEMS) {
    upsert(spec, "出國基礎物品");
  }
  if (parsed.country === "日本") {
    upsert({ itemId: itemIds.vjwQr, quantity: 1 }, "日本入境建議備妥 QR Code 截圖");
  }

  // 2. 衣物（依天數，雪地/冬季使用保暖厚襪，否則一般襪子）
  const isCold = activeSignals.some((s) => s.type === "snow" || s.type === "winter_season");
  const hasConsecutive = activeSignals.some((s) => s.type === "consecutive_stay");
  const topQty = hasConsecutive ? 2 : 3;
  const topReason = hasConsecutive
    ? `${days} 天行程衣物量（連泊可重複穿減 1 件）`
    : `${days} 天行程衣物量`;
  upsert({ itemId: itemIds.shirt, quantity: topQty }, topReason);
  upsert({ itemId: itemIds.pants, quantity: 2 }, `${days} 天行程衣物量`);
  upsert({ itemId: itemIds.underwear, quantity: days }, `${days} 天行程衣物量`);
  upsert(
    { itemId: isCold ? itemIds.warmSocks : itemIds.socks, quantity: days },
    `${days} 天行程衣物量`,
  );

  // 3. 訊號觸發物品（模板組裝理由句：「因為第 {day_no} 天有 {evidence}」）
  for (const sig of activeSignals) {
    const specs = SIGNAL_ITEM_MAP[sig.type] ?? [];
    const reason = `因為第 ${sig.day_no} 天有 ${sig.evidence}`;
    for (const spec of specs) {
      upsert(spec, reason);
    }
  }

  return Array.from(map.values());
}
