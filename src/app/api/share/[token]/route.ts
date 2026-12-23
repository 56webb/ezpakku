import { NextResponse } from "next/server";
import type { CatalogAffiliate, CatalogItemCountryLink } from "@/lib/catalog/types";
import { resolveCountryLinkForItem } from "@/lib/item-country-links";
import { decodeNoteWithQuantity } from "@/lib/quantity";
import { isSafeExternalUrl, toSafeHref } from "@/lib/safe-url";
import { createAdminClient } from "@/lib/supabase/admin";
import { systemItems } from "@/lib/seed";
import type { BagType, JourneyItinerary } from "@/lib/types";

export type PublicShareItem = {
  id: string;
  name: string;
  itemId: string | null;
  customName: string | null;
  categoryId: string | null;
  note: string;
  tags: string[];
  quantity: number;
  affiliateUrl?: string | null;
  affiliateButtonText?: string | null;
  guideUrl?: string | null;
};

type PublicShareBag = {
  id: string;
  name: string;
  type: BagType;
  color: string;
  parentBagId: string | null;
  items: PublicShareItem[];
};

export type PublicSharePayload =
  | {
      ok: true;
      permission: "editable";
      journeyName?: string;
    }
  | {
      ok: true;
      permission: "read_only";
      journey: {
        id: string;
        name: string;
        location: string;
        purpose: string;
        days: number;
        startDate: string;
        endDate: string;
        itinerary?: JourneyItinerary | null;
      };
      bags: PublicShareBag[];
      progress: {
        checkedCount: number;
        totalCount: number;
      };
    };

