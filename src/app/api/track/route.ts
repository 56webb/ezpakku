import { NextResponse } from "next/server";
import { normalizeEsimUrl } from "@/lib/esim-recommendations";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

const VALID_SLOTS = new Set(["area_a", "area_b", "area_c", "blog_cta"]);

async function isCurrentUserAdmin(): Promise<boolean> {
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

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !supabaseServiceRoleKey()) {
    return NextResponse.json({ ok: true, skipped: "unconfigured" });
  }

  try {
    const body = (await request.json()) as {
      slot?: string;
      targetUrl?: string;
      label?: string;
      country?: string;
      topic?: string;
    };

    const slot = String(body.slot ?? "").trim();
    if (!VALID_SLOTS.has(slot)) {
      return NextResponse.json({ error: "Invalid slot" }, { status: 400 });
    }

    const safeUrl = normalizeEsimUrl(body.targetUrl);
    if (!safeUrl) {
      return NextResponse.json({ error: "Invalid targetUrl" }, { status: 400 });
    }

    // 排除管理員測試時的點擊，確保後台點擊統計純淨準確
    if (await isCurrentUserAdmin()) {
      return NextResponse.json({ ok: true, skipped: "admin" });
    }

    const admin = createAdminClient();
    await admin.from("click_events").insert({
      slot,
      target_url: safeUrl.slice(0, 500),
      label: String(body.label ?? "").trim().slice(0, 140),
      country: String(body.country ?? "").trim().slice(0, 60),
      topic: String(body.topic ?? "").trim().slice(0, 40),
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
