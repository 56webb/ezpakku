import { NextResponse } from "next/server";
import {
  mapDbBagTypeCatalog,
  normalizeCatalogBagType,
  normalizeCatalogBagZone,
  type DbBagTypeCatalogRow,
} from "@/lib/bag-type-catalog";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

async function requireAdmin(): Promise<boolean> {
  if (!isSupabaseConfigured() || !supabaseServiceRoleKey()) return false;
  try {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (typeof sub !== "string" || !sub) return false;
    const { data: profile } = await supabase
      .from("users")
      .select("is_admin")
      .eq("id", sub)
      .maybeSingle();
    return Boolean(profile?.is_admin);
  } catch {
    return false;
  }
}

export async function GET() {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("bag_type_catalog")
      .select("id, bag_type, label, hint, zone, sort_order, is_active")
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(100);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      { bagTypes: ((data ?? []) as DbBagTypeCatalogRow[]).map(mapDbBagTypeCatalog) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "讀取箱包款式失敗" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const body = (await request.json()) as {
      id?: string;
      bagType?: string;
      label?: string;
      hint?: string;
      zone?: string;
      sortOrder?: number;
      isActive?: boolean;
    };

    const label = String(body.label ?? "").trim();
    if (!label) {
      return NextResponse.json({ error: "箱包名稱不能空白" }, { status: 400 });
    }

    const payload = {
      bag_type: normalizeCatalogBagType(body.bagType),
      label: label.slice(0, 40),
      hint: String(body.hint ?? "").trim().slice(0, 80),
      zone: normalizeCatalogBagZone(body.zone),
      sort_order: Number.isFinite(Number(body.sortOrder)) ? Math.round(Number(body.sortOrder)) : 10,
      is_active: Boolean(body.isActive),
      updated_at: new Date().toISOString(),
    };

    const admin = createAdminClient();
    const query = body.id
      ? admin.from("bag_type_catalog").update(payload).eq("id", body.id)
      : admin.from("bag_type_catalog").insert(payload);

    const { data, error } = await query
      .select("id, bag_type, label, hint, zone, sort_order, is_active")
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "儲存失敗" }, { status: 500 });
    }

    return NextResponse.json(
      { bagType: mapDbBagTypeCatalog(data as DbBagTypeCatalogRow) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "儲存箱包款式失敗" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) return NextResponse.json({ error: "缺少 id" }, { status: 400 });

    const admin = createAdminClient();
    const { error } = await admin.from("bag_type_catalog").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "刪除箱包款式失敗" }, { status: 500 });
  }
}