/** 公開唯讀分享 API：僅對 read_only 連結回傳去識別化清單內容，editable 連結僅回傳權限提示。 */
export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;
  const trimmed = token?.trim() ?? "";
  if (!trimmed || trimmed.length > 128) {
    return NextResponse.json({ ok: false, reason: "無效的分享連結" }, { status: 400 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ ok: false, reason: "雲端服務未啟用" }, { status: 503 });
  }

  const { data: share, error: shareErr } = await admin
    .from("shares")
    .select("id, journey_id, permission")
    .eq("share_token", trimmed)
    .maybeSingle();

  if (shareErr || !share) {
    return NextResponse.json({ ok: false, reason: "找不到這份分享，可能已被擁有者移除。" }, { status: 404 });
  }

  if (share.permission !== "read_only") {
    const { data: journeyRow } = await admin
      .from("journeys")
      .select("name")
      .eq("id", share.journey_id)
      .maybeSingle();
    return NextResponse.json<PublicSharePayload>({
      ok: true,
      permission: "editable",
      journeyName: journeyRow?.name ?? undefined,
    });
  }

  const [{ data: journey }, { data: bags }, { data: journeyItems }, { data: allDbItems }, { data: allDbAffiliates }, { data: allCountryLinks }] =
    await Promise.all([
      admin
        .from("journeys")
        .select("id, name, location, purpose, days, start_date, end_date, itinerary")
        .eq("id", share.journey_id)
        .maybeSingle(),
      admin
        .from("bags")
        .select("id, name, type, color, sort_order, parent_bag_id")
        .eq("journey_id", share.journey_id)
        .order("sort_order", { ascending: true }),
      admin
        .from("journey_items")
        .select("id, bag_id, item_id, custom_name, category_id, is_checked, tags, note, sort_order")
        .eq("journey_id", share.journey_id)
        .order("sort_order", { ascending: true }),
      admin
        .from("items")
        .select("id, name, affiliate_id, affiliate_url, guide_url, is_active"),
      admin
        .from("affiliates")
        .select("id, key, label, url, platform, button_text, is_active"),
      admin
        .from("item_country_links")
        .select("id, item_id, country_code, affiliate_id, guide_url, button_text, priority")
        .order("priority", { ascending: true }),
    ]);

  if (!journey) {
    return NextResponse.json({ ok: false, reason: "找不到這份分享清單。" }, { status: 404 });
  }

  // 解析物品名稱與導購連結（支援 item_id 與名稱比對，過濾不安全網址與 example.com 示意連結）
  const isRealAffiliateUrl = (raw: string | null | undefined): raw is string => {
    const u = (raw ?? "").trim();
    return isSafeExternalUrl(u, false) && !/^https:\/\/([^/]*\.)?example\.com(\/|$)/i.test(u);
  };
  const activeAffMap = new Map<string, { url: string; buttonText: string }>();
  const affiliatesById = new Map<string, CatalogAffiliate>();
  for (const aff of allDbAffiliates ?? []) {
    const mappedAff: CatalogAffiliate = {
      id: aff.id as string,
      key: (aff.key as string) ?? "",
      label: (aff.label as string) ?? "",
      url: (aff.url as string) ?? "",
      platform: (aff.platform as string) ?? "",
      buttonText: ((aff.button_text as string | null) ?? "").trim(),
      isActive: Boolean(aff.is_active),
    };
    affiliatesById.set(mappedAff.id, mappedAff);
    if (mappedAff.isActive && isRealAffiliateUrl(mappedAff.url)) {
      activeAffMap.set(mappedAff.id, {
        url: mappedAff.url.trim(),
        buttonText: mappedAff.buttonText ?? "",
      });
    }
  }
  const mappedCountryLinks: CatalogItemCountryLink[] = (allCountryLinks ?? []).map((row, idx) => ({
    id: String(row.id),
    itemId: String(row.item_id),
    countryCode: String(row.country_code ?? "").trim().toUpperCase(),
    affiliateId: (row.affiliate_id as string | null) ?? null,
    guideUrl: (row.guide_url as string | null) ?? null,
    buttonText: typeof row.button_text === "string" ? row.button_text : "",
    priority: Number(row.priority ?? (idx + 1) * 10),
  }));

  const nameMap = new Map<string, string>(systemItems.map((entry) => [entry.id, entry.name]));
  const catalogIdByName = new Map<string, string>();
  const affById = new Map<string, { url: string; buttonText: string }>();
  const affByName = new Map<string, { url: string; buttonText: string }>();
  const guideById = new Map<string, string>();
  const guideByName = new Map<string, string>();
  for (const row of allDbItems ?? []) {
    nameMap.set(row.id as string, row.name as string);
    if (!row.is_active) continue;
    catalogIdByName.set((row.name as string).trim(), row.id as string);
    const bound = row.affiliate_id ? activeAffMap.get(row.affiliate_id as string) : undefined;
    const url = bound?.url ?? (row.affiliate_url as string | null)?.trim() ?? null;
    if (isRealAffiliateUrl(url)) {
      const info = { url: url.trim(), buttonText: bound?.buttonText ?? "" };
      affById.set(row.id as string, info);
      affByName.set((row.name as string).trim(), info);
    }
    const safeGuide = toSafeHref(row.guide_url as string | null | undefined, false);
    if (safeGuide) {
      guideById.set(row.id as string, safeGuide);
      guideByName.set((row.name as string).trim(), safeGuide);
    }
  }

  const publicBags: PublicShareBag[] = (bags ?? []).map((bag) => ({
    id: bag.id as string,
    name: bag.name as string,
    type: bag.type as BagType,
    color: (bag.color as string) || "#168F5A",
    parentBagId: (bag.parent_bag_id as string | null) ?? null,
    items: (journeyItems ?? [])
      .filter((item) => item.bag_id === bag.id)
      .map((item) => {
        const baseName =
          (item.custom_name as string | null)?.trim() ||
          (item.item_id ? nameMap.get(item.item_id as string) : undefined) ||
          "未命名物品";
        const { note: cleanNote, quantity } = decodeNoteWithQuantity(item.note as string | null | undefined);
        const aff =
          (item.item_id ? affById.get(item.item_id as string) : undefined) ??
          affByName.get(baseName);
        const defaultGuideUrl =
          (item.item_id ? guideById.get(item.item_id as string) : undefined) ??
          guideByName.get(baseName) ??
          null;
        const resolved = resolveCountryLinkForItem({
          itemId: (item.item_id as string | null) ?? catalogIdByName.get(baseName) ?? null,
          itemName: baseName,
          location: (journey.location as string) || "",
          countryLinks: mappedCountryLinks,
          affiliatesById,
          defaultAffiliateUrl: aff?.url ?? null,
          defaultButtonText: aff?.buttonText || "推薦",
          defaultGuideUrl,
        });
        return {
          id: item.id as string,
          name: quantity > 1 ? `${baseName} ×${quantity}` : baseName,
          itemId: (item.item_id as string | null) ?? null,
          customName: (item.custom_name as string | null)?.trim() || null,
          categoryId: (item.category_id as string | null) ?? null,
          note: cleanNote,
          tags: Array.isArray(item.tags) ? (item.tags as string[]) : [],
          quantity,
          affiliateUrl: resolved.affiliateUrl,
          affiliateButtonText: resolved.buttonText,
          guideUrl: resolved.guideUrl,
        };
      }),
  }));

  const totalCount = (journeyItems ?? []).length;
  const checkedCount = (journeyItems ?? []).filter((item) => Boolean(item.is_checked)).length;

  return NextResponse.json<PublicSharePayload>(
    {
      ok: true,
      permission: "read_only",
      journey: {
        id: journey.id as string,
        name: journey.name as string,
        location: (journey.location as string) || "",
        purpose: (journey.purpose as string) || "",
        days: Number(journey.days ?? 1),
        startDate: (journey.start_date as string) || "",
        endDate: (journey.end_date as string) || "",
        itinerary: (journey.itinerary as JourneyItinerary | null) ?? null,
      },
      bags: publicBags,
      progress: {
        checkedCount,
        totalCount,
      },
    },
    {
      headers: {
        "Cache-Control": "no-store",
      },
    },
  );
}
