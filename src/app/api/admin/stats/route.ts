import { NextResponse } from "next/server";
import {
  mapDbEsimRecommendation,
  matchContextualGuides,
  resolveEsimCountry,
  type DbEsimRecommendationRow,
} from "@/lib/esim-recommendations";
import { createAdminClient, supabaseServiceRoleKey } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type ClickSlotCounts = {
  area_a: number;
  area_b: number;
  area_c: number;
  blog_cta: number;
};

export type TopClickEntry = {
  label: string;
  targetUrl: string;
  country: string;
  topic: string;
  slot: string;
  count: number;
};

export type CountryCoverageEntry = {
  country: string;
  journeyCount: number;
  covered: boolean;
  activeGuideCount: number;
};

export type BrokenGuideEntry = {
  id: string;
  title: string;
  blogUrl: string;
  scopeLabel: string;
  reason: "missing" | "draft";
};

export type AdminStatsResponse = {
  usersTotal: number;
  usersGoogle: number;
  usersLine: number;
  usersLast7d: number;
  journeysTotal: number;
  journeysLast7d: number;
  topDestinations: { name: string; count: number }[];
  topCustomItems: { name: string; count: number }[];
  clicksTotal: number;
  clicksLast7d: number;
  clicksBySlot: ClickSlotCounts;
  topClicks: TopClickEntry[];
  countryCoverage: CountryCoverageEntry[];
  brokenGuides: BrokenGuideEntry[];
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

    const [usersRes, journeysRes, customItemsRes, clicksRes, guidesRes, postsRes] = await Promise.all([
      admin.from("users").select("email, created_at").limit(10_000),
      admin.from("journeys").select("location, created_at").limit(10_000),
      admin
        .from("journey_items")
        .select("custom_name")
        .is("item_id", null)
        .not("custom_name", "is", null)
        .limit(3_000),
      admin
        .from("click_events")
        .select("slot, target_url, label, country, topic, created_at")
        .order("created_at", { ascending: false })
        .limit(5_000),
      admin
        .from("esim_recommendations")
        .select(
          "id, topic, scope_type, scope_value, title, badge, short_pitch, detail_pitch, blog_url, cta_label, promo_code, match_keywords, trigger_condition, sort_order, is_active, created_at, updated_at",
        )
        .limit(300),
      admin.from("blog_posts").select("slug, is_published").limit(500),
    ]);

    const users = usersRes.data ?? [];
    const journeys = journeysRes.data ?? [];
    const customItems = customItemsRes.data ?? [];
    const clicks = clicksRes.error ? [] : (clicksRes.data ?? []);
    const guides = guidesRes.error
      ? []
      : ((guidesRes.data ?? []) as DbEsimRecommendationRow[]).map(mapDbEsimRecommendation);
    const blogPosts = postsRes.error ? [] : (postsRes.data ?? []);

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
    const intlCountryCounts = new Map<string, number>();
    for (const j of journeys) {
      if (j.created_at && String(j.created_at) >= sevenDaysAgoIso) journeysLast7d += 1;
      const loc = String(j.location ?? "").trim();
      if (!loc) continue;
      destCounts.set(loc, (destCounts.get(loc) ?? 0) + 1);

      const resolved = resolveEsimCountry(loc);
      if (!resolved.isDomesticTaiwan && resolved.country) {
        intlCountryCounts.set(resolved.country, (intlCountryCounts.get(resolved.country) ?? 0) + 1);
      }
    }

    const customCounts = new Map<string, number>();
    for (const row of customItems) {
      const name = String(row.custom_name ?? "").trim();
      if (!name || name.length > 40) continue;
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

    // 1. 攻略與導購點擊統計
    const clicksBySlot: ClickSlotCounts = { area_a: 0, area_b: 0, area_c: 0, blog_cta: 0 };
    let clicksLast7d = 0;
    const clickBuckets = new Map<string, TopClickEntry>();

    for (const ev of clicks) {
      const slot = String(ev.slot ?? "");
      if (slot === "area_a" || slot === "area_b" || slot === "area_c" || slot === "blog_cta") {
        clicksBySlot[slot] += 1;
      }
      if (ev.created_at && String(ev.created_at) >= sevenDaysAgoIso) clicksLast7d += 1;

      const targetUrl = String(ev.target_url ?? "").trim();
      const label = String(ev.label ?? "").trim() || targetUrl;
      const country = String(ev.country ?? "").trim();
      const topic = String(ev.topic ?? "").trim();
      const key = `${slot}|${label}|${targetUrl}`;
      const prev = clickBuckets.get(key);
      if (prev) {
        prev.count += 1;
      } else {
        clickBuckets.set(key, { label, targetUrl, country, topic, slot, count: 1 });
      }
    }

    const topClicks = [...clickBuckets.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, 10);

    // 2. 熱門國外國家覆蓋率健檢（Top 10）
    const activeGuides = guides.filter((g) => g.isActive);
    const countryCoverage: CountryCoverageEntry[] = [...intlCountryCounts.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([country, journeyCount]) => {
        const matched = matchContextualGuides({ location: country }, activeGuides);
        return {
          country,
          journeyCount,
          covered: matched.length > 0,
          activeGuideCount: matched.length,
        };
      });

    // 3. 站內 /blog/xxx 斷鏈與未發布草稿檢查
    const blogStatusBySlug = new Map<string, boolean>();
    for (const post of blogPosts) {
      const slug = String(post.slug ?? "").trim();
      if (slug) blogStatusBySlug.set(slug, Boolean(post.is_published));
    }

    const brokenGuides: BrokenGuideEntry[] = [];
    for (const g of activeGuides) {
      const url = g.blogUrl.trim();
      if (!url.startsWith("/blog/")) continue;
      const slug = decodeURIComponent(url.slice("/blog/".length).split(/[?#]/)[0] ?? "").trim();
      const scopeLabel =
        g.scopeType === "global"
          ? "全球預設"
          : g.scopeType === "region"
            ? `區域：${g.scopeValue}`
            : `國家：${g.scopeValue}`;
      if (!slug || !blogStatusBySlug.has(slug)) {
        brokenGuides.push({
          id: g.id,
          title: g.title,
          blogUrl: url,
          scopeLabel,
          reason: "missing",
        });
      } else if (!blogStatusBySlug.get(slug)) {
        brokenGuides.push({
          id: g.id,
          title: g.title,
          blogUrl: url,
          scopeLabel,
          reason: "draft",
        });
      }
    }

    const payload: AdminStatsResponse = {
      usersTotal: users.length,
      usersGoogle,
      usersLine,
      usersLast7d,
      journeysTotal: journeys.length,
      journeysLast7d,
      topDestinations,
      topCustomItems,
      clicksTotal: clicks.length,
      clicksLast7d,
      clicksBySlot,
      topClicks,
      countryCoverage,
      brokenGuides,
      fetchedAt: new Date().toISOString(),
    };

    return NextResponse.json(payload, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "讀取統計資料失敗" }, { status: 500 });
  }
}
