import { NextResponse } from "next/server";
import { mapDbEsimRecommendation, type DbEsimRecommendationRow } from "@/lib/esim-recommendations";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ recommendations: [] });
  }
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("esim_recommendations")
      .select(
        "id, topic, scope_type, scope_value, title, badge, short_pitch, detail_pitch, blog_url, cta_label, promo_code, match_keywords, trigger_condition, sort_order, is_active, created_at, updated_at",
      )
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("updated_at", { ascending: false })
      .limit(200);

    if (error) {
      return NextResponse.json({ recommendations: [] }, { status: 200 });
    }

    const recommendations = ((data ?? []) as DbEsimRecommendationRow[]).map(mapDbEsimRecommendation);
    return NextResponse.json(
      { recommendations },
      {
        headers: {
          "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300",
        },
      },
    );
  } catch {
    return NextResponse.json({ recommendations: [] }, { status: 200 });
  }
}
