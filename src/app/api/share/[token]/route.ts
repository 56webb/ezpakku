import { NextResponse } from "next/server";
import { decodeNoteWithQuantity } from "@/lib/quantity";
import { createAdminClient } from "@/lib/supabase/admin";
import { systemItems } from "@/lib/seed";
import type { BagType } from "@/lib/types";

export type PublicShareItem = {
  id: string;
  name: string;
  itemId: string | null;
  customName: string | null;
  categoryId: string | null;
  note: string;
  tags: string[];
  quantity: number;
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

  const [{ data: journey }, { data: bags }, { data: journeyItems }] = await Promise.all([
    admin
      .from("journeys")
      .select("id, name, location, purpose, days, start_date, end_date")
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
  ]);

  if (!journey) {
    return NextResponse.json({ ok: false, reason: "找不到這份分享清單。" }, { status: 404 });
  }

  // 解析物品名稱（先查系統內建，再補查資料庫 items 表）
  const nameMap = new Map<string, string>(systemItems.map((entry) => [entry.id, entry.name]));
  const missingIds = Array.from(
    new Set(
      (journeyItems ?? [])
        .map((row) => row.item_id as string | null)
        .filter((id): id is string => typeof id === "string" && id.length > 0 && !nameMap.has(id)),
    ),
  );
  if (missingIds.length > 0) {
    const { data: dbItems } = await admin
      .from("items")
      .select("id, name")
      .in("id", missingIds);
    for (const row of dbItems ?? []) {
      nameMap.set(row.id as string, row.name as string);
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
        return {
          id: item.id as string,
          name: quantity > 1 ? `${baseName} ×${quantity}` : baseName,
          itemId: (item.item_id as string | null) ?? null,
          customName: (item.custom_name as string | null)?.trim() || null,
          categoryId: (item.category_id as string | null) ?? null,
          note: cleanNote,
          tags: Array.isArray(item.tags) ? (item.tags as string[]) : [],
          quantity,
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
