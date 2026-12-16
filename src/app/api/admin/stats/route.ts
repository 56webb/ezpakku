import { NextResponse } from "next/server";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type AdminStatsResponse = {
  usersTotal: number;
  usersGoogle: number;
  usersLine: number;
  usersLast7d: number;
  journeysTotal: number;
  journeysLast7d: number;
  topDestinations: { name: string; count: number }[];
  topCustomItems: { name: string; count: number }[];
  fetchedAt: string;
};

export async function GET() {
  if (!isSupabaseConfigured() || !supabaseServiceRoleKey()) {
    return NextResponse.json({ error: "未設定雲端環境" }, { status: 503 });
  }

  try {
    const supabase = await createClient();
    const { data: claimsData } = await supabase.auth.getClaims();
    const sub = claimsData?.claims?.sub;
    if (typeof sub !== "string" || !sub) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    const { data: profile } = await supabase
      .from("users")
      .select("is_admin")
      .eq("id", sub)
      .maybeSingle();
    if (!profile?.is_admin) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    const admin = createAdminClient();
    const sevenDaysAgoIso = new Date(Date.now() - 7 * 86_400_000).toISOString();

    const [usersRes, journeysRes, customItemsRes] = await Promise.all([
      admin.from("users").select("email, created_at").limit(10_000),
      admin.from("journeys").select("location, created_at").limit(10_000),
      admin
        .from("journey_items")
        .select("custom_name")
        .is("item_id", null)
        .not("custom_name", "is", null)
        .limit(3_000),
    ]);

    const users = usersRes.data ?? [];
    const journeys = journeysRes.data ?? [];
    const customItems = customItemsRes.data ?? [];

    let usersLine = 0;
    let usersGoogle = 0;
    let usersLast7d = 0;
    for (const u of users) {
      const email = String(u.email ?? "").toLowerCase();
      if (email.endsWith("@line.ezpakku.local")) usersLine += 1;
      else usersGoogle += 1;
      if (u.created_at && String(u.created_at) >= sevenDaysAgoIso) usersLast7d += 1;
    }

    let journeysLast7d = 0;
    const destCounts = new Map<string, number>();
    for (const j of journeys) {
      if (j.created_at && String(j.created_at) >= sevenDaysAgoIso) journeysLast7d += 1;
      const loc = String(j.location ?? "").trim();
      if (loc) destCounts.set(loc, (destCounts.get(loc) ?? 0) + 1);
    }

    const customCounts = new Map<string, number>();
    for (const row of customItems) {
      const name = String(row.custom_name ?? "").trim();
      if (!name || name.length > 40) continue;
      // 略過系統自動帶入的各國簽證／入境卡名稱
      if (/QR Code|e-Visa|ESTA|eTA|TDAC|SGAC|MDAC|日文譯本|電子港簽|台胞證/.test(name)) continue;
      customCounts.set(name, (customCounts.get(name) ?? 0) + 1);
    }

    const topDestinations = [...destCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([name, count]) => ({ name, count }));

    const topCustomItems = [...customCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));

    const payload: AdminStatsResponse = {
      usersTotal: users.length,
      usersGoogle,
      usersLine,
      usersLast7d,
      journeysTotal: journeys.length,
      journeysLast7d,
      topDestinations,
      topCustomItems,
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ error: "載入營運統計失敗" }, { status: 500 });
  }
}
