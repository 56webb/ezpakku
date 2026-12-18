import { NextResponse } from "next/server";
import {
  mapDbEsimRecommendation,
  normalizeEsimUrl,
  normalizeGuideTopic,
  normalizeTriggerCondition,
  type DbEsimRecommendationRow,
  type EsimScopeType,
  type GuideTopic,
  type GuideTriggerCondition,
} from "@/lib/esim-recommendations";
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
      .from("esim_recommendations")
      .select(
        "id, topic, scope_type, scope_value, title, badge, short_pitch, detail_pitch, blog_url, cta_label, promo_code, match_keywords, trigger_condition, sort_order, is_active, created_at, updated_at",
      )
      .order("topic", { ascending: true })
      .order("scope_type", { ascending: true })
      .order("scope_value", { ascending: true })
      .order("sort_order", { ascending: true })
      .limit(300);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json(
      {
        recommendations: ((data ?? []) as DbEsimRecommendationRow[]).map(mapDbEsimRecommendation),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "讀取 eSIM 推薦清單失敗" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const body = (await request.json()) as {
      id?: string;
      topic?: GuideTopic;
      scopeType?: EsimScopeType;
      scopeValue?: string;
      title?: string;
      badge?: string;
      shortPitch?: string;
      detailPitch?: string;
      blogUrl?: string;
      ctaLabel?: string;
      promoCode?: string;
      matchKeywords?: string;
      triggerCondition?: GuideTriggerCondition;
      sortOrder?: number;
      isActive?: boolean;
    };

    const scopeType: EsimScopeType =
      body.scopeType === "country" || body.scopeType === "region" || body.scopeType === "global"
        ? body.scopeType
        : "country";
    const scopeValue = scopeType === "global" ? "" : String(body.scopeValue ?? "").trim();
    if (scopeType !== "global" && !scopeValue) {
      return NextResponse.json({ error: "請填寫適用國家或區域" }, { status: 400 });
    }

    const title = String(body.title ?? "").trim();
    if (!title) {
      return NextResponse.json({ error: "推薦標題不能空白" }, { status: 400 });
    }

    const rawUrl = String(body.blogUrl ?? "").trim();
    const normalizedUrl = rawUrl ? normalizeEsimUrl(rawUrl) : "";
    if (rawUrl && !normalizedUrl) {
      return NextResponse.json(
        { error: "部落格連結格式不正確（請填 /blog/... 或 https://...）" },
        { status: 400 },
      );
    }

    const payload = {
      topic: normalizeGuideTopic(body.topic),
      scope_type: scopeType,
      scope_value: scopeValue,
      title: title.slice(0, 120),
      badge: String(body.badge ?? "").trim().slice(0, 40),
      short_pitch: String(body.shortPitch ?? "").trim().slice(0, 180),
      detail_pitch: String(body.detailPitch ?? "").trim().slice(0, 400),
      blog_url: normalizedUrl ?? "",
      cta_label: (String(body.ctaLabel ?? "").trim() || "看實測攻略").slice(0, 40),
      promo_code: String(body.promoCode ?? "").trim().slice(0, 60),
      match_keywords: String(body.matchKeywords ?? "").trim().slice(0, 300),
      trigger_condition: normalizeTriggerCondition(body.triggerCondition),
      sort_order: Number.isFinite(Number(body.sortOrder)) ? Math.round(Number(body.sortOrder)) : 10,
      is_active: Boolean(body.isActive),
      updated_at: new Date().toISOString(),
    };

    const admin = createAdminClient();
    const query = body.id
      ? admin.from("esim_recommendations").update(payload).eq("id", body.id)
      : admin.from("esim_recommendations").insert(payload);

    const { data, error } = await query
      .select(
        "id, topic, scope_type, scope_value, title, badge, short_pitch, detail_pitch, blog_url, cta_label, promo_code, match_keywords, trigger_condition, sort_order, is_active, created_at, updated_at",
      )
      .single();

    if (error || !data) {
      return NextResponse.json({ error: error?.message || "儲存失敗" }, { status: 500 });
    }

    return NextResponse.json(
      { recommendation: mapDbEsimRecommendation(data as DbEsimRecommendationRow) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json({ error: "儲存 eSIM 推薦失敗" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  if (!(await requireAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  try {
    const url = new URL(request.url);
    const id = url.searchParams.get("id")?.trim();
    if (!id) {
      return NextResponse.json({ error: "缺少 id" }, { status: 400 });
    }
    const admin = createAdminClient();
    const { error } = await admin.from("esim_recommendations").delete().eq("id", id);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "刪除失敗" }, { status: 500 });
  }
}
