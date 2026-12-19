import { NextResponse } from "next/server";
import {
  DEFAULT_BAG_TYPE_CATALOG,
  mapDbBagTypeCatalog,
  type DbBagTypeCatalogRow,
} from "@/lib/bag-type-catalog";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ bagTypes: DEFAULT_BAG_TYPE_CATALOG });
  }
  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bag_type_catalog")
      .select("id, bag_type, label, hint, zone, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
      .limit(100);

    if (error || !data || data.length === 0) {
      return NextResponse.json({ bagTypes: DEFAULT_BAG_TYPE_CATALOG });
    }

    const bagTypes = (data as DbBagTypeCatalogRow[]).map(mapDbBagTypeCatalog);
    return NextResponse.json(
      { bagTypes },
      {
        headers: {
          "Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      },
    );
  } catch {
    return NextResponse.json({ bagTypes: DEFAULT_BAG_TYPE_CATALOG });
  }
}
